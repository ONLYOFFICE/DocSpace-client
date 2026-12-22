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
| **Where the action is offered** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:206` | E2E-CONFIRMED |
| A room admin on a Custom room | `packages/client/__tests__/knowledge-base-from-room.spec.ts:206`, `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:682` | E2E-CONFIRMED |
| The right is absent | `packages/client/__tests__/knowledge-base-from-room.spec.ts:224`, `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:695` | E2E-CONFIRMED |
| Header and Info panel | `packages/client/__tests__/knowledge-base-from-room.spec.ts:238`, `packages/client/src/store/contextOptionsStore/__tests__/ContextOptionsStore.filesContextOptions.test.ts:918` | E2E-CONFIRMED |
| **Rooms that are never a source** | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:715` (the cases set the right to true and still get no item; the menu item is the only caller of the summary and of the start) | UNIT-CONFIRMED |
| A private room | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:716` | UNIT-CONFIRMED |
| A knowledge base | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:739` (with the table case "A knowledge base" above it) | UNIT-CONFIRMED |
| An archived room | `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts:716` | UNIT-CONFIRMED |
| **Summary before the start** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:265`, `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:109`, `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:123` (each file left out carries its reason), `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.truncated.test.tsx:51` (the headers count the server's totals when the list is cut) | E2E-CONFIRMED |
| A mixed room | `packages/client/__tests__/knowledge-base-from-room.spec.ts:265`, `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:109` | E2E-CONFIRMED |
| Opening the files that will be copied | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:138` | UNIT-CONFIRMED |
| A long list | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:157` | UNIT-CONFIRMED |
| Loading the summary | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:178` | UNIT-CONFIRMED |
| Closing the dialog | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:200`, `packages/client/__tests__/knowledge-base-from-room.spec.ts:265` | UNIT-CONFIRMED |
| The summary cannot be read | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:212` | UNIT-CONFIRMED |
| **Name of the new knowledge base** | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:246` (the rules of a room name: the forbidden characters and the 170-character limit) | UNIT-CONFIRMED |
| Default name | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:247` | UNIT-CONFIRMED |
| Blank name | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:254` | UNIT-CONFIRMED |
| **Nothing suitable to copy** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:310` | E2E-CONFIRMED |
| Only images | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:303`, `packages/client/__tests__/knowledge-base-from-room.spec.ts:310` | UNIT-CONFIRMED |
| An empty room | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:319` | UNIT-CONFIRMED |
| **The preparation is paid** | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:331` | UNIT-CONFIRMED |
| Files to copy | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:332` | UNIT-CONFIRMED |
| **Confirmation for a protected room** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:326` (the request body with `confirmProtected` is asserted there) | E2E-CONFIRMED |
| A Virtual Data Room | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:358` (the dialog reads `protected` from the summary; which rooms are protected is the server's "Protected source rooms") | UNIT-CONFIRMED |
| Confirmation ticked | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:373` | UNIT-CONFIRMED |
| A room without protection | `packages/client/src/components/dialogs/CreateKnowledgeBaseFromRoomDialog/__tests__/CreateKnowledgeBaseFromRoomDialog.test.tsx:398` | UNIT-CONFIRMED |
| **Progress of the operation** | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:203`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:195` | UNIT-CONFIRMED |
| Running | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:171` | UNIT-CONFIRMED |
| A second start | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:229`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:244` (a double click starts one job), `packages/client/src/store/contextOptionsStore/__tests__/ContextOptionsStore.filesContextOptions.test.ts:948` | UNIT-CONFIRMED |
| **Each start is its own operation** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:360` (the job is read by the id its start answered with), `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:203`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:279` | E2E-CONFIRMED |
| Another job of the account runs | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:279` (a record of another job is not taken for this one), `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:203` (every read names the job by its id), `packages/shared/__mocks__/handlers/rooms/__tests__/knowledge-base-from-room-contract.test.ts:191` (the server starts a job of its own beside a running one) | UNIT-CONFIRMED |
| An answer that is not the record of a job | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:264` | UNIT-CONFIRMED |
| **An operation found on load** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:474`, `packages/client/__tests__/knowledge-base-from-room.spec.ts:441` (a job picked up on load refuses a second start at the menu), `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:363` (the shell calls it for a DocSpace admin or a room admin only; that condition is read in `packages/client/src/Shell.jsx`) | E2E-CONFIRMED |
| The page is loaded again | `packages/client/__tests__/knowledge-base-from-room.spec.ts:474`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:364` | E2E-CONFIRMED |
| Nothing is running | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:460`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:487` | UNIT-CONFIRMED |
| AI services off or the portal unpaid | `packages/client/__tests__/ai-services-disabled.spec.ts:139`, `packages/client/__tests__/unpaid-portal-requests.spec.ts:194`, `packages/client/__tests__/ai-services-disabled.spec.ts:163` (the last test shows the read is made with AI services on, so the empty lists are not vacuous) | E2E-CONFIRMED |
| Two jobs running | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:397` | UNIT-CONFIRMED |
| An answer that is not a list of records | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:470` (the rooms list mock of the E2E suite answers the status route with a folder in every spec that does not set up its own) | UNIT-CONFIRMED |
| **A lost operation** | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:638` | UNIT-CONFIRMED |
| The record of the job is gone | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:638`, `packages/shared/__mocks__/handlers/rooms/__tests__/knowledge-base-from-room-contract.test.ts:282` (a read by an id with no record answers with an empty list) | UNIT-CONFIRMED |
| **A lost answer about the progress** | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:582`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:613` (the limit is `KNOWLEDGE_BASE_POLL_FAILURES_LIMIT`) | UNIT-CONFIRMED |
| The status cannot be read | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:613` | UNIT-CONFIRMED |
| One answer about the progress is lost | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:582` | UNIT-CONFIRMED |
| **Result of the operation** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:360` | E2E-CONFIRMED |
| All files copied | `packages/client/__tests__/knowledge-base-from-room.spec.ts:360`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:311`, `packages/client/src/components/KnowledgeBaseCreatedToast/__tests__/KnowledgeBaseCreatedToast.test.tsx:50` | E2E-CONFIRMED |
| Opening the base | `packages/client/__tests__/knowledge-base-from-room.spec.ts:360`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:328`, `packages/client/src/components/KnowledgeBaseCreatedToast/__tests__/KnowledgeBaseCreatedToast.test.tsx:79` | E2E-CONFIRMED |
| Some files skipped | `packages/client/__tests__/knowledge-base-from-room.spec.ts:422`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:348`, `packages/client/src/components/KnowledgeBaseCreatedToast/__tests__/KnowledgeBaseCreatedToast.test.tsx:65` | E2E-CONFIRMED |
| A base this tab did not name | `packages/client/__tests__/knowledge-base-from-room.spec.ts:474`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:509` | E2E-CONFIRMED |
| **Files counted as not copied** | `packages/shared/__mocks__/handlers/rooms/__tests__/knowledge-base-from-room-contract.test.ts:334` (the count is the server's; the mock mirrors it and the client shows the number it is given) | SERVER-SPEC |
| A room with files of an unsupported format | `packages/shared/__mocks__/handlers/rooms/__tests__/knowledge-base-from-room-contract.test.ts:334`, `packages/client/src/components/KnowledgeBaseCreatedToast/__tests__/KnowledgeBaseCreatedToast.test.tsx:65` | UNIT-CONFIRMED |
| **A failed operation** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:494`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:524` | E2E-CONFIRMED |
| Tariff limit reached | `packages/client/__tests__/knowledge-base-from-room.spec.ts:509`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:525` | E2E-CONFIRMED |
| The operation fails midway | `packages/client/__tests__/knowledge-base-from-room.spec.ts:494`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:553` | E2E-CONFIRMED |
| **A start refused while indexing is off** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:529`, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:688` (the E2E case signs in as the owner and reads the text for admins) | E2E-CONFIRMED |
| Indexing turned off meanwhile | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:671` (a room admin reads the text for users) | UNIT-CONFIRMED |
| The right was taken away meanwhile | `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:710` | UNIT-CONFIRMED |
| **The copy is a one-time snapshot** | the client has no code that links a base to its source room or brings files over later: its only calls are `getKnowledgeBaseSourceSummary`, `createKnowledgeBaseFromRoom` and `getKnowledgeBaseCreatingStatus` (`packages/shared/api/rooms/knowledgeBase.ts`), and the server copies once (server, "What the job creates"). No test proves an absence | CODE-ONLY |
| The source room afterwards | server, "What the job creates" (`products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs` [CreateKnowledgeBaseOperation.DoJob]: the job reads the source room and writes into the new base only) | SERVER-SPEC |
| A file added later | as the requirement above: nothing in the client reads the source room again after the start | CODE-ONLY |
| **What is not carried over** | `packages/client/__tests__/knowledge-base-from-room.spec.ts:265` (the screenshot of the dialog: a name field and nothing to pick or carry over); the start request holds `title` and `confirmProtected` only, `packages/client/src/store/__tests__/KnowledgeBaseFromRoomStore.test.ts:171` | E2E-CONFIRMED |
| A room with members and a link | server, "What the job creates", scenario "Nothing carried over" (`products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs` [CreateKnowledgeBaseOperation.DoJob]) | SERVER-SPEC |
| Files in folders | server, "What the job creates", scenario "Nested folders are flattened" (same file and method) | SERVER-SPEC |
