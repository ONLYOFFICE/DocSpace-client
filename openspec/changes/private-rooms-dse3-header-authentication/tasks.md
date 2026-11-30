# Tasks

**Deferred to the next version** (owner decision of 2026-11-02): header
authentication waits for a Document Server release whose library reads
container version 3, so as not to complicate the transition. Until then the
portal writes version 2 only, and `private-rooms-dse3-header-limitation`
records the unauthenticated header fields as a v1 limitation in
`private-rooms/encryption-core`. The open tasks below stay as the plan;
task 2.3 retires that limitation when the change resumes.

## 0. Decisions (before any code)

- [x] 0.1 Record the answers to the three decisions (version bump, migration policy, Document Server acceptance of version 3): decided 2026-10-26, bump to 3, no migration, Document Server support required by `private-rooms-editor-contract`; recorded in proposal.md and design.md.

## 1. Format constants and associated data

- [ ] 1.1 Add `DSE3_VERSION_V3` next to the existing version constant in `packages/shared/services/encryption/types.ts`, keep the v2 constant for reading, and document the header-prefix slice (flags through nameLen) that version 3 authenticates; verify with `cd packages/shared && pnpm exec vitest run services/encryption/__tests__/wire-format.test.ts` after extending it with the v3 layout case.
- [ ] 1.2 Make `buildChunkAad` and `buildNameAad` in `streaming-encryption.ts` take the container version and append the header-prefix bytes for version 3; verify with unit tests asserting the exact AAD bytes for v2 and v3.
- [ ] 1.3 Let the header builder take the version to write (2 or 3) behind a default constant of 2 (design decisions 4 and 6), and branch the parser on the version byte (2 or 3; anything else rejected before decryption); verify with new cases in `__tests__/streaming-encryption.test.ts` for round-trip v3, round-trip v2 as the default, read v2 fixture, reject v4.
- [ ] 1.4 BLOCKED on a Document Server release that declares a library reading version 3 (`private-rooms-editor-contract` 1.2 and 1.6) and on proposal decision 4: flip the default written version to 3 and record the release in design.md; verify with the default case of 1.3 updated and a case in `packages/shared/services/private-room/__tests__/encrypted-upload-orchestrator.test.ts` asserting a new upload writes version 3.

## 2. Tamper coverage

- [ ] 2.1 Extend `__tests__/dse3-tampering.test.ts` with version-3 cases: flags byte flipped, IS_FORM cleared, has-name cleared with nameLen zeroed, chunkPlaintextSize changed, nameLen changed; verify each fails with the authentication error and that the same mutations on a v2 fixture still behave as before (documenting the v2 limitation).
- [ ] 2.2 Mark the decrypt result with `headerAuthenticated` (true for v3, false for v2) and cover it in `__tests__/streaming-encryption.test.ts`.
- [ ] 2.3 Retire the v1 limitation recorded by `private-rooms-dse3-header-limitation`: this change's `encryption-core` delta removes the requirement "DSE3 header flags and name length are not authenticated" (or narrows it to the version-2 containers that stay readable unmigrated, decided when the change resumes), and the two tests of the `describe("DSE3 v2 header flags and name length")` block in `__tests__/dse3-tampering.test.ts`, "Form flag cleared in storage" and "Encrypted name stripped in storage", get version-3 counterparts that fail with the authentication error. Verify: `cd packages/shared && pnpm exec vitest run services/encryption/__tests__/dse3-tampering.test.ts` and `npx -y @fission-ai/openspec@latest validate private-rooms-dse3-header-authentication --strict`.

## 3. Upload, download, re-import and name recovery on version 3

- [ ] 3.1 Run the private-room integration suites (`packages/shared/services/private-room/__tests__/{upload-download,filename-recovery,cross-user-download}.integration.test.ts`) against version-3 output, produced through the version parameter of 1.3, and against the default, and add a v2-fixture re-import case to `encrypted-upload-orchestrator.test.ts` asserting that a version-2 container is read and the re-import is written in the version the header builder writes (revised on 2026-11-20: a re-import is a new upload, `private-rooms-invite-and-upload-robustness` decision 1); verify green.
- [ ] 3.2 Confirm the 4 KiB range read used for name recovery still covers the header for v3 (layout unchanged); verify with the existing `encrypted-filename-recovery.test.ts`.

## 4. Server and editor compatibility

- [x] 4.1 Grep `../server` for any DSE3 version check (`grep -rn "DSE3" ../server --include=*.cs`) and record the result in design.md; if a check exists, open a task in `private-rooms-server-hardening`; verify the note is present.
- [x] 4.2 Record in `private-rooms-editor-contract` that the Document Server reads DSE3 versions 2 and 3 and writes version 3 (2026-10-26); verified by the requirement "Versioned Document Server encryption contract" and its scenario "Container versions" there.
- [ ] 4.3 Ask the desktop developer, together with task 2.0 of `private-rooms-remove-dead-api-calls`, whether the new desktop crypto engine parses DSE3 and accepts version 3; record the answer and its date in design.md before merging.
- [x] 4.4 Record what the Document Server reads today (build 10.0.0.133 ships the library of 2026-07-01, version 2 only) and the rule that the portal writes version 2 until a release reading version 3 is declared (`private-rooms-editor-contract` D6); done 2026-10-30 in design.md (Context "Document Server state", decisions 4 and 6), proposal.md and the delta spec.

## 5. Integration check

- [ ] 5.1 Run the pre-push gate (`pnpm run tsc`, `pnpm run lint`, `pnpm run test`, `pnpm run test:client`) and the E2E spec `packages/client/__tests__/encrypted-file-ui.spec.ts`; verify green.
- [ ] 5.2 Confirm `npx -y @fission-ai/openspec@latest validate private-rooms-dse3-header-authentication --strict` passes.

## Workflow follow-up

- Do not flip the written version (task 1.4) before task 4.3 is answered and the Document Server release that reads version 3 is named; the read side, the associated data and the tamper coverage do not wait.
- `private-rooms-editor-contract` modifies the same "PDF form flag in the header" requirement (the server's plaintext rule); whichever change archives second re-applies the other's wording on top of the main spec before `openspec validate`. Done on 2026-11-10: the editor contract's wording (the 300-byte window and its two scenarios) reached the main spec by a sync, and this delta's block was rebased on it.
- `private-rooms-spec-consistency` renamed the main limitation to "DSE3 header flags, chunk size and name length are not authenticated" (the chunk size joined the list) and added "Older versions of a file are not detected". When this change archives, its version-3 header binding must modify or remove that limitation for version-3 containers (version-2 files stay unauthenticated). The version-3 associated data binds the header bytes but neither the file id nor a version, so it does not close the older-version limitation.
- Archive with `/docspace:openspec-archive-change private-rooms-dse3-header-authentication` after review.
