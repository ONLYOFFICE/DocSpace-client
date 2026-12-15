---
paths:
  - "packages/client/__tests__/**"
  - "packages/shared/__mocks__/**"
  - "packages/*/playwright.config.ts"
  - "packages/client/compose.yaml"
  - "docker/e2e/**"
---

# E2E tests (Playwright)

## Architecture — no real backend

E2E tests run against a fully mocked backend:

- Specs live in `packages/client/__tests__/*.spec.ts` (plugin specs under
  `__tests__/plugins/`).
- `__tests__/fixtures/shared-page.ts` extends the Playwright `test` with
  `mockRequest` (MSW request interception) and `wsMock` (WebSocket mock) on a
  page shared by the tests of a spec file (see "Shared page" below). Import
  `test` and `expect` from there, never from `@playwright/test` directly.
  `__tests__/fixtures/base.ts` gives every test its own context; only the
  specs the shared page cannot serve still use it.
- API handlers are grouped by domain in `packages/shared/__mocks__/handlers/`
  (`files`, `rooms`, `people`, `settings`, `ai`, …). Add or override handlers
  there when a spec needs new API behavior.
- The client is served on `PORT=5110` during tests (`TEST_PORT` in base.ts).
- Specs run in plain Node, and through the shared mocks they import
  `@onlyoffice/apps-ui-kit` modules, each of which imports its own CSS file.
  `packages/shared/__mocks__/e2e/node-css-stub.mjs` turns those imports into
  empty modules (installed by `@docspace/shared/__mocks__/e2e`, which every
  `playwright.config.ts` imports; workers get it through `NODE_OPTIONS`).
  An `ERR_UNKNOWN_FILE_EXTENSION ".css"` from a spec means a runner that did
  not go through that module.

## Shared page

Starting the app is most of the cost of a test, so a spec file runs its tests
in one browser context and page instead of a new one per test:

- `openShared` opens the context once per worker and spec file and closes it
  when the next file starts. Its options come from `devices["Desktop Chrome"]`
  plus the worker option `sharedContextOptions`
  (`test.use({ sharedContextOptions: { locale, timezoneId } })`).
- Every spec on it declares `test.describe.configure({ mode: "default" })`, so
  the tests of the file run in order in one worker and reuse the page.
- `freshPage` (default `true`) resets the page before each test: it closes
  extra tabs, goes to `about:blank`, restarts the mock interceptor, clears the
  origin storage (IndexedDB included) and cookies, applies the test's
  `viewport` and `colorScheme` and moves the mouse to the corner. `mockRequest`
  drops the handlers the previous test added. `hotkeys` and `billing-wallet`
  set `freshPage: false` and keep the app loaded between tests on purpose.
- `navigateInApp(page, path)` changes the route of a loaded app without a
  reload; `isAppLoaded` tells whether the page is on the app.
- The reset cannot undo `page.addInitScript`, `page.clock`, a test's own
  `page.route` or a WebSocket mock: they stay for the rest of the file. A test
  that needs one sets it itself, never relying on an earlier test; one that
  sets it must not break the tests after it.
- Specs that change the device inside a `describe` (`isMobile`, `hasTouch`,
  a phone preset) or seed storage once for a whole flow stay on `base.ts`.

## Screenshots — Docker only

Visual comparisons are only valid inside the Docker image (fonts differ on
macOS, so `toHaveScreenshot` **always fails locally — this is expected, not a
regression**). On a local run trust only the functional assertions.

- Use the `expectScreenshot` helper from `@docspace/shared/__mocks__/e2e`
  (waits for `document.fonts.ready`), not bare `expect(page).toHaveScreenshot`.
- Update snapshots only via `pnpm test:e2e:docker:update-screenshots`
  (or `...:dev:update-screenshots`), never from a local run.
- Those run the whole suite. `...:update-screenshots:failed` (and
  `...:dev:update-screenshots:failed`) re-run only what failed in the previous
  run, via `--last-failed`; every E2E package (client, login, sdk, management,
  doceditor) has both. They work because `compose.yaml` mounts
  `./test-results` into `tests-local` and `tests-dev`: Playwright keeps the
  failed-test list in `test-results/.last-run.json`, which otherwise vanished
  with the `--rm` container. Do not move `outputDir` into the mounted
  `playwright-report/<pkg>` instead - the HTML reporter wipes that folder on
  every run. A host-side local run writes the same file, so the next
  `:failed` run follows whichever run came last; with no file it runs all.

## Which Docker service to run — tests-local vs tests-dev

The `test:e2e:docker:*` scripts run `tests-local`, which serves the `dist`
**baked into the `client-tests` image** and mounts only `__tests__/`,
`playwright.config.ts` and the report directory (`compose.yaml`). Everything
else — `packages/shared/__mocks__`, the repo `public/` (fonts, images), `src` —
is whatever the image was built with, so branch changes to a mock handler or an
asset stay invisible until you rebuild with `pnpm test:e2e:docker:build`.

The tell-tale of a stale image is a mass of `X is not a function` errors from
mock handlers that plainly exist in the source tree, cascading into timeouts.
Do not debug the mock — rebuild.

`pnpm test:e2e:docker:dev` runs `tests-dev`, which mounts client/shared/ui-kit
sources, `__mocks__` and `public/`, and rebuilds `dist` inside the container on
each run. Slower per run, no image rebuild — use it while iterating on a branch.

## Workers — sized from the machine

Every `playwright.config.ts` takes its workers from `getWorkers()`
(`packages/shared/__mocks__/e2e/workers.ts`): `WORKERS` if set, otherwise the
smaller of `cores / 2.5` and `free GiB - 1`. Inside Docker Node sees the
Docker VM, so a 24-core box with 9.7 GiB given to Docker gets 7.

CI sets `WORKERS=2` for every E2E job. Gitea puts several E2E jobs on one
runner at once, and a runner tops out at 3-4 busy workers (about 45 tests a
minute; 16 workers gave 58 a minute and some 100 timeouts). Sizing from the
machine does not work there: the cores say nothing about the other jobs, and
the load average right after the image build counts that build and gives 1.

For the same reason every `playwright.config.ts` raises `expect.timeout` from 5
to 10 s on CI: a runner stalls for a few seconds now and then, and whatever
assertion is waiting at that moment fails, a different one in every run. An
assertion with its own `timeout` keeps it.

The divisors are measured on the full client suite: a worker keeps about 2.2
cores busy and needs about 1 GiB. Past that the run gets barely faster and the
tours start timing out (24 cores: 5 workers 26 min, 8 workers 19 min, 10
workers 18 min with 35 failures). Free memory is read when the run starts, so
start the DocSpace stack first, not during the run. If Docker still runs out of
memory, the container dies with `error waiting for container: unexpected EOF` —
that is an OOM, not a test failure; lower the count by hand:

```bash
docker-compose run --rm -e WORKERS=3 tests-local pnpm exec playwright test
```

Background or non-interactive runs must also pass `-T`. Without it the run
aborts with the same `unexpected EOF` and leaves orphaned containers holding
port 5110 (`docker ps` → `docker rm -f`).

The JSON reporter output at `playwright-report/client/test-results.json` is not
reliably overwritten on a Windows bind mount — trust the `--reporter=line`
stdout summary for pass/fail counts.

## Commands

```bash
cd packages/client
pnpm test:e2e:docker:build              # first time only
pnpm test:e2e:docker:start              # all client E2E tests
pnpm test:e2e:docker:start __tests__/favorites.spec.ts   # single spec
pnpm test:e2e:docker:plugins            # plugins subset
pnpm test:e2e:docker:changed [base]     # only specs affected since base
pnpm test:e2e:ui                        # local headed UI mode (functional only)
```

`test:e2e:docker:changed` (`scripts/e2e-changed.mjs`) picks the specs on the
host with `playwright test --list --only-changed=<merge-base>` and passes them
to `tests-local`; the container has no `.git`. The base is the argument, else
`git config branch.<name>.reviewBase`, else `origin/develop`. Playwright follows
the import graph of the spec files, and specs import `__tests__/` helpers and
`packages/shared/__mocks__`, never `src/`: a product-only change selects no spec
at all, and a change to a shared mock or helper selects nearly all of them. Use
it for branches that edit tests; a product change still needs the full suite.

A local run of the SDK suite (`cd packages/sdk && pnpm exec playwright test`)
serves the build in `packages/sdk/.next` through `next({ dev: false })`
(`packages/shared/__mocks__/e2e/testServer.ts`), not the sources. Run
`pnpm run test:build` in `packages/sdk` after every SDK or shared change first,
or the suite tests whatever build is lying there: a stale one fails on
behaviour the branch has long had and passes on what it no longer does.

`login`, `doceditor`, `sdk` and `management` have their own
`test:e2e:docker:*` scripts; the unified multi-package image lives in
`docker/e2e/compose.yaml` (see README → “E2E Testing with Playwright”).
