# Tasks

Keep the pre-push gate in mind throughout: tsc, Biome, the locale tests and the shared, client and sdk unit tests must
stay green. Every ticked task is one commit (`openspec/config.yaml`, "Commits").

## 1. Server contract

- [x] 1.1 Wait for the server change `create-knowledge-base-from-room` in `../server` to land the summary, start and status operations and the `CreateKnowledgeBase` right; then read them through CodeGraph and in the source, and replace "Server contract" of `design.md` with what the server implements (routes, field names, status codes, the controller actions and DTO files, the server commit id). Verify: every contract line of `design.md` cites a server file, and `npx -y @fission-ai/openspec@2.3.0 validate create-knowledge-base-from-room --strict` passes.
- [x] 1.2 If the server contract differs from the delta spec (a reason of skipping, a status code, the protected flag), update `specs/knowledge-base-from-room/spec.md` before any code. Verify: the same validate command passes and the difference is named in the commit body.

## 2. API and mocks

- [x] 2.1 Add the summary, start and status calls with their types to `packages/shared/api/rooms`, and the `CreateKnowledgeBase` right to the room security type. Verify: `pnpm exec tsc --noEmit -p tsconfig.json` in `packages/shared` and `packages/client`.
- [x] 2.2 Add MSW handlers for the three calls under `packages/shared/__mocks__/handlers/rooms`, mirroring the server actions named in task 1.1 (doc comment names each action), with variants for a mixed room, a room with nothing suitable, a protected room, a refused start (tariff limit, indexing off) and an operation that ends with an error or with skipped files. Verify: a contract test next to `create-room-contract.test.ts` passes with `cd packages/shared && pnpm exec vitest run __mocks__/handlers/rooms`, and `tsc` passes in `packages/login` and `packages/management`.

## 3. Menu action

- [x] 3.1 Add the menu key next to `duplicate-room` in the room menu, gated by the `CreateKnowledgeBase` right and never offered for a private room, a third-party storage room, an archived room, a template or an AI room; add its label and handler, so that the header menu and the Info panel menu get it too. Update the context-menu snapshots. Verify: new unit cases for "Where the action is offered" and "Rooms that are never a source" in the files store context-options tests pass with `cd packages/client && pnpm exec vitest run src/store/filesStore src/store/contextOptionsStore`.
- [x] 3.2 Add the `en` strings of the menu item and the dialog, write their translator comments with the `translate-comments` skill, translate them with the `translate-locales` skill, and run the locale tests. Verify: `cd common/tests && npx vitest run test/locales.test.js` passes.

## 4. Dialog

- [x] 4.1 Build the dialog: it reads the summary, shows the counts, the size and the reasons, holds the name field prefilled with the room name, and keeps the confirm button disabled while loading, on a failed summary, with a blank name, or with nothing suitable to copy. Verify: unit tests for "Summary before the start", "Name of the new knowledge base" and "Nothing suitable to copy" pass with `cd packages/client && pnpm exec vitest run src/components/dialogs`.
- [x] 4.2 Add the notice that the preparation is paid (first written as an AI credits warning) and the protected-room notice with its confirmation, and send `confirmProtected` with the start. Verify: unit tests for "The preparation is paid" and "Confirmation for a protected room" in the same test file pass.

## 5. Operation and result

- [x] 5.1 Start the operation on confirm, show it in the secondary operations progress under its own operation name, poll the status until it ends, and refuse a second start while the user's operation runs. Verify: store unit tests for "Progress of the operation" pass with `cd packages/client && pnpm exec vitest run src/store`.
- [x] 5.2 On success show `Files:KnowledgeBaseFromRoomCreated` (with the skipped count when there is one), refresh the AI rooms count and open the base under `/ai-rooms/{id}`; on a refused start or a failed operation show the server error, the tariff limit message or the indexing-off text, and do not navigate. Verify: store unit tests for "Result of the operation", "A failed operation" and "A start refused while indexing is off" pass with the same command.

## 6. End-to-end tests and verification rows

- [x] 6.1 Add `packages/client/__tests__/knowledge-base-from-room.spec.ts` covering: the action in the three menus and its absence without the right; the summary of a mixed room; nothing suitable; the protected-room confirmation; progress and navigation to the base; skipped files in the result; a refused start; and that the opened base does not offer the action itself. The limits "The copy is a one-time snapshot" and "What is not carried over" are decided by the server and by the absence of client code, so no E2E test proves them. Take the screenshots with `pnpm test:e2e:docker:update-screenshots`. Verify: `cd packages/client && pnpm exec playwright test __tests__/knowledge-base-from-room.spec.ts` passes in the E2E container.
- [x] 6.2 Write `specs/knowledge-base-from-room/verification.md` with one row per requirement and scenario of the delta, citing the tests of groups 3 to 6 (E2E-CONFIRMED or UNIT-CONFIRMED), SERVER-SPEC for what only the server decides, and CODE-ONLY with the reason for anything no test reaches. Verify: every cited line opens a test (`it`, `test`, `describe` or their `.each`); `node .claude/scripts/openspec/coverage.mjs stale` reads only `openspec/specs`, so it checks these rows only after the change is archived.

## 7. Integration checks

- [x] 7.1 Run the whole gate without pushing: `pnpm test:pre-push`. Verify: it ends green.
- [x] 7.2 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Verify: it reports no error and no warning for this change.

## 8. Findings of the test on the stand

- [x] 8.1 Read the status before a start and refuse honestly when the server answers with the account's running operation: say that a knowledge base is still being created, follow that operation, and do not report the base asked for as created. Verify: store unit tests for "An operation started somewhere else" pass with `cd packages/client && pnpm exec vitest run src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts`.
- [x] 8.2 Pick the account's running operation up when the client has loaded for a DocSpace admin or a room admin, and stop following an operation whose status has not changed for ten minutes. Add a default mock of the status route for every E2E spec. Verify: store unit tests for "An operation found on load" and "An operation that went silent" pass with the same command, and the contract test passes with `cd packages/shared && pnpm exec vitest run __mocks__/handlers/rooms`.
- [x] 8.3 Replace the navigation to the new base with a message that names the base as a link, built as the messages of the file operations are; reword `Files:KnowledgeBaseFromRoomCreated` and `Files:KnowledgeBaseCreatedFilesSkipped` to carry the name in every language, with their translator comments. Verify: `cd packages/client && pnpm exec vitest run src/components/KnowledgeBaseCreatedToast` and `cd common/tests && npx vitest run test/locales.test.js` pass.
- [x] 8.4 Update the E2E spec for the link, add the cases of an operation started in another tab and of one found on load, and regenerate `verification.md`. Verify: `cd packages/client && pnpm exec playwright test __tests__/knowledge-base-from-room.spec.ts` passes in the rebuilt E2E container, and `pnpm test:pre-push` ends green.

## 9. The dialog names the files

- [x] 9.1 Turn the dialog into a side panel in the style of "Download as": the files of the summary's `files` in two groups, "Will be copied" (closed) and "Will not be copied" (open, each file with its reason), 100 rows a page with "Show more", no file sizes, and a notice that the preparation is paid in place of the AI credits warning; drop the keys the counts used. Verify: `cd packages/client && pnpm exec vitest run src/components/dialogs/CreateKnowledgeBaseFromRoomDialog` and `cd packages/shared && pnpm exec vitest run __mocks__/handlers/rooms` pass.
- [x] 9.2 Translate the new `Files:KnowledgeBaseFromRoom*` keys into the languages other than English and Russian, with their translator comments. Verify: `cd common/tests && npx vitest run test/locales.test.js` passes, completeness included.
- [x] 9.3 Update the screenshots of the dialog in the E2E container. Verify: `pnpm test:e2e:docker:start __tests__/knowledge-base-from-room.spec.ts` passes.

## 10. A job of its own for each start

The server moved to several jobs per account at `571c572dad`: each start answers with a new job named by `id`, and the
status route lists the caller's jobs, or reads one with `?id=`. The single record that 8.1 and 8.2 were built on is
gone, so what they added for it goes too.

- [x] 10.1 Read the record of a job with `id` and `sourceRoomId`, follow the started job by its id and show it in the operations progress under that id; drop the read before a start and the limit on an unchanged progress. Verify: `cd packages/client && pnpm exec vitest run src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts` passes.
- [x] 10.2 On load, follow every running job of the list. Verify: the store tests of "An operation found on load" pass with the same command.
- [x] 10.3 Mock the jobs list and the read by id, and update the contract test and the E2E spec. Verify: `cd packages/shared && pnpm exec vitest run __mocks__/handlers/rooms` passes, and `cd packages/client && pnpm exec playwright test __tests__/knowledge-base-from-room.spec.ts` passes its functional checks.

## Workflow follow-up

- The server work is the change `create-knowledge-base-from-room` in `../server`, proposed and applied there under
  that repository's own rules; task 1.1 waits for it.
- Archive the change after both sides are merged, with the `confirm-main-specs` check and the verification rows moved
  into the new main spec.
