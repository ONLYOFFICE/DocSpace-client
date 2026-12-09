# knowledge-base-from-room - verification

> Written 2026-12-09 on `feature/create-knowledge-from-room` for the change `create-knowledge-base-from-room`. The
> unit tests cited here passed on this branch; the E2E spec passed in the E2E container when its screenshots were
> taken. Server facts were read at `../server` commit `519263cf02`.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root.
`server` = the delta of the server change, `../server/openspec/changes/create-knowledge-base-from-room/specs/room-types/spec.md`,
which becomes part of `../server/openspec/specs/room-types/spec.md` when that change is archived.

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test), **SERVER-SPEC** (the server decides it).

| Claim | Source | Status |
|-------|--------|--------|
| **Where the action is offered** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:175` | E2E-CONFIRMED |
| A room admin on a Custom room | `packages/client/__tests__/knowledge-base-from-room.spec.ts:175`, `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:682` | E2E-CONFIRMED |
| The right is absent | `packages/client/__tests__/knowledge-base-from-room.spec.ts:193`, `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:695` | E2E-CONFIRMED |
| Header and Info panel | `packages/client/__tests__/knowledge-base-from-room.spec.ts:202`, `packages/client/src/store/contextOptionsStore/__tests__/ContextOptionsStore.filesContextOptions.test.ts:918` | E2E-CONFIRMED |
| **Rooms that are never a source** | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:715` (the cases set the right to true and still get no item; the menu item is the only caller of the summary and of the start) | UNIT-CONFIRMED |
| A private room | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:716` | UNIT-CONFIRMED |
| A knowledge base | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:739` (with the table case "A knowledge base" above it) | UNIT-CONFIRMED |
| An archived room | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:716` | UNIT-CONFIRMED |
| **Summary before the start** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:229`, `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:99` | E2E-CONFIRMED |
| A mixed room | `packages/client/__tests__/knowledge-base-from-room.spec.ts:229` | E2E-CONFIRMED |
| Closing the dialog | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:121`, `packages/client/__tests__/knowledge-base-from-room.spec.ts:229` | UNIT-CONFIRMED |
| The summary cannot be read | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:133` | UNIT-CONFIRMED |
| **Name of the new knowledge base** | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:167` (the rules of a room name: the forbidden characters and the 170-character limit) | UNIT-CONFIRMED |
| Default name | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:168` | UNIT-CONFIRMED |
| Blank name | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:175` | UNIT-CONFIRMED |
| **Nothing suitable to copy** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:260` | E2E-CONFIRMED |
| Only images | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:224`, `packages/client/__tests__/knowledge-base-from-room.spec.ts:260` | UNIT-CONFIRMED |
| An empty room | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:239` | UNIT-CONFIRMED |
| **Warning about AI credits** | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:250` | UNIT-CONFIRMED |
| Files to copy | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:251` | UNIT-CONFIRMED |
| **Confirmation for a protected room** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:275` (the request body with `confirmProtected` is asserted there) | E2E-CONFIRMED |
| A Virtual Data Room | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:277` (the dialog reads `protected` from the summary; which rooms are protected is the server's "Protected source rooms") | UNIT-CONFIRMED |
| Confirmation ticked | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:292` | UNIT-CONFIRMED |
| A room without protection | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:317` | UNIT-CONFIRMED |
| **Progress of the operation** | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:169`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:161` | UNIT-CONFIRMED |
| Running | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:138` | UNIT-CONFIRMED |
| A second start | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:189`, `packages/client/src/store/contextOptionsStore/__tests__/ContextOptionsStore.filesContextOptions.test.ts:948` | UNIT-CONFIRMED |
| An operation started in another tab | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:204` | UNIT-CONFIRMED |
| **A lost answer about the progress** | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:329`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:360` (the limit is `KNOWLEDGE_BASE_POLL_FAILURES_LIMIT`) | UNIT-CONFIRMED |
| The status cannot be read | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:360` | UNIT-CONFIRMED |
| One answer about the progress is lost | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:329` | UNIT-CONFIRMED |
| **Result of the operation** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:309` | E2E-CONFIRMED |
| All files copied | `packages/client/__tests__/knowledge-base-from-room.spec.ts:309`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:237` | E2E-CONFIRMED |
| Some files skipped | `packages/client/__tests__/knowledge-base-from-room.spec.ts:356`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:256` | E2E-CONFIRMED |
| **A failed operation** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:376`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:273` | E2E-CONFIRMED |
| Tariff limit reached | `packages/client/__tests__/knowledge-base-from-room.spec.ts:391`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:274` | E2E-CONFIRMED |
| The operation fails midway | `packages/client/__tests__/knowledge-base-from-room.spec.ts:376`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:302` | E2E-CONFIRMED |
| **A start refused while indexing is off** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:411`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:433` (the E2E case signs in as the owner and reads the text for admins) | E2E-CONFIRMED |
| Indexing turned off meanwhile | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:416` (a room admin reads the text for users) | UNIT-CONFIRMED |
| The right was taken away meanwhile | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:455` | UNIT-CONFIRMED |
| **The copy is a one-time snapshot** | the client has no code that links a base to its source room or brings files over later: its only calls are `getKnowledgeBaseSourceSummary`, `createKnowledgeBaseFromRoom` and `getKnowledgeBaseCreatingStatus` (`packages/shared/api/rooms/index.ts`), and the server copies once (server, "What the job creates"). No test proves an absence | CODE-ONLY |
| The source room afterwards | server, "What the job creates" (`products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs` [CreateKnowledgeBaseOperation.DoJob]: the job reads the source room and writes into the new base only) | SERVER-SPEC |
| A file added later | as the requirement above: nothing in the client reads the source room again after the start | CODE-ONLY |
| **What is not carried over** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:229` (the screenshot of the dialog: a name field and nothing to pick or carry over); the start request holds `title` and `confirmProtected` only, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:138` | E2E-CONFIRMED |
| A room with members and a link | server, "What the job creates", scenario "Nothing carried over" (`products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs` [CreateKnowledgeBaseOperation.DoJob]) | SERVER-SPEC |
| Files in folders | server, "What the job creates", scenario "Nested folders are flattened" (same file and method) | SERVER-SPEC |
