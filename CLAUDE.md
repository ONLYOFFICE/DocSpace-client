# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

```bash
# Unit tests (doceditor package, Vitest; __tests__/ there is Playwright E2E)
pnpm test:doceditor

# Run single unit test file
cd packages/shared && pnpm vitest run path/to/file.test.ts
cd packages/client && pnpm exec vitest run src/store/filesStore

# E2E tests (Playwright, requires Docker)
cd packages/client
pnpm test:e2e:docker:build    # First time only
pnpm test:e2e:docker:start    # Run all E2E tests

# Run single E2E test
cd packages/client && pnpm exec playwright test path/to/test.spec.ts

# Update E2E screenshots
pnpm test:e2e:docker:update-screenshots

# Translation tests (run after any locale changes)
cd common/tests && npx vitest run test/locales.test.js
```

## Architecture

### Build Pipeline

Static file hashes (browserDetector.js, config.json) are computed on-demand via `packages/shared/utils/static-hash.ts`.

### Dev Server

- Client (Vite): `http://localhost:5001` — served behind nginx proxy at port 8092
- Static assets (images, fonts, scripts): served by nginx from `/var/www/public/` at `/static/` prefix
  — the routing lives in `../buildtools/config/nginx/onlyoffice.conf` (see the
  buildtools section below); a new asset kind needs a `location` there
- Other dev ports: login 5011, doceditor 5013, management 5015, sdk 5099;
  Storybook: shared 8082, ui-kit 6006; E2E serve: client 5110, login 5111,
  sdk 5112, doceditor 5113, management 5115; Playwright reports 9325–9329
- Backend is a **sibling repo**: `../server` (run via VSCode tasks →
  `cd ../server/common/ASC.AppHost ; dotnet run --launch-profile frontend-dev`
  with `SKIP_CLIENT=true`; `APP_EDITION` unset = CE, `enterprise`/`developer`
  for EE/DE). `pnpm deploy` writes to `../publish/web`; SSR apps expect
  `../buildtools/config` for appsettings

### ui-kit: separate repo, consumed from npm

`@onlyoffice/apps-ui-kit` lives in its own repository (`docspace-ui-kit-react`)
and is **not** a git submodule, a pnpm workspace member, or a checkout inside
this repo. Its code is fixed there, never here. The six apps install the
published package from npm (`"@onlyoffice/apps-ui-kit": "^<version>"`); a new
release is picked up with `pnpm -r update @onlyoffice/apps-ui-kit@^<version>`,
committing the manifests together with `pnpm-lock.yaml`. Both first-party
packages sit in `minimumReleaseAgeExclude`, since they are adopted on release
day.

Unpublished builds of ui-kit, ai-chat, the plugin SDK and the Embed SDK are
switched in with the root `update-*` scripts (`update-ui-kit`,
`update-ai-chat`, `update-plugin-sdk`, `update-sdk-js`), never by hand: once a
specifier is `file:`, copying a new pack over and running `pnpm install`
silently keeps the cached copy. A local ui-kit checkout is served through
`pnpm run start:ui-kit-src` (a dev-server alias only; builds refuse to run
while it is set). Details, including the `pnpm pack` vs `npm pack` trap and the
ai-chat peer, in `.claude/rules/pnpm.md`.

### buildtools sibling repo

`../buildtools` (ONLYOFFICE Apps Build Tools) is a **separate, optional repo**,
not a submodule. The client clones, installs, builds and tests without it — so
treat every path there as "only if `../buildtools` exists", and never block or
fail client work because it is missing. It owns the nginx routing, the
appsettings and the build/install scripts the client runs behind, so when it
*is* checked out, client work regularly needs changes there. Its own
`../buildtools/CLAUDE.md` has the full layout (nginx routing in
`config/nginx/onlyoffice.conf`, upstream ports, appsettings overlays, the CI
Dockerfile, the frontend build entry points) and loads whenever buildtools is
a working directory.

A new asset kind, locale directory or app route is **not** served until
`config/nginx/onlyoffice.conf` gets a `location` for it, plus a `$cache_control`
rule and, for a new external origin, a `$content_security_policy` entry. The
frontend build entry points there are covered by no gate or CI, so a flag or
script change is only caught at release-build time.

Changes to any of this are committed **in the buildtools repo**, on its own
branch (`master` / `develop`, `feature/*`, `bugfix/*`), never from the client
repo. Check its branch state before editing — a fix may already exist on an
unmerged branch.

## Code Quality

### Language

All files committed to the repository — source code, comments, docs, Markdown,
commit messages, and planning notes — must be written in English. User-facing
strings are the only exception and must go through the i18n system, never
hardcoded.

### Branch review

Use the `review-branch` skill to review a branch against its parent, or a pull
request by its URL or number. With the `tea` CLI logged in to the Gitea host it
also finds the PRs and branches of the same change in the other repositories
(`relatedRepos` in `.claude/scripts/review/config.json`). ui-kit is a
separate repository that this repo consumes only as a published package, so a
ui-kit change must be reviewed inside a `docspace-ui-kit-react` checkout (its
own base branch, via `git config branch.<name>.reviewBase` or auto-detect) —
nothing in this repo's diff reflects it beyond the version bump.

### Dependency audits

The repo has several independent lockfiles, so a clean `pnpm audit` at the root
covers only the pnpm workspace. Use the `audit-deps` skill (or run
`node .claude/scripts/audit/audit-deps.mjs`) to audit every tree at once -
including the npm sub-projects under `common/` - and to get the override line
that fixes each finding. Overrides go in `pnpm-workspace.yaml` for pnpm trees
and in the project's own `package.json` for npm trees; ui-kit is a separate
repository and its findings belong there, not here.

### pnpm version

The pnpm version is hardcoded in three repos: `packageManager` and
`engines.pnpm` in `package.json`, seven Dockerfiles here, and two files in the
separate `docspace-ui-kit-react` repository. Only CI (`pnpm/action-setup`) and the buildtools build
image follow `packageManager` on their own — the Dockerfiles use
`npm install -g pnpm@…` and drift silently. buildtools must keep a bare
`corepack enable` and needs a flag audit on every major, since no gate or CI
covers it — `.claude/rules/pnpm.md` has the reasoning. Use the `update-pnpm`
skill to bump them together and regenerate both lockfiles.

### License headers

Every new source file (`.ts`, `.tsx`, `.js`, `.jsx`; `.scss` by convention)
must start with the standard AGPL header — copy it from any neighboring file,
or run `python3 common/scripts/update-license-headers.py` to fix headers in
bulk. Enforced for `.ts/.tsx/.js/.jsx` by `common/tests/test/license.test.js`
in the pre-push gate (tests, stories, configs and `.d.ts` are exempt); its
allowlist JSONs freeze pre-existing debt and must only ever shrink — see
`.claude/rules/source-checks.md` for details.

### Commit messages

Do not add `Co-Authored-By` trailers or any other AI-attribution lines to
commit messages.

### Git hooks (lefthook)

`lefthook.yml` runs a blocking pre-push gate — up to three sequential
commands, any failure aborts the push:

1. `npm --prefix ./common/tests run test:lefthook` — locale, asset, color,
   license-header and dependency checks (translation-completeness suites are
   skipped here, so a green push does **not** mean locales are complete)
2. one `nx run-many -t tsc lint test --parallel=3` over the six packages —
   type checking and Biome for all of them, unit tests for shared, client
   (incl. store tests), sdk and doceditor
3. only when the pushed commits touch `openspec/**`:
   `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` — every
   OpenSpec change and main spec, not only the ones you touched, so another
   team's broken artifact blocks your push too. The CLI is not a repo
   dependency: the first such push downloads the pinned version and needs
   the network. Raise the pin here and in `lefthook.yml` together.

`tsc`, `lint` and `test` are cached by Nx; their inputs are the named inputs
in `nx.json`. Each reruns when its own package changed (minus E2E screenshots
and Markdown) or `pnpm-lock.yaml` / `pnpm-workspace.yaml` changed. `tsc` and
`test` also watch the non-test, non-story files of the packages they depend
on and the root JSON they really import (`locales/.constants`, `locales/en`,
`scripts/config.json`); `test` also watches `public/images` (svgr imports).
`lint` watches only its own package plus shared's `biome.json` and
`biome-plugins/`: Biome never reads a dependency's files, so an edit in
`packages/shared` does not rerun another package's lint. A cold run takes a
minute or a few depending on the machine, a push with nothing changed seconds.
A new import of another root `public/` file into code or tests must be added
to those inputs, or the cache hides it.

Nx does not hash environment variables or the Node version: after switching
Node, or when a test result depends on an env variable (`POOL`), run
`pnpm nx reset` so the next push runs everything for real. Up to three Vitest
suites run at once with `--parallel=3`; if tests time out only under the gate,
rerun the same `nx run-many` command with `--parallel=1` to confirm it is load,
not a real failure.

The manual `pnpm run tsc`, `lint`, `test`, `test:client`, `test:sdk` and
`test:doceditor` go through the same cache and replay a stored result when
nothing changed. Nx prints only the output of failed tasks. `pnpm test:pre-push`
(the "Pre-push gate" button of the Tests group) runs the whole gate without
pushing; unlike a push it always runs the OpenSpec step.
`pnpm test:pre-push:no-cache` (the "Pre-push gate (no cache)" button) does the
same with the Nx cache skipped, without dropping it. To debug a blocked
push, run the failing task on its own; `pnpm nx reset` drops the cache if a
result looks stale. Never bypass the gate with `git push --no-verify`.

CI lives in Gitea Actions (`.gitea/workflows/frontend-common-tests.yaml`) but
is **manual-dispatch only** — there is no automatic PR/push CI, so the
pre-push gate is the only automatic check. CI additionally covers what
lefthook skips: full locale completeness, `pnpm licenses-audit`, and all
Playwright E2E suites.

## OpenSpec

`openspec/specs/<capability>/` holds the main specs of the whole web client:
what it does on the branch today, one `spec.md` of requirements per product
area and a `verification.md` that ties each claim to an E2E test, a unit test,
the code or a server spec (`../server/openspec/specs`, same names where the
domain is the same). `openspec/deviations.md` lists behaviour that looks wrong
and is therefore kept out of the requirements. Before changing behaviour, grep
the specs for the route, i18n key or operationId to find the governing
requirement; planned work goes through a change (`/openspec-propose`). A fix that
changes behaviour, or edits a test that a `verification.md` row cites, updates
that requirement and that row in the same commit:
`node .claude/scripts/openspec/coverage.mjs stale` lists the cited test lines
that moved. The `openspec-maintain` skill keeps the specs true after a merge
and reports their test coverage (`coverage.mjs counts`, `uncited`). Private rooms
keep their own workflow (`.claude/rules/private-rooms.md`); the AI agents are
specified by the open change `ai-chat-agents-design`.

## Internationalization (i18n)

User-facing strings always go through `t()`. **Never hardcode brand names or
product names** — neither in code nor in translation strings. Pass them as
`{{variables}}` via `getBrandName()` (`@docspace/shared/constants/brands`),
`getConstName()` (`@docspace/shared/constants/consts`) or `getCultureLabel()`
(`@docspace/shared/constants/cultures`).

Full reference (locale file locations, test rules, completeness reports,
supported languages) is in `.claude/rules/i18n.md`, loaded automatically when
editing locale files. For translation work use the `translate-locales`,
`translate-key` and `translate-progress` skills; `translate-stale` finds keys
whose English was reworded while the translations stayed behind — no test
catches that. `translate-comments` writes the translator comment in
`.meta` from the real call sites — run it before translating new keys, since
the translation skills use that comment as context.

## Detailed rules (auto-loaded by path)

| Rule | Loaded when editing |
|------|---------------------|
| `.claude/rules/client-architecture.md` | `packages/client/src/**`, `packages/shared/**` |
| `.claude/rules/source-checks.md` | `packages/**`, `public/images/**` |
| `.claude/rules/css-selectors.md` | `**/*.scss`, `**/*.css` — selectors that restyle the whole page |
| `.claude/rules/generated-artifacts.md` | `public/locales/.constants/**`, `**/biome-plugins/**`, `**/package.json` |
| `.claude/rules/unit-tests.md` | `**/*.test.*`, `**/__tests__/**` (unit), vitest configs |
| `.claude/rules/i18n.md` | `public/locales/**`, `common/tests/**` |
| `.claude/rules/bulk-locale-edits.md` | `public/locales/**`, `packages/*/public/locales/**`, `common/scripts/**` |
| `.claude/rules/e2e-tests.md` | `packages/client/__tests__/**`, `packages/shared/__mocks__/**` |
| `.claude/rules/link-preview.md` | `packages/client/index.html`, `packages/shared/utils/link-preview.ts`, `packages/shared/components/link-preview-meta/**`, `packages/login/src/app/link-preview/**` |
| `.claude/rules/access-matrix.md` | access rules for user types and room roles, and their specs |
| `.claude/rules/billing-access.md` | SaaS billing pages, stores and guards (payments, PaymentComplete, BillingSidebar, MainBar, paid backup, DocsConnect), and their specs |
| `.claude/rules/dashboard-matrix.md` | `packages/client/src/pages/Dashboard/**`, `dashboard-appearance.spec.ts`, its screenshots |
| `.claude/rules/openspec.md` | `openspec/**` — main specs of the product, finding the governing requirement |
| `.claude/rules/private-rooms.md` | private-room / encryption code, `openspec/specs/private-rooms/**`, its changes — the feature's spec-first workflow |
| `.claude/rules/pnpm.md` | `package.json`, `pnpm-workspace.yaml`, Dockerfiles, CI workflows |
| `.claude/rules/claude-settings.md` | `.claude/settings*.json` |
| `.claude/rules/vscode-tasks.md` | `.vscode/**`, `frontend.code-workspace` |
