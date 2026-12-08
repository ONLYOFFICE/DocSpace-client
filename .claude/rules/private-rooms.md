---
paths:
  - "packages/shared/services/encryption/**"
  - "packages/shared/services/private-room/**"
  - "packages/shared/context/encryption/**"
  - "packages/shared/dialogs/passphrase-modal/**"
  - "packages/shared/dialogs/key-generation/**"
  - "packages/shared/dialogs/key-recovery/**"
  - "packages/shared/dialogs/key-change-dialog/**"
  - "packages/shared/api/privacy/**"
  - "packages/shared/utils/privateRooms.ts"
  - "packages/client/src/pages/Profile/Section/Body/sub-components/keys-management/**"
  - "packages/client/src/components/EncryptionProviderWrapper.jsx"
  - "packages/client/src/helpers/encryptedFileCreation.ts"
  - "packages/client/src/store/filesStore/encryption.helpers.ts"
  - "packages/client/src/store/uploadDataStore/encryption.helpers.ts"
  - "packages/client/__tests__/private-room*.spec.ts"
  - "packages/client/__tests__/keys-management*.spec.ts"
  - "packages/client/__tests__/encrypted-file-ui.spec.ts"
  - "packages/client/src/pages/PrivateLink/**"
  - "packages/client/config/plugins/private-link-policy*"
  - "packages/shared/utils/privateLinkPage.ts"
  - "packages/shared/__mocks__/handlers/privacyroom/**"
  - "packages/sdk/__tests__/e2e/private/**"
  - "packages/doceditor/__tests__/private-room-editor.spec.ts"
  - "packages/doceditor/src/hooks/useFileEncryptionKeys.ts"
  - "packages/doceditor/src/components/EncryptionProviderWrapper.tsx"
  - "packages/sdk/src/app/(private)/**"
  - "openspec/specs/private-rooms/**"
  - "openspec/changes/*private-rooms*/**"
  - "openspec/changes/archive/*private-rooms*/**"
---

# Private rooms are developed spec-first (OpenSpec)

Private (end-to-end encrypted) rooms are developed through OpenSpec changes
(the main specs of the rest of the product: `.claude/rules/openspec.md`). The
behaviour that exists on the branch is written down as main specs, and every
planned change is a change folder:

- `openspec/specs/private-rooms/<capability>/spec.md` — current truth, one
  file per capability (feature-gating, encryption-core, key-management,
  room-membership, file-operations, editor-integration, sdk-surface,
  server-contract, sidebar-section). Deliberate v1 limitations are requirements phrased as
  SHALL NOT, so do not "fix" one without a change that modifies the spec.
- `openspec/changes/<change>/` — proposal, delta specs, design, tasks for
  work that is not on the branch yet. `openspec list` shows them.
- `openspec/config.yaml` — project context and artifact rules the `/openspec-*`
  commands apply.

Workflow:

1. Before touching code under the paths above, read the owning spec and run
   `openspec list` to see whether a change already covers the work.
2. New work starts with `/openspec-propose <name>` (planning only), is
   implemented with `/openspec-apply-change`, and ends with `/openspec-archive-change`, which
   merges the delta into the main spec. Do not edit main specs by hand to
   describe behaviour that is not on the branch yet.
3. A bug fix that changes observable behaviour still goes through a change,
   even a small one; a pure refactor sets `skip_specs: true`.
4. `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` must pass
   before a push that touches `openspec/`. The pre-push gate runs it for such
   a push with the version pinned in `lefthook.yml` (see CLAUDE.md, "Git
   hooks"); run it yourself before committing a task so the push does not
   find it. The CLI is not a repo dependency; `npx` fetches it (set
   `OPENSPEC_TELEMETRY=0`).
5. Specs own the what and the why. Do not restate a requirement or a
   design decision in code or test comments; where the behaviour is
   counter-intuitive on its own (fail closed, a withheld action), leave at most
   a one-line pointer `Spec: <capability>, "<requirement name>"`. Test names
   carry the scenario name instead of a comment.
6. Server behaviour is never invented or guessed. Every statement about
   `../server` in a spec, design, task, MSW handler or contract test comes
   from its actual implementation, looked up with CodeGraph
   (`codegraph_explore` / `codegraph explore "<symbol names>"`, see
   `../server/.claude/rules/csharp-lsp.md`) and read in the source. Client
   types and existing mocks are not evidence. No `.codegraph/` in `../server`
   or no `codegraph` CLI: stop and ask the user to install and index it
   (`npm i -g @colbymchenry/codegraph`, then `codegraph init` in `../server`)
   instead of guessing. Details: the "Server behaviour" paragraph of
   `openspec/config.yaml`. The same applies after every pull of `../server`:
   read its new commits (`git log <last read>..HEAD`), explore the symbols
   they touch with CodeGraph, and record what landed in the change's
   design.md and tasks.md before the specs or the mocks change.
7. Commit after every completed task: one task (one ticked sub-item of
   tasks.md) = one commit with its code, tests, locales, mocks and the tick;
   planning edits and archives get their own commits. Subject in English,
   following the repository history: `<Package>: <Area>: <imperative
   summary>`, e.g. `Client: Private rooms: refuse key-less uploads before the
   upload session`, or `OpenSpec: <change>: <summary>` for artifact-only
   commits; body in plain prose, ending with `OpenSpec: <change> <task id>`.
   Commit on the branch the work is done on: `release/v4.1.0` (the feature
   branch was merged there by PR !798), or a feature branch made from it
   that pairs with a branch of the same name in `../server`, such as
   `feature/private-rooms-external-links`. No AI-attribution lines (CLAUDE.md), no `--no-verify`, no
   push unless asked. Full wording: the "Commits" paragraph of
   `openspec/config.yaml`.
8. Private rooms are a beta offered to every user; the interface shows no
   Beta badge since 2026-11-30 (`private-rooms-remove-beta-badge`), while
   `private-rooms-release-gate` still holds the conditions of general
   availability. The section follows the E2E
   rooms app (always on SaaS, the administrator's switch on standalone); an
   embedding frame also needs the host opt-in `privateRooms`
   (`packages/shared/utils/privateRooms.ts`). There is no browser-local
   flag; see `private-rooms/feature-gating`.
9. Before a task commit, type-check per package with `pnpm exec tsc` in
   every package the change reaches (`pnpm run tsc` through Nx can hang on
   its daemon). An edit under `packages/shared/__mocks__` reaches `login`
   and `management` too: they compile the shared mocks with a target below
   ES2015 and no `downlevelIteration`, so a spread of a `Set` or `Map` or a
   `for...of` over one fails there with TS2802 while shared, client, sdk
   and doceditor pass. Use `Array.from` in the mocks.
10. Security defects stay out of the repository, which is public. A defect
    that lets somebody read, change or delete what their rights do not
    allow, hands out a key, secret, token or personal data, skips a check,
    or breaks the encryption a private room promises is not written into
    any committed file before the fixing version is released: no spec,
    design, task, release note, mock comment, test name or commit message
    describes it, its route or its consequence. This covers the client,
    `../server` and the Document Server. A defect counts while a released
    version has it or the next release will ship with it; one fixed before
    any release carried it is written up like any other fixed bug. Tell
    the user about an open one in the conversation instead; the owner
    decides where the details are kept. A task for such a fix says what
    the behaviour shall be and how it is accepted, nothing about what goes
    wrong today. A deliberate limit of the design, written as SHALL NOT in
    the main specs, is not a defect. Full wording: the "Security defects"
    paragraph of `openspec/config.yaml`.
