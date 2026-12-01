# Review-deep profile — client

The client half of `/docspace:review-deep`. Stack: pnpm + Nx monorepo, React, MobX, TypeScript;
packages `client`, `login`, `doceditor`, `management`, `sdk`, `shared`.

## Scan

The plugin's scope script (its full path is in the skill's "Repo profile" section) with
`[<base>] --diff`, then `git diff --check <merge-base>`.

The scope script gives the base, the merge-base, the commits and the diffstat. There is no hint
scanner: the reviewers find the rule signals themselves, from the rules their bundle names. Worktree
mode is `git diff <merge-base>` plus `git status --porcelain` for untracked files.

Stateful code for lens G: stores that poll or retry, socket handlers (`SocketHelper`, `SocketEvents`),
upload and download queues (`uploadDataStore`, the private-room services), timers
(`setInterval`, `setTimeout` loops), and anything under `packages/shared/services/`.

The client's review profile `review.md` holds the **Diff traps** (a ui-kit change is only a version
bump here) — read it in §1.

## Rule bundles

| Reviewer | Rules | Over |
|---|---|---|
| A-source | `source-checks.md`, `generated-artifacts.md` | every changed source file and image |
| A-arch | `client-architecture.md` | `packages/client/src/**`, `packages/shared/**` |
| A-i18n | `i18n.md`, `bulk-locale-edits.md` | changed locale files and the `t()` call sites |
| A-access | `access-matrix.md`, `billing-access.md`, `dashboard-matrix.md` | when the diff touches access rules, billing pages, stores and guards, or the Dashboard |
| A-tests | `unit-tests.md`, `e2e-tests.md` | changed tests, mocks and vitest/playwright configs |
| A-tooling | `pnpm.md`, `claude-settings.md`, `vscode-tasks.md` | manifests, Dockerfiles, CI, `.claude/`, `.vscode/` |
| A-feature | `private-rooms.md`, `link-preview.md` | their own paths |

A billing diff also gets `/billing-review` once, by the coordinator.

## Extra lenses

- **C. Contract with the server** — when the diff touches `packages/shared/api/**` or the types of a
  request or response: the field names, optionality and enums match what the server endpoint really
  sends and accepts (read the controller and DTO in `../server` when it is checked out); a request
  the client now sends differently is a contract change the PR names.
- **F. Translations** — when locale values change: the scan-free version of the server's lens F —
  meaning matches English, `{{placeholders}}` and markup intact and untranslated, the terms match the
  rest of that language (`.claude/skills/translate-locales/terminology.md`), no English copy posing as
  a translation. Findings in low-resource locales are lower-confidence.
- **S. OpenSpec** — when `openspec/specs/` holds a capability the diff reaches (today: private rooms)
  or the branch changes a file under `openspec/`: each governing requirement holds, is broken, or is
  extended; a broken one the branch neither changes nor proposes is a blocker
  (`.claude/rules/private-rooms.md`).

## Lens additions

- **B**: a MobX store getter whose meaning changed — walk every observer component and every other
  store that reads it; a `useEffect` whose dependencies changed — the run it now skips or repeats; a
  route or a redirect — every entry point (direct link, reload, back button).
- **D**: a list row component or a selector re-created on every render; an observable read inside a
  loop over items; a request per list item; a large import added to a shared entry chunk.
- **E**: access decided by hiding a control instead of by the guard or the server; a token, a
  password or personal data written to `localStorage`, a URL or a log; `dangerouslySetInnerHTML` with
  a value that is not sanitized; a public-link or guest path reaching a page that assumes a
  signed-in user.

## Cross-cutting matrix

One row per new or changed page, route, dialog or store action that changes data:

| Column | Question |
|---|---|
| access | guarded by the same condition the server enforces (`access-matrix.md`, `billing-access.md`) |
| i18n | every user-facing string through `t()`, the keys in every locale |
| socket | the change another tab or user makes reaches this view (socket subscription) |
| empty and error states | what the user sees when the request fails or returns nothing |
| mobile | the view on a phone width |
| e2e | a spec covers the new path (`e2e-tests.md`) |

## Class matrices

| Matrix | One row per | The cell answers |
|---|---|---|
| store getters | getter whose meaning the diff changed | every reader of it, and whether each still means the same |
| request fields | field of a new or changed request or response type | the server side that sends or reads it, by name |
| locale keys | key the diff adds, renames or deletes | present in every locale; every `t()` that uses it exists; none left unused |

## Build and tests

```bash
pnpm exec biome check <changed files>
pnpm nx run-many -t tsc -p <changed packages>
cd packages/<pkg> && pnpm exec vitest run <path>
cd packages/client && pnpm exec playwright test <spec>    # E2E, needs the test build
```

Environmental traps: E2E screenshots are valid only from the Docker image; a stale Nx cache
(`pnpm nx reset`); a ui-kit tarball installed from a stale pack (`.claude/rules/pnpm.md`).

## Proving red

Run the fix's test on the parent commit (or with the fix's hunk reverted) and see it fail; then on
the fix, and see it pass. Write both results in the PR description: a commit message here is a
single subject line (`writing.md`).

## Gate

The pre-push gate in `lefthook.yml`: `npm --prefix ./common/tests run test:lefthook`, then
`pnpm nx run-many -t tsc lint test` over the six packages, then `openspec validate --all --strict`
when `openspec/**` changed. A hand-over states that the gate passed on the final tree.

## Dependencies

| Dependency | If it is missing |
|---|---|
| `typescript-lsp` plugin | navigate by reading and `git grep`; blast-radius claims marked unverified |
| `../server` checkout | lens C reads only the client side and says so |
| ui-kit clone | the ui-kit half of a version bump is not reviewed; say so |

## Do not report

- formatting of `pnpm-lock.yaml`, generated locale `.meta` files or E2E screenshots;
- an `en`-only new key as a blocker: it is a follow-up for `/translate-key`;
- key order in locale files as more than a nit.

## Hand-over extras

No extra lines. The block goes into the PR description only, never into a commit body: a commit
message here is a single subject line (`writing.md`). A reviewer looks for it there.
