# Design

## Context

See `proposal.md` for the motivation. No stashed design document covers this feature; the decisions below were taken
by the feature owner in the planning conversation of 2026-12-09.

Server state read at `../server` commit `0a16087981` (branch `feature/create-knowledge-from-room`, no commits of its
own yet), through CodeGraph and then in the source:

- A knowledge base is a room of its own type kept under the AI rooms root, and it is made there only.
  `FileStorageService.CreateRoomAsync` (`products/ASC.Files/Core/Core/FileStorageService.cs`) refuses the settings
  `private`, `indexing`, `lifetime`, `denyDownload`, `watermark`, `chatSettings`, `sendFormToExternalDB` and
  `saveFormAsXLSX` for it, checks the quota against the AI rooms quota setting, calls
  `CheckKnowledgeRoomCreationAsync` (refused while indexing is not set up), and counts the new room against the AI
  rooms tariff limit under its own lock (`countAIAgentChecker.CheckAppend`).
- The AI rooms root grants `Create` to everyone but users and guests (`FileSecurity`, the `FolderType.AiHub` branch
  of the root rules in `products/ASC.Files/Core/Core/Security/FileSecurity.cs`).
- A file saved into a knowledge base is validated and queued for indexing by the DAO itself:
  `FileDao.CopyFileAsync` copies the current stream and calls `SaveFileAsync`, and `FileDao.ValidateKnowledgeRoomFile`
  refuses a title `VectorizationGlobalSettings.IsSupportedContentExtraction` does not accept and a content length over
  `MaxContentLength` (`products/ASC.Files/Core/Core/Dao/TeamlabDao/FileDao.cs`,
  `products/ASC.Files/Core/Vectorization/Settings/VectorizationGlobalSettings.cs`). The copy gets a free title in the
  target folder (`GetAvailableTitleAsync`), so same-named files do not collide.
- The rights a copy needs are checked by the batch operation, not by the DAO: `CopyPermissionsCheck`
  (`products/ASC.Files/Core/Services/WCFService/FileOperations/CopyPermissionsCheck.cs`) asks `CanCopyAsync` and
  `CanDownloadAsync` for the file, the private-room rule, and the same format and size limits for a knowledge-base
  target. `FileSecurity` denies `Copy` to a reader of a room with a download restriction and allows it to roles above
  a reader.
- Copying a Form filling room leaves out its system folders (`FileMoveCopyOperation`, the
  `DocSpaceHelper.IsFormsFillingSystemFolder` filter).
- The closest existing operation is the room made from a template: `VirtualRoomsController.CreateRoomFromTemplate`
  (`POST api/2.0/files/rooms/fromTemplate`) checks the caller first, starts `CreateRoomFromTemplateOperation` through
  `RoomTemplatesWorker` (one record per portal and user, a finished record is replaced by the next start), and
  `GET api/2.0/files/rooms/fromtemplate/status` returns `RoomFromTemplateStatusDto` (`roomId`, `progress`, `error`,
  `isCompleted`). The operation makes the room, copies file by file with `FileDao.CopyFileAsync`, logs and skips a
  file that fails, and deletes the room when the operation fails as a whole. It refuses an AI room type as a
  template, so it cannot be reused as it is.

Client state on the branch:

- The room menu keys are chosen in `packages/client/src/store/filesStore/contextOptions.helpers.ts` (`duplicate-room`
  is gated by `item.security?.Duplicate`), and their labels and handlers are built in
  `packages/client/src/store/contextOptionsStore/filesContextOptions.helpers.ts`. The header menu and the Info panel
  menu go through the same builder.
- Room Duplicate shows its progress through the secondary operations progress (`OPERATIONS_NAME` in
  `packages/shared/constants/index.ts`), while the room-from-template flow polls its status once a second and shows
  only a toast.
- A room opens in the AI rooms section only when it is addressed as such (`CategoryType.AiHubRoom`,
  `/ai-rooms/{id}`); the template flow returns a room marked as belonging to Rooms.
- The create-room dialog of Rooms never offers the AI types (`getCreateRoomTypes` in
  `packages/shared/utils/rooms.tsx`), and the flow "create a room from files" checks the tariff limit of ordinary
  rooms, not of AI rooms.

## Goals / Non-Goals

**Goals:**

- One action that turns the files of a room into a knowledge base, with the user told beforehand what will and will
  not be copied.
- All eligibility and all checks on the server; the client shows what the server says.
- No silent partial result: skipped files are counted before the start and again in the result.

**Non-Goals:**

- Reusing the create-room dialog or the "create a room from files" flow.
- Any client-side estimate of the cost in AI credits; the dialog only warns.
- The `sdk` package menu.

## Decisions

### A copy, not a conversion

The base is a new room filled with copies. Converting the room in place was rejected: a knowledge base has no
folders, no editing, no external links and fewer roles, so a conversion would destroy what the room is used for, and
the server changes a room's type only in the one-off migration of legacy agents. Searching an ordinary room without
copying it was rejected for its size: the search, the linking to agents and the indexing pipeline all require the
knowledge-base type.

### A dedicated server operation

The copy runs as a server background operation modelled on `CreateRoomFromTemplateOperation`, not as the client
sequence "create an empty base, then start a batch copy" that the "create a room from files" flow uses. Reasons: that
client sequence loses its errors once the user has navigated; the batch copy refuses folders for a knowledge-base
target, so the client would have to walk the tree and filter the files itself; and a half-made base would stay behind
when the browser closes. The server operation makes the base, walks the tree, copies and deletes the base when it
fails as a whole.

Unlike the template operation, which calls `FileDao.CopyFileAsync` with no rights check because a template is copied
as a whole, this operation copies from a live room and MUST check for every file what `CopyPermissionsCheck` checks
(the copy and download rights of the caller, the private-room rule, the format and the size) and skip, not fail on, a
file that does not pass.

### Server contract

Implemented by the server change of the same name; read at `../server` commit `519263cf02` and again at `d47c800ca9` (branch
`feature/create-knowledge-from-room`) through CodeGraph and then in the source. The three actions live in
`products/ASC.Files/Server/Api/KnowledgeBaseFromRoomController.cs`; the controller carries `[AiFeature]`, so each of
them answers 403 while AI features are turned off on the portal, and 401 to an anonymous caller.

- `GET api/2.0/files/rooms/{id}/knowledgebase/summary` (`GetKnowledgeBaseSourceSummary`, operation
  `getKnowledgeBaseSourceSummary`) returns `KnowledgeBaseSourceSummaryDto`
  (`products/ASC.Files/Server/ApiModels/ResponseDto/KnowledgeBaseSourceSummaryDto.cs`): `eligibleCount`,
  `eligibleSize` (bytes), `skipped` with `unsupportedFormat`, `tooLarge` and `noAccess`, and `protected`. It reads
  only. 403 when the room's `CreateKnowledgeBase` right is false for the caller, 404 when the id names no room
  (`KnowledgeBaseSourceReader.GetSourceRoomAsync`, `products/ASC.Files/Core/KnowledgeBases/KnowledgeBaseSourceReader.cs`).
  A file is counted under one reason, in the order access, format, size (`KnowledgeBaseSource.GetSkipReason`,
  `products/ASC.Files/Core/KnowledgeBases/KnowledgeBaseSource.cs`); `protected` is true for a Virtual Data Room, a
  download restriction or a watermark (`KnowledgeBaseSource.IsProtected`, same file).
- `POST api/2.0/files/rooms/{id}/knowledgebase` (`CreateKnowledgeBaseFromRoom`, operation
  `createKnowledgeBaseFromRoom`) takes the body `CreateKnowledgeBaseFromRoomRequest`
  (`products/ASC.Files/Server/ApiModels/RequestDto/CreateKnowledgeBaseFromRoomRequestDto.cs`): `title` (required, not
  blank, at most 170 characters) and `confirmProtected` (optional, ignored for a room that is not protected). It
  returns `KnowledgeBaseCreatingStatusDto`, the record of a new job. The checks run in this order
  (`KnowledgeBaseFromRoomService.StartAsync`,
  `products/ASC.Files/Core/KnowledgeBases/KnowledgeBaseFromRoomService.cs`): 400 for a bad `title` (model validation, before
  the action runs); 404 when the id names no room; 403 when the right is false, which covers a room that is never a source and vectorization that is
  not set up, with the general "not enough permission" message for both; 402 at the tariff limit of AI rooms; 400
  for a protected room without `confirmProtected` true; 400 for a room with no eligible file. Otherwise it queues a new
  job under a new id, whatever other jobs of the caller are queued or running (`KnowledgeBaseWorker.PublishAsync`).
- `GET api/2.0/files/rooms/knowledgebase/status` (`GetKnowledgeBaseCreatingStatus`, operation
  `getKnowledgeBaseCreatingStatus`) returns a list of the caller's own jobs, oldest first, as
  `KnowledgeBaseCreatingStatusDto`; with the query `id`, only the record of that job
  (`KnowledgeBaseWorker.GetRecordsAsync`, `products/ASC.Files/Core/KnowledgeBases/KnowledgeBaseWorker.cs`). A record
  (`products/ASC.Files/Server/ApiModels/ResponseDto/KnowledgeBaseCreatingStatusDto.cs`) carries `id` (the job),
  `sourceRoomId`, `roomId` (-1 until the
  base exists and after a failed job that deleted its room; a failed job that could not delete the room keeps its
  id), `progress` (0 to 100; 100 only after a successful job), `error` (null while
  the job runs and after a successful one), `isCompleted`, `copiedCount`, `skippedCount`. `skippedCount` holds every file of the
  room that is not eligible, from the moment the job has read the room, plus every eligible file whose copy failed
  (`CreateKnowledgeBaseOperation.DoJob`, `products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs`).
  The list is empty when the account has no job, or none with this `id`. A record is kept for about 11 minutes after
  its job ends; the record of a job whose worker stopped is gone within about as long, and a job that waits in the
  queue for longer is missing from the list until it starts, though a read by its `id` finds it (server commits
  `571c572dad` and `47c367e93c`).
- The room carries `CreateKnowledgeBase` in its `security` object (`FilesSecurityActions.CreateKnowledgeBase` and
  the rule in `FilterEntryAsync`, `products/ASC.Files/Core/Core/Security/FileSecurity.cs`): true when the room is a
  Custom, Collaboration, Public, Form filling or Virtual Data Room in Rooms on the portal's own storage and not
  private (`KnowledgeBaseSource.IsSourceRoom`), the caller is neither a user nor a guest and may read the room, AI
  features are on and vectorization is set up.

What differs from the contract this change was planned against: a room that is never a source and a caller without
the right are refused with 403, not 400, and the 403 does not say whether vectorization is the reason, so the client
decides the indexing-off text from the AI configuration (`vectorizationEnabled`), which it reads again on that
refusal; a second
start while a job runs starts a job of its own (the server kept one job per account and answered with it until
`571c572dad`); a failed job reports `roomId` -1 unless its room could not be deleted. The client reads `roomId` only after a job that ended without an error.

A right on the room, rather than rules recomputed in the client, follows how `Duplicate` and `CreateRoomFrom` already
work and keeps the two repositories from disagreeing about who may do what.

The job (`CreateKnowledgeBaseOperation`, `products/ASC.Files/Core/KnowledgeBases/CreateKnowledgeBaseOperation.cs`)
creates the base through the existing room creation path, so the tariff limit, the indexing check and the webhook of
a created knowledge base are the ones `CreateRoomAsync` already produces. When it fails after the base was created,
or copies nothing, it deletes the copies and the base and reports the `error`.

### Flattening

Every eligible file of the room, at any depth, is copied into the root of the base. A knowledge base cannot hold
folders, and the DAO already gives a copy a free title, so same-named files from different folders get a numbered
name. The path is not kept: the owner chose the simplest form. The system folders of a Form filling room are left
out, so filled-in forms with personal data never reach a base.

### The summary is advisory

The summary is read when the dialog opens and the room may change before the copy runs. The operation therefore
applies the same checks again for each file and reports `copiedCount` and `skippedCount`; the client shows the
skipped count in the result. That count is not only the copies that failed: it starts as the number of files the
checks leave out, so it repeats what the summary said and adds what went wrong during the copy. The start is refused only when no file is eligible at that moment.

### Protected rooms

Copying is allowed, because the server already lets a role above a reader copy files out of such a room. What
changes is the audience: a knowledge base has no watermark and no download restriction, and an agent linked to it
answers from its content. The dialog says so and the request must carry `confirmProtected`, so the consent is checked
on the server and not only in the browser.

### Client structure

- `packages/shared/api/rooms`: three calls and their types.
- A new menu key next to `duplicate-room`, gated by `item.security?.CreateKnowledgeBase`, plus the exclusions of the
  spec as a second line of defence for a right that arrives wrongly.
- A dialog of its own under `packages/client/src/components/dialogs`, opened through the dialogs store. It owns the
  summary request, the name, the warnings and the confirmation.
- The progress goes to the secondary operations progress under a new operation name, polled from the status call the
  way the template flow polls; on completion the client refreshes the AI rooms count and shows a message that names
  the base as a link to `/ai-rooms/{id}`. It does not navigate: the operation can take minutes, and the user may be
  anywhere by then. The message is built as the messages of the file operations are (`Trans` with a link component,
  `SecondaryProgressDataStore`).
- Each start is a job of its own, followed by the id its start answered with: the store polls the status with that
  `id` and shows the job in the operations progress under the same id. A tab refuses a second start while a job it
  follows runs; the server would accept it, but one base at a time keeps the result messages apart.
- The shell reads the list of jobs once the client has loaded for a DocSpace admin or a room admin and follows every
  one still running, so a reload or a second tab does not lose it; the name of such a base is read from the base when
  it ends. A read by id that answers without the record ends the following as failed: the server drops the record
  of a job whose worker stopped. No limit on an unchanged progress is kept, since a queued job can wait longer than
  any such limit.
- New `Files` keys for the dialog, the progress label and the result (`Files:KnowledgeBaseFromRoomCreated` and
  `Files:KnowledgeBaseCreatedFilesSkipped`, both with the name of the base inside a `<1>` tag; a
  `Common` key of that wording would repeat `Webhooks:KnowledgeBaseCreated`, which the locale tests refuse); the
  existing `Common:CreateKnowledgeBase` for the menu item and `Common` keys for the indexing-off refusals.

## Risks / Trade-offs

- [A large room spends many AI credits at once] → the dialog shows the file count and size and the warning; no cap
  was asked for. A cap can be added later as a 400 of the start without changing the client flow.
- [Indexing fails silently when the credits run out, leaving a base marked as failed] → out of this change; the base
  then shows the existing failed state and the per-file retry.
- [Content of a protected room becomes readable to a wider audience] → explicit confirmation checked by the server;
  the new base has only its creator as a member.
- [The source room changes between the summary and the copy] → the operation re-checks every file and reports what
  it skipped.
- [The copy doubles the storage the content takes] → accepted; the base counts against the portal and AI rooms
  quota as any knowledge base does.
- [The server contract moves after the client is built] → the contract above names the server commit it was read
  at; the mocks name the server action they mirror.
- [Context-menu snapshot tests change] → updated in the same task as the menu key.

## Migration Plan

Nothing to migrate. The action appears only when the server reports the new right, so a client deployed before the
server shows no change, and a rollback of either side removes the action.

## Open Questions

- The exact wording of the new strings and the icon of the menu item.
