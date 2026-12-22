# Design

## Context

See proposal.md for the motivation and the scope. No stashed design document
covers a recovery key of the portal; the decisions of stages 1, 2 and 3a are
in the archived changes
`openspec/changes/archive/2026-12-12-private-rooms-recovery-key-recipient/design.md`,
`openspec/changes/archive/2026-12-14-private-rooms-recovery-key-coverage/design.md`
and
`openspec/changes/archive/2026-12-17-private-rooms-recovery-key-restore/design.md`
and are not repeated here. Where this file says "stage 3a, decision N" it
means the third of them.

The plan, the stage page and the draft of the stage-3b contract are kept
outside the repository by the owner of the plan. Stage 3b covers, on the
client, the follow-ups of the review of stage 3a, the management of the key
and of its list by a group, the member the organization adds to a room, the
owner of a room without one, and the check of the stored entries. The
server team works under the same change name on the branch
`feature/private-rooms-organization-key` of `../server`.

### Client as it is

Read through CodeGraph on 2026-12-17, branch
`feature/private-rooms-organization-key` at `5db0532556a`, which holds the
merge of `release/v4.1.0` made before the archive of stage 3a. Task 1.1
merges `release/v4.1.0` again and reads the statements below anew where the
merge touched their files.

Task 1.1 merged `release/v4.1.0` at `0822fd1cc48` in `c0a1d1ed86a`
(2026-12-17). The merge brought the ui-kit package, `pnpm-lock.yaml` and two
billing keys of `Common.json`; it touched no file this section names, so the
statements below stand as read.

- The check for an issued file key is `organizationKeysOf` of
  `packages/shared/services/encryption/recovery-key-sender.ts`, called by
  `unwrapDekForCurrentUser` (`room-file-access.ts`) right after the sender
  id is read. It reads the device's record under `RECOVERY_KEY_PIN_NAME`
  (`TofuStore.readRecordOf`), compares the sender id with the `keyId` of
  the record's extras, the id of the trust state (`bindTrustStateKeyId`)
  and the id the editor gave (`noteRecoveryKeyOfSettings`), and answers the
  pinned public keys, the latest first (`latestFirst`). With no pinned key
  it asks `resolveOrganizationKey`, which calls the last resolver
  registered with `registerOrganizationKeyResolver`.
- What the device remembers next to its pin is `TofuRecordExtras` of
  `tofu-store.ts`: `keyId`, `decision`, `noticeShown`, `origin`
  (`"first-seen" | "confirmed"`) and `recordWrittenAt`. `remember` of
  `recovery-key-trust.ts` writes them with `TofuStore.setExtras`: the
  origin of a record it took, else the origin its caller names, else the
  one the device remembers, else `"first-seen"`. `devicePinOf` turns a
  stored record into a `DevicePin` without the origin.
- `trustIssuedRecoveryKey(owner, keyId, confirm)` of
  `recovery-key-trust.ts` is the resolver's body: one answer per key id
  (`issuedAnswers`), after the running decision (`running`); it reads the
  pins (`TofuStore.readKeys`), asks `confirm` with the key of the state
  when that key has the sender's id, then `TofuStore.acceptKey`, `remember`
  with the origin `"confirmed"` and the decision of the state, and
  `publish`. The client's `RecoveryKeyTrust` component
  (`packages/client/src/components/RecoveryKeyTrust.tsx`) registers it and
  raises the dialog of `packages/shared/dialogs/organization-file-trust`.
  The change dialog is settled by `acceptChangedRecoveryKey` and
  `refuseChangedRecoveryKey`; a refused key id is kept in `refusedKeyId`
  for the page, and `settle` sets `raiseChangeDialog` from it.
- `decideRecoveryKeyTrust(key, pin, record)` is the table of stage 3a,
  decision 2, unchanged by this change.
- The recovery of one user is `restoreUserAccess` of
  `packages/shared/services/private-room/recovery-key-restore.ts`: it
  takes `userKey: TRecoveryUserKey` (`{ id, publicKey }`,
  `packages/shared/api/privacy/types.ts`), reads the rooms of the user with
  `getRecoveryRooms` and wraps per room. `RestoreAccessDialog`
  (`packages/client/src/components/dialogs/RestoreAccessDialog/index.tsx`)
  reads `getRecoveryUserKeys` and `getRecoveryRooms`, renders the step of
  the keys with `FingerprintGroups` under `Common:RestoreAccessKeysText`,
  then `RecoveryPhraseInputModal` for the words and the run. This stage
  makes it choose the pair with `selectUserKey` and adds the tick
  (decisions 5 and 6).
- The user's own client chooses its key pair with `selectUserKey` of
  `packages/shared/services/encryption/select-user-key.ts`: the pair with
  the latest `date`, the later of equals. Its callers include
  `getUserEncryptionKeysImpl`
  (`packages/client/src/store/uploadDataStore/selectors.helpers.ts`), the
  client's and the editor's `EncryptionProviderWrapper`, `acquire` of
  `packages/doceditor/src/hooks/useFileEncryptionKeys.ts` and
  `selectMemberKeys` of `room-member-keys.ts`.
- The own entry of an upload is written by `wrapDekForSelfAndRoom` of
  `encrypted-upload-orchestrator.ts` for the `publicKey` and `publicKeyId`
  its caller passes, which `getUserEncryptionKeysImpl` takes from the list
  of the user store. The rewriter is `registerIssuedEntryRewriter` of
  `recovery-key-rewrite.ts`: its `ownKey` comes from the same getter
  (`RecoveryKeyTrust.tsx`); `rewriteOwned` runs under a Web Lock named
  `REWRITE_LOCK_PREFIX` plus the user id, reads the own entries
  (`getOwnFileEncryptionKeysBatch`), opens each with
  `unwrapDekForCurrentUser`, wraps it with `wrapDekForRecipients` and
  counts each stored item. `IdentityKeyPair` (`types.ts`) holds the public
  and the private half as bytes.
- `unwrapDekForCurrentUser` tries the keys pinned for the sender and then
  the listed ones, and throws `KeyReplacedError` when none opens the wrap
  and the entry names a key id outside `userKeys` (`namesKeyOutsideList`);
  otherwise it throws the last error of `unwrapDEK`. Nothing removes an
  entry. The readers of the missing file keys of a room are
  `readMissingFileKeys` (`room-encryption.ts`), `loadPendingAccess`,
  `prepareNewOwner` and `countMissingFilesOfRefusedOwnerChange`
  (`room-member-flows.ts`) and `refreshPrivateLinksReadiness`
  (`private-links.ts`), all through `getRoomMissingFileKeys` of
  `packages/shared/api/privacy`.
- The check of the secret is `OrganizationKeyCheck`
  (`packages/client/src/pages/PortalSettings/categories/security/organization-key/OrganizationKeyCheck.tsx`):
  it gives the words `RecoveryPhraseInputModal`
  (`packages/shared/dialogs/key-recovery/RecoveryPhraseInputModal.tsx`)
  submitted to `checkRecoverySecret`. The phrase is the state `phrase` of
  that modal; this stage empties it with the submission (decision 9).
- The tab is `OrganizationKey` (`organization-key/index.tsx`): the creation
  and the replacement are rendered for `userStore.user.isOwner`, the check
  and `OrganizationKeyAdmins` for the owner and for a caller whose
  `filesSettingsStore.recoveryKey.isRecoveryAdmin` is true, both only with
  `activeRecoveryKey`; `OrganizationKeyAdmins` gets `canEdit` from the
  owner flag, reads `getRecoveryKeyAdmins`, saves with
  `setRecoveryKeyAdmins(userIds)` and offers `PeopleSelector` with a filter
  of active DocSpace administrators. The panel is
  `OrganizationKeyCreatePanel`. Whether the tab, its route
  (`OrganizationKeyRoute.tsx`) and its tree node exist is
  `isOrganizationKeyTabAvailable` of
  `packages/client/src/helpers/privateRoomsSection.ts` through
  `useOrganizationKeyTab`: a self-hosted portal, the section available, and
  the owner or a DocSpace administrator with an active key.
- The session is `openRecoverySession(words, published)` of
  `packages/shared/services/encryption/recovery-session.ts`:
  `RecoverySession { keyId, isOpen, onClose, issue, close }`; `issue`
  opens one version 3 wrap and answers version 2 wraps for the recipients.
- A header is read today by `fetchHeaderBytes(url)` of
  `encrypted-filename-recovery.ts` (a ranged request for the first 4096
  bytes, `HEADER_FETCH_BYTES`), parsed by `parseDSE3Header`
  (`streaming-encryption.ts`), which answers `DSE3Header` with `fileNonce`
  and `encryptedName`, the latter null when the header holds no name, and
  throws for fewer bytes than the header with its name needs (33 fixed
  bytes, `DSE3_FIXED_HEADER_SIZE`, then the name). `decryptFileNameRaw
  (encrypted, dek, fileNonce)` decrypts the name under AES-256-GCM with the
  file nonce as additional data and throws `DecryptionError` for another
  key. `recoverDekForReimport` (`encrypted-upload.ts`) is the existing use
  of that order: it refuses a header without a name, opens the entry of a
  candidate file and accepts the key that decrypts the name. Content is
  decrypted by `decryptChunked` and `decryptChunkedFromBlob`, which take
  the whole data; no function checks one chunk.
- Mocks: `recoveryKeyHandlers` of
  `packages/shared/__mocks__/handlers/privacyroom/index.ts` with
  `__tests__/contract.test.ts`, and
  `packages/shared/__mocks__/handlers/files/encryptedFiles.ts`.
  `TFileKeysWritten` (`packages/shared/api/files/types.ts`) types
  `refusedUserIds` as optional.
- The released client (`origin/release/v4.1.0` at `322b37e9803`) re-wraps
  in the background through `backfillEncryptedFilesForRoomMembers`
  (`packages/shared/services/private-room/room-encryption.ts`), started by
  `packages/client/src/store/filesStore/encryption.helpers.ts` with
  `onKeyChange` answering "refuse": it reads the missing file keys, checks
  each listed member's current key with `verifyMemberKey`, and writes for
  those it verified, with the id of the member's current pair. A member
  whose former key the device pinned is left to the dialog of a changed
  key (the re-wrap of `room-member-flows.ts`). One write holds the entries
  of `files/{fileId}/access`, which are the caller's own
  (`FilesController.GetEncryptionInfoAsync`, `GetOwnFileKeysAsync` in
  `../server`), and the new ones, whose recipients never include the
  caller, so no recipient is named twice.
- The E2E specs of the recovery key are
  `private-room-recovery-key.spec.ts`,
  `private-room-organization-files.spec.ts`,
  `private-room-recovery-restore.spec.ts` and
  `portal-settings-organization-key.spec.ts` under
  `packages/client/__tests__`.

### Server as it is

`../server`, branch `feature/private-rooms-organization-key` at
`acee12ff3a` (2026-12-17), read through CodeGraph that day. The branch
holds stages 1 to 3a and no code of stage 3b. The server's change of this
name was being written in `../server/openspec/changes` that day, not yet
committed; it is read in task 2.1 with the commit of the shapes.

| Subject | In code |
|---|---|
| List of recovery administrators | `RecoveryAdmins.Limit` is 100 and `RecoveryAdmins.Normalize` refuses a longer list; `RecoveryKeyManager.SetAdminsAsync(userIds)` starts with `DemandOwner` and answers 404 without a stored key |
| Password | `RecoveryKeyManager.DemandOwnerWithPasswordAsync`, called by `CreateAsync` and `ReplaceAsync`: the owner (`DemandOwner`), the public key, the hash; the hash is checked for the account of the caller (`authContext.CurrentAccount.ID`) through `UserManager.GetUsersByPasswordHashAsync` and `BruteForceLoginManager.AttemptAsync` |
| Mark of the caller | `RecoveryKeyDto.IsRecoveryAdmin`, a member of the recovery key of the files settings (`FilesSettingsDto.RecoveryKey`), so it travels only with a key |
| Keys of a user | `RecoveryKeyManager.GetRecoveryUserKeysAsync` answers `EncryptionKeyDto` items, which hold `Date`; the controller maps them to `RecoveryUserKeyDto { Id, PublicKey }` |
| Missing file keys | `EncryptionKeyPairDtoHelper.GetMissingFileKeysAsync` asks `DocSpaceHelper.GetEncryptedFilesWithoutKeyAsync`, which asks `IFileDao.GetFileIdsWithKeyAsync(fileIds, userId)`; the same helper serves `FileStorageService.ChangeOwnerAsync` and `PrivateRoomAccountHelper.DemandPrivateRoomsCanPassToAsync` |
| Own entries | `FilesController.GetOwnEncryptionInfoBatch` reads them; a symbol search finds no action that removes one |
| Coverage | `RecoveryKeyCoverageDto { TotalFiles, UncoveredFiles, Rooms }`, the owner's route `PrivacyRoomController.GetRecoveryKeyCoverage`; no time of a check |
| Rooms, added member, assigned owner, entries of a room, header bytes, deletion | a symbol search finds no class, action or DTO for them; the recovery actions of `PrivacyRoomController` are those of stage 3a, all behind `RecoveryKeyManager.DemandRecoveryAsync` |

### Server as asked

Answered by the backend team and the owner of the plan on 2026-12-17; the
server's change is revised to state each point. These are the shapes this
change is written for; the exact names and statuses are read from the code
in task 2.1, and the mocks wait for that.

- The routes of the recovery key and of recovery, the owner's coverage
  summary among them, accept a browser session only: a call with an API
  key or an application token is refused. The routes of the pin record,
  the report of the files of a room without an entry for the recovery key
  and the removal of the own entry stay open to every kind of sign-in.
- The mark of the caller without a key is a field at the top level of the
  files settings answer (`isRecoveryAdmin`), given only to a listed active
  DocSpace administrator while the portal has no key. With a key it stays
  inside `recoveryKey`. The owner gets no mark without a key.
- `recoveryKey/users/{userId}/keys` gives `date` with each pair, as the
  user's own list of keys has it.
- The list of the rooms is paged by keyset (`afterRoomId`, `count`), in
  ascending order of the room id. Its answer carries, once at the top
  level, the number of private rooms and the time of the last finished
  check (`verifiedOn`), and per room `totalFiles` and `uncoveredFiles`;
  the files that have an entry for the recovery key are their difference.
  The entries of a room come in ascending order of the file id.
- Writing the time of a check takes the id of the key and answers 409 for
  a key that is not the current one. The time means that every private
  room that is not archived was checked.
- The deletion of entries takes at most 200 file ids per call, and its
  refusal of the password, or of further attempts while they are blocked,
  can be told from the refusal of a room.
- The assignment of an owner answers 400 for a person who is no member of
  the room, 422 while the room has an acting owner, 409 for a candidate
  who lacks keys of files that have an entry for the recovery key, and 403
  with the error type of a missing key for a member without a personal
  key. No route gives a recovery administrator the members of a room. The
  addition of a person who is a member already answers 409.
- Header bytes: 4096 per file, as base64, at most 50 files per call. A
  file whose header holds no encrypted name is counted apart and not
  checked, on both sides.
- The removal of the own entry is one call per file,
  `DELETE files/{fileId}/access/own`.
- The refusals of the addition of a member and of the assignment of an
  owner can be told apart: no personal key, a guest, an archived room, a
  member already, a candidate owner without the keys.
- The write of the list and the deletion of entries take `passwordHash` in
  the body, for the account of the caller. A refused password and blocked
  attempts are each a 403 with an `error.type` of the feature's own; the
  refusal of a room carries neither.
- The addition of a member writes an entry into the history of the room
  and sends an email to the acting owner of the room, unless that owner is
  the caller, whatever the owner's notification settings; the letter names
  the room by its link, not by its title.
- Reading the entries of a room records nothing in the audit trail;
  reading header bytes and deleting entries do.

### Server as it landed

Read by task 2.1 on 2026-12-18 from `../server` at `640ec3d804` (the
shapes, server task 2.1), on top of `558cbbf2bc` and `356f2ebb62` (server
tasks 1.1 and 1.2) and the merge of `release/v4.1.0` (`b59110883f`). The
source was read at that commit (`git show`), since the server checkout held
uncommitted work of the server team; the CodeGraph index of `../server` was
read as it stood, its sync being locked by the server session.

At this commit the new routes hold no logic: each answers 403 on an
installation that is not self-hosted (`RecoveryKeyManager.DemandStandalone`)
and an empty answer of its shape otherwise, and a query value out of range
is refused with 400 by the request validation first. The XML docs and the
Swagger responses state the behaviour; the server groups that bring it are
named per route below. The mocks of group 2 follow those docs and the
server's delta until the server's log entry of that group.

Routes, all under `api/2.0`, with the action of `PrivacyRoomController`
(the operationId) unless named otherwise:

| Route | Action | Request | Answer | Statuses documented | Logic in |
|---|---|---|---|---|---|
| `DELETE files/{fileId}/access/own` | `FilesController.DeleteOwnEncryptionInfo` | the route | 204, no body | 400 not an encrypted file of a private room; 403 no read right, archived room, not self-hosted; 404 | server group 4 |
| `GET privacyroom/recoveryKey/rooms` | `GetRecoveryKeyRooms` | `afterRoomId` (0..), `count` (1..100, default 100) | `RecoveryKeyRoomsDto`: `total`, `hasMore`, `verifiedOn` (absent until a check), `rooms[]` of `roomId`, `title`, `ownerId`, `ownerDisabled`, `ownerRemoved`, `archived`, `totalFiles`, `uncoveredFiles` | 400; 403 not a recovery administrator, no browser session, not self-hosted; 404 app off or no active key | server group 5 |
| `PUT privacyroom/recoveryKey/rooms/{roomId}/members` | `AddRecoveryRoomMember` | `{ userId, access }` (`FileShare`) | `RecoveryRoomMemberDto`: `roomId`, `userId`, `access` | 400 body, no active user, a group, a role the room does not offer, not private; 403 caller, no personal key, archived; 404; 409 owner or member already; 422 guest | server group 5 |
| `PUT privacyroom/recoveryKey/rooms/{roomId}/owner` | `SetRecoveryRoomOwner` | `{ userId }` | `RecoveryRoomOwnerDto`: `roomId`, `ownerId` | 400 body, no role in the room or no active account, not private; 403 caller, not a room admin or DocSpace admin with a personal key, archived; 404; 409 lacks a key of a file with a wrap; 422 the current owner is active | server group 5 |
| `GET privacyroom/recoveryKey/rooms/{roomId}/wraps` | `GetRecoveryKeyRoomWraps` | `afterFileId` (0..), `count` (1..200, default 200) | `RecoveryKeyRoomWrapsDto`: `wraps[]` of `fileId`, `privateKeyEnc`, `makerId`; `hasMore` | 400; 403 caller, archived; 404 | server group 6 |
| `POST privacyroom/recoveryKey/rooms/{roomId}/headers` | `GetRecoveryKeyFileHeaders` | `{ fileIds }`, at most 50 different ids | array of `RecoveryKeyFileHeaderDto`: `fileId`, `header` (base64) | 400 missing, over 50, not private; 403 caller, archived; 404; 500 storage did not answer | server group 6 |
| `DELETE privacyroom/recoveryKey/rooms/{roomId}/wraps` | `DeleteRecoveryKeyWraps` | body `{ fileIds, passwordHash }`, at most 200 (`RecoveryKeyManager.MaxWraps`) | `RecoveryKeyWrapsDeletedDto`: `fileIds` | 400 missing ids, over 200, empty `passwordHash`, not private; 403 caller, wrong password, blocked attempts, archived; 404 | server group 6 |
| `PUT privacyroom/recoveryKey/verified` | `SetRecoveryKeyVerified` | `{ id }`, an empty body allowed and refused with 400 | `RecoveryKeyVerifiedDto`: `id`, `verifiedOn` | 400 no `id`; 403 caller, no browser session; 404; 409 not the current key | server group 6 |

Fields added to existing shapes at the same commit, none of them set yet:
`passwordHash` in the body of `PUT privacyroom/recoveryKey/admins`
(`SetRecoveryKeyAdmins`, server group 3); `isRecoveryAdmin`, a nullable
boolean at the top level of `FilesSettingsDto`, present only while the
portal has no key and only for a listed administrator (server group 3);
`verifiedOn` in `RecoveryKeyCoverageDto`, the owner's coverage summary,
besides the list of the rooms (server group 6). Five audit actions were
added (`RoomUserAddedByOrganization` 5181, `RecoveryKeyRoomOwnerAssigned`
5182, `RecoveryKeyHeadersRead` 5183, `RecoveryKeyWrapsDeleted` 5184,
`RecoveryKeyVerified` 5185); nothing records them yet.

Not at this commit, against "Server as asked":

- `date` of each pair in `GET privacyroom/recoveryKey/users/{userId}/keys`:
  `RecoveryUserKeyDto` still holds `id` and `publicKey` only. Server task
  1.9 brings it; client task 2.6 waits for that task, not for 2.1.
- The `error.type` of a refused password and of blocked attempts: the
  documented status is 403, the types come with server group 3. Tasks 2.3
  and 2.5 name them from that code.
- The refusal of an API key or a token on the routes of a recovery
  administrator is documented on each route ("did not sign in with a
  browser session"); the check comes with server group 3.
- The change of `EncryptionKeyPairDtoHelper.GetMissingFileKeysAsync` to
  current pairs: server group 4.

Each requirement of the `server-contract` delta and the server symbol it
is traced to:

| Requirement | Server symbol |
|---|---|
| No administrative recovery endpoints | `GetRecoveryKeyFileHeaders` (first bytes only), `GetRecoveryKeyRoomWraps`; no route serves the content of a file |
| Private rooms of others are not listed to administrators | `GetRecoveryKeyRooms`, `RecoveryKeyRoomDto` (no member, file or entry) |
| The recovery key is created from its public half by the owner or a recovery administrator | `CreateRecoveryKey`, `RecoveryKeyManager.CreateAsync` |
| A recovery key that has no wraps is replaced by the owner or a recovery administrator | `ReplaceRecoveryKey`, `RecoveryKeyManager.ReplaceAsync` |
| The portal keeps a list of recovery administrators | `GetRecoveryKeyAdmins`, `SetRecoveryKeyAdmins`, `RecoveryKeyManager.SetAdminsAsync` |
| The files settings say whether the caller is a recovery administrator | `FilesSettingsDto.IsRecoveryAdmin`, `RecoveryKeyManager.IsRecoveryAdminAsync` |
| The recovery key and the list are changed with the caller's password | `RecoveryRequestDto.PasswordHash`, `DeleteRecoveryKeyWrapsRequest.PasswordHash` |
| Routes of a recovery administrator are refused to everybody else | `RecoveryKeyManager.DemandStandalone` and the 403 of each route above |
| An entry for a key pair the user no longer holds counts as a missing file key | `EncryptionKeyPairDtoHelper.GetMissingFileKeysAsync` |
| A user removes the own file-key entry | `FilesController.DeleteOwnEncryptionInfo` |
| The keys of a user tell which pair is the active one | `GetRecoveryUserKeys`, `RecoveryUserKeyDto` (`date` with server task 1.9) |
| A recovery administrator lists the private rooms of the portal | `GetRecoveryKeyRooms`, `RecoveryKeyRoomsDto` |
| A recovery administrator adds a member to a private room | `AddRecoveryRoomMember`, `RecoveryRoomMemberDto` |
| A recovery administrator assigns an owner to a private room whose owner is gone | `SetRecoveryRoomOwner`, `RecoveryRoomOwnerDto` |
| A recovery administrator reads the entries of the recovery key of a room | `GetRecoveryKeyRoomWraps`, `RecoveryKeyRoomWrapDto` |
| A recovery administrator reads the header bytes of files that have an entry | `GetRecoveryKeyFileHeaders`, `RecoveryKeyFileHeaderDto` |
| A recovery administrator deletes entries of the recovery key | `DeleteRecoveryKeyWraps`, `RecoveryKeyWrapsDeletedDto` |
| The time of a finished check is stored for the portal | `SetRecoveryKeyVerified`, `RecoveryKeyVerifiedDto`, `RecoveryKeyRoomsDto.VerifiedOn` |

The names, statuses and limits above agree with the delta; it needs no
revision. The `verifiedOn` of the coverage summary is an addition the
client does not read in this stage.

What the mocks of group 2 model, and what not (tasks 2.2 to 2.4):

- A request with an API key or an OAuth token is told from a browser
  session by its `Authorization` header: the client sends `Bearer <token>`
  there in an OAuth frame (`isOAuthFrame`, `axiosClient`), and the value of
  the `asc_auth_key` cookie otherwise. Since task 7.6 the mock refuses a
  `Bearer` value with 403 and an empty body on every route under
  `recoveryKey` but `pin`, before any other check, as `SessionOnlyAttribute`
  does.
- Portal settings open inside an OAuth frame: no route guard leaves them
  out there, and every request of such a frame carries a `Bearer` token. On
  the server branch the routes of the organization key refuse it (the
  documented 403 of each route, the check with server group 3), so in such
  a frame the tab would only meet refusals. Design decision 16 and task 4.1
  leave the tab, its route, its node and `restore-access` out of an OAuth
  frame; a frame of the SDK without OAuth sends the session and is served.
- The history of a room and the email to its acting owner are recorded by
  the mock (`getRoomHistory`, `getEmails`), the email naming the room by a
  link; the mock keeps no notification settings, so the letter goes
  whatever they are.
- The roles a private room offers an added user are those of an editing
  room (RoomManager, ContentCreator, Editing, Read), without RoomManager for
  a user of the user type (task 7.6); ReadWrite stands for the role of the
  owner. The mock does not model other room types.
- The general rooms list of the mocks has no model of membership, so
  "Recovery administrator and the rooms list" is checked on the list of
  the recovery administrator: it names rooms with owners, marks and counts
  and no file, member or entry.

Server group 5 as it landed, read on 2026-12-21 at `d33601cb93`
(server tasks 5.1 `f94846cde3`, 5.2 `68a111ee83`, 5.3 `7334b44752`,
5.4 `b56a3b5e8a`, the folder run 5.5 `d33601cb93`):

- `AddRecoveryRoomMember` runs `FileStorageService.AddRecoveryRoomMemberAsync`:
  after the checks of the key and the room it answers 400 for no active
  account or a group, 422 for a guest, 400 for a role the room does not
  offer the user's type, 409 for the owner or a member; the access write
  then waives only the caller's right and keeps its own checks, so a user
  without a personal key gets 403 with the type of a missing encryption
  key. It sends the socket event of the new member and no invitation.
- The addition is recorded as `MessageAction.RoomUserAddedByOrganization`
  (5181). The room history lists it (`HistoryService`) through
  `RoomUserAddedByOrganizationInterpreter`, a `RoomUserAccessBaseInterpreter`
  like the one of `RoomCreateUser`: the data are the added user and the
  role, the initiator is the recovery administrator. The client's history
  renders no entry for an action it does not know; task 5.5 shows it.
- The acting owner gets one email (`SendRoomUserAddedByOrganizationAsync`),
  none when disabled, removed or the caller.
- `SetRecoveryRoomOwner` runs `FileStorageService.AssignRecoveryRoomOwnerAsync`
  under a lock per room: after the checks of the key and the room it
  answers 422 while the owner's account is active, 400 for a user who is
  not an active member of the room, 403 for a user or a guest, 403 with
  the type of a missing encryption key for no personal key, 409 while a
  file of the room with a wrap has no key of that user. It changes the
  owner with `ChangeOwnerAsync` (history `RoomChangeOwner`), records
  `RecoveryKeyRoomOwnerAssigned` in the audit and answers `roomId` and
  `ownerId`. The mock of the owner refuses differently; task 7.6 aligns it.

Server group 6 as it landed so far, read on 2026-12-21 at `571a4e579c`
(server tasks 6.1 `9671a42ea6`, 6.2 `854ac14299`, 6.3 `80684e659d`,
6.4 `571a4e579c`):

- `GetRecoveryKeyRoomWraps` (`RecoveryKeyManager.GetRoomWrapsAsync`): wraps
  of the current key for the encrypted files of the room in all its
  folders, by ascending `fileId` after `afterFileId`, at most `count`
  (1-200), with `hasMore`; `makerId` is read from the wrap itself, an empty
  id when the wrap does not parse.
- `GetRecoveryKeyFileHeaders` (`GetRoomHeadersAsync`): at most 50 distinct
  ids, more is 400; for the files with a wrap of the current key the first
  4096 bytes in base64 (a short file whole), by ascending `fileId`; other
  ids are left out. The answer is given only after the audit
  (`RecoveryKeyHeadersRead`) is stored.
- `DeleteRecoveryKeyWraps` (`DeleteRoomWrapsAsync`): the checks of the key
  and the room, the limit of ids, then the caller's `passwordHash` with the
  same refusal types as the key; a refusal of the role or the room is 403
  without them. It deletes the wraps of the current key under the key lock
  and answers `fileIds` of the files that lost one; audit
  `RecoveryKeyWrapsDeleted`. Task 4.5 already reads these types.
- `SetRecoveryKeyVerified` (`SetVerifiedAsync`): no id is 400, an id that
  is not the active key is 409; it stores `verifiedOn` with the key,
  records `RecoveryKeyVerified` and answers `id` and `verifiedOn`.
  `verifiedOn` is now filled in the coverage summary and the rooms list;
  a replaced key has none.

The mocks brought to the code by task 7.6, against the server at
`5092441adc` (its hand-over section, "Refusals of each route, in their
order"): the order of the refusals of the addition of a member (the role
before the membership, the personal key last) and of the assignment of an
owner (403 without a type for a guest or a user of the user type, before
the personal key; RoomChangeOwner in the history); the list of recovery
administrators taking up to four ids once repeats and the owner are left
out, with the check of active DocSpace admins after the password; the own
entry refused with 400 outside a private room before the read access; the
header bytes and the deleted files ascending by id, no audit event for a
deletion of nothing; the empty id of a key refused; `verifiedOn` in the
coverage summary and cleared by a new key. The missing file keys keep a
shortcut: a member with no pair listed is counted by any entry.

Server commits `a522610f57` and `89f4eabb58` (the findings of the server's
hand-over check and of its re-check), read on 2026-12-21 by task 7.8:

- `DeleteOwnFileKeyAsync` refuses in the order 404 for a missing file, 403
  for a caller who cannot read it, 400 outside a private room, 403 for an
  archived room. The mock follows; its contract case "A file the caller
  cannot read" replaces the earlier order.
- `AssignRecoveryRoomOwnerAsync` reads the room with
  `DemandRecoveryRoomAsync(allowArchived: true)`: an archived room whose
  owner is gone gets an owner and stays archived. Both deltas, the mock and
  the tab follow ("Archived room whose owner is gone"); the other routes of
  a room still refuse an archived one with 403.
- `POST files/access/own` (`GetOwnFileKeysOfFilesAsync`) answers 403 in the
  item of a missing file, as the mock already did.
- Two socket events: `s:change-recovery-key-coverage`, without a payload,
  to the portal owner and each recovery administrator when wraps are stored
  or deleted; `s:change-room-file-keys`, with the room id, to the room when
  file keys of its files are stored or deleted. Task 7.9 listens to them:
  the list of rooms of the organization key tab is read again through the
  last room shown, and the members panel of a private room, for a member
  who may change its access, reads the missing file keys again, only while
  the page holds an active recovery key (`hasActiveRecoveryKey`), so a
  portal without one sends no new request. The client receives the room
  event only while it is subscribed to the room, inside it; the private
  section of the SDK subscribes to no room and keeps reading the markers
  when its members list loads.
- Not modelled by the mocks: `PUT files/access` failing every item with 500
  when the shared read of the files fails (the mock fails single items),
  409 of the `GET` routes of a user for a key set that cannot be read, and
  the header bytes leaving out a file whose stored content is gone. No
  client code tells these cases apart from the ones the mocks serve.

## Goals / Non-Goals

**Goals:**

- A file key issued by the organization opens only with a recovery key the
  user confirmed with its fingerprint shown.
- The key and its list are run by the people who hold the words, each
  acting with the password of the own account.
- A room can get a member and, when its owner is gone, an owner, with the
  room told about it.
- The holders of the words can find out which stored entries open their
  files, and remove the ones that do not, by a step of its own.
- A portal without a recovery key and without appointed recovery
  administrators, version 2 wraps of members, link secrets and the
  Document Server library as they are.
- Client code that names a server shape is written only against the
  server's code.

**Non-Goals:**

- Switching the key off, the coverage summary screen, the reminder, the
  replacement of a key that has entries, the rewriting of every issued
  entry.
- A check of the content of a file: the check reads header bytes only.
- A letter to the user, a second administrator's confirmation.
- Final wording, legal review and translations of the texts.
- Choosing the storage, the route names or the error shapes for the
  backend team.

## Decisions

1. **An issued file opens by a confirmed pin.** The revised table for a
   version 2 wrap whose sender is the organization (stage 3a, decisions 5
   and 6, revised). "Confirmed" is the origin the device remembers
   (`TofuRecordExtras.origin`) for the key whose id it remembers
   (`TofuRecordExtras.keyId`), compared with the sender id without regard
   to case.

   | Device's pin of the recovery key | Page | Outcome |
   |---|---|---|
   | cannot be read | any | unavailable: `KeyCheckUnavailableError`, as today |
   | confirmed, for the sender's id | any | the pinned keys are tried, the latest first; none opens: `OrganizationKeyNotTrustedError` |
   | none, or seen for the first time | the editor, the page of a link visitor, the SDK (no resolver) | the file does not open; nothing is shown, requested or written |
   | none, or seen for the first time | the client; the trust state is "changed", the change was refused on this page, or the sender's id is not the id of the key of the settings | the file does not open and the dialog for an issued file is not raised; the change dialog is the only way to accept |
   | none | the client; the running trust decision took a record of the user that names the key of the settings with the origin confirmed | pinned as confirmed by the table of stage 3a, decision 2; the file opens with no dialog |
   | none | the client; no such record | the dialog with the fingerprint. Trusted: the key is pinned, the origin is confirmed, the record is written with the decision "not set" and the notice mark set. Not trusted: nothing is pinned, the refusal stands for the page |
   | seen for the first time, equal to the key of the settings | the client; the trust state is "trusted" | the dialog with the fingerprint. Trusted: the origin becomes confirmed, the record is written, the decision and the notice mark the device remembers stay. Not trusted: the file does not open, the key stays trusted for new files, the refusal stands for the page |

   The table of stage 3a, decision 2, which decides trust for new files and
   for the pass, stands as it is: a key seen for the first time is trusted
   there, and a device without a pin still follows a record of either
   origin. What changes is only which pin opens an issued file. A record
   that names the pinned key with the origin confirmed raises the device's
   origin; one with the origin "seen for the first time" does not lower it
   (`remember`, the branch that takes a record). The draft of the contract
   named "an own record that opened" next to the confirmed pin; a device
   writes a record with the origin "seen for the first time" when it first
   sees the key (`decide`, `remember`), so the rule is written here as "a
   record whose origin is confirmed", which the owner of the plan accepted
   (proposal, "Decided by the owner of the plan").
2. **Where the mark lives and how existing pins are read.** No new field
   and no new format: `TofuRecordExtras.origin` has been written next to
   the pin since stage 3a (`remember`), and the record of version 2 carries
   the same origin for the user's other devices. `organizationKeysOf`
   reads it from the record it already reads. A pin without extras or
   without an origin, made by a build of stage 2, is read as seen for the
   first time. A pin a build of stage 3a made keeps the origin that build
   wrote. `DevicePin` and `decideRecoveryKeyTrust` are not changed.
3. **The resolver.** `trustIssuedRecoveryKey` waits for the running
   decision as today and then answers by the table of decision 1: true
   when the device's origin is confirmed for the sender's id; false, with
   no dialog, when the state is not "trusted" for a key with the sender's
   id or when `refusedKeyId` names it; otherwise the dialog. After
   "Trust" it stores the origin confirmed with `TofuStore.acceptKey` and
   `remember`: with the decision `"none"` when the device held no pin, and
   with the decision and the notice mark of the device when it confirmed
   the key it had pinned. One answer per page and key id stands
   (`issuedAnswers`). `organizationKeysOf` asks the resolver whenever the
   device has no confirmed pin for the sender, not only when it has no
   pin, and reads the record again after a true answer.
4. **The dialog for an issued file** keeps its component, title and
   buttons. Its text becomes `Common:RecoveryKeyIssuedFileConfirmText`,
   which no longer says that the device has not seen the key: the dialog
   is now also shown on a device that saw it.
5. **The recovery wraps for the user's active pair.** `RestoreAccessDialog`
   chooses the pair with `selectUserKey`, the one function the user's own
   client uses, shows its fingerprint only and gives it to
   `restoreUserAccess`. `selectUserKey` reads `date`; the keys route gives
   `date` per pair ("Server as asked"), and `TRecoveryUserKey` gains it
   when the shape is on the branch (task 2.6), which task 3.2 waits for.
   Alternative: wrap for every current pair. Rejected: the server keeps one
   entry per user and file.
6. **The tick before the words.** The first step of `RestoreAccessDialog`
   gets a checkbox `Common:RestoreAccessFingerprintCompared`, unticked on
   every opening; the button that leads to the words is disabled without
   it. The text of the step becomes `Common:RestoreAccessKeyText`. The
   hand-out of decision 13 renders the same step.
7. **The own entry follows the unlocked key.** The public key of the own
   entry is the public half of the unlocked `IdentityKeyPair`, encoded as
   the list encodes it; the id is that of the pair of the user's list with
   that public key, and without such a pair no own entry is written. This
   holds in `wrapDekForSelfAndRoom` (an upload then ends as one whose own
   entry could not be written, as today) and in the rewriter, whose
   `ownKey` takes the identity. `rewriteOwned` leaves out, inside its Web
   Lock, an entry it reads as already the user's own (the sender id of the
   wrap is the user's id), so a second tab neither writes nor counts it.
8. **An own entry that does not open is removed.** The decision is made
   inside `unwrapDekForCurrentUser`, at two named points, and never by a
   caller from the class of an error: one `AuthenticationError` stands for
   several outcomes of the member path, and one
   `OrganizationKeyNotTrustedError` for several of the organization's. The
   function gets one new optional input, `reportKeyId`, the id of the
   unlocked key pair, which `IdentityKeyPair` does not hold. With it, and
   when the caller's entry names that id (`publicKeyId`, compared without
   regard to case), the function reports the id of the file
   (`noteUnopenableOwnEntry(fileId)`, in `recovery-key-sender.ts` next to
   `noteIssuedFile`, dropped while nothing listens):
   - after the loop over the member's candidates, when at least one key
     was tried (`candidates.length > 0`) and every `unwrapDEK` failed;
   - in the organization's branch, when the device's pin is confirmed, at
     least one pinned key was tried (`organizationKeys.length > 0`) and
     every one failed.

   Nothing is reported for any other outcome: pins that cannot be read
   (`KeyCheckUnavailableError`), a wrap that opened and whose key the pin
   check or the user then refused, no candidate at all, an entry that
   names another pair, an issued entry on a device without a confirmed
   pin, and a call without `reportKeyId`. The id comes from the module of
   the removal, `packages/shared/services/private-room/own-entry-removal.ts`:
   the client's `RecoveryKeyTrust` component registers it, only with an
   active recovery key, with a getter of the id of the pair of the user's
   list whose public key is the unlocked one (decision 7), and
   `reportKeyIdOf(userId)` answers nothing while it is not registered.
   The readers that pass it are `recoverOneUncached`
   (`encrypted-filename-recovery.ts`), `decryptDownloadedFile`
   (`encrypted-download.ts`), `decryptEncryptedItemToFile`
   (`encrypted-copy.ts`) and `decryptFile` of the media viewer. The
   editor's `acquire`, `readVisitorFileDek` and `readVisitorFileName` of
   the page of a link visitor, the re-wrap and link flows of
   `room-encryption.ts`, `recoverDekForReimport`, the pass and the
   rewriter pass none; the SDK reaches the shared readers with nothing
   registered, so it reports nothing. The module collects ids for two
   seconds and sends one removal per file, one after another
   (`DELETE files/{fileId}/access/own`, "Server as asked"); a refused
   removal is not sent again on the page. The readers of the missing file
   keys are not changed: the file is listed there by the server from then
   on.
9. **Words of the check of the secret.** `RecoveryPhraseInputModal`
   empties its phrase whenever it is hidden, not only when it next
   becomes visible, so the words leave with the check, which hides it on
   submission; a dialog that stays open after a refused submission keeps
   them for another try. `OrganizationKeyCheck` keeps the result text
   only.
   Covered with it, as tests only: the page of a link visitor writes no
   entry through the rewriter and removes none; the modules
   `secret-storage`, `device-unlock-store` and the passkey module import
   nothing of `recovery-session.ts`; `refusedUserIds` is required in
   `TFileKeysWritten`, and the mock of the batch write fills it for every
   item.
10. **Who sees the tab.** `isOrganizationKeyTabAvailable` takes one more
    input, the mark of the caller: a self-hosted portal, the section
    available, and the owner, a caller the files settings name a recovery
    administrator, or a DocSpace administrator while the settings carry an
    active key. The mark is read from the files settings: inside the
    recovery key when there is one, and at the top level of the answer
    when there is none ("Server as asked"), where the owner gets none and
    is known by `userStore.user.isOwner`. The store declares the mark next
    to `recoveryKey` (`TFilesSettings`, `FilesSettingsStore`), and
    `FilesSettingsStore.refreshRecoveryKey`, which the handlers of the
    key event and of `s:change-recovery-key-admins` call, sets both from
    one read of the settings. `useOrganizationKeyTab` waits for the files settings of a
    DocSpace administrator as it does today, so a portal without a key
    and without appointed administrators sends what it sends today.
11. **Who manages the key and the list.** In `OrganizationKey` the
    creation, the replacement, the check of the secret and the list are
    rendered for the owner and for a caller the settings name a recovery
    administrator; the list also without a key. `OrganizationKeyCreatePanel`
    is not changed: it already hashes the password of the signed-in
    account, and the server checks it for the caller ("Server as it is").
    `OrganizationKeyAdmins` loses `canEdit`: whoever sees it may change
    it. Every change opens a dialog for the password
    (`Common:OrganizationKeyAdminsPasswordTitle`), hashed with
    `createPasswordHash` and the hash settings of the portal as the panel
    hashes it, sent with the list by `setRecoveryKeyAdmins(userIds,
    passwordHash)` and dropped with the answer; a refused password leaves
    the dialog open with `Common:OrganizationKeyPasswordRefused`. The
    owner's row carries `Common:OrganizationKeyAdminsOwnerFixed` and no
    control. The limit is one constant, four: the action to add is
    disabled at four with `Common:OrganizationKeyAdminsLimitReached`, the
    selector's submission is refused when the selection would pass it, and
    a longer stored list is rendered whole with removal only. A caller who
    removes the own row loses the mark with the next read of the settings
    (`s:change-recovery-key-admins`), and the tab follows as it does
    today. No text of stage 3a tells an administrator to ask the owner; a
    DocSpace administrator outside the list sees the description and the
    fingerprint and no action, as before.
12. **The section of the rooms.** A component `OrganizationKeyRooms` under
    `organization-key/`, rendered and requested only for the owner or a
    recovery administrator with an active key. It reads the server's list
    by keyset (`afterRoomId`, `count`) and renders rows: the title, the
    owner's name, the two marks and one text of counts, in which the files
    prepared for recovery are `totalFiles` less `uncoveredFiles` of the
    row. "Add a member" is on every row that is not
    archived; "Assign an owner" only where the server marks the owner
    disabled or removed. Nothing of a room is opened: a recovery
    administrator is no member, and the section links to no room.
13. **The added member and the hand-out.** "Add a member" is one dialog:
    the people selector with active users who are no guests, the role from
    the list the invitation of a private room uses (`getAccessOptions`
    of `packages/shared/utils/getAccessOptions.tsx`, which holds no role
    of an owner), the
    confirmation `Common:OrganizationKeyRoomAddMemberText`, the request,
    and then the steps of a recovery: the fingerprint of the member's
    active pair (decision 5) with the tick (decision 6), the words, the
    progress with the block and "Stop". The dialog closes the session
    itself, with `close()`, when the run ends, on "Stop" and when it
    unmounts: the session wires only `pagehide`. The run is `restoreUserAccess`
    with one new optional argument, the room: with it the function reads
    no list of rooms and works on that room only, since after the addition
    every file of the room with an entry for the recovery key needs access
    for the member (the routes of stage 3a). The count of files left is
    the files of the room without an entry for the recovery key. A person
    who is a member already gets the hand-out without a second addition:
    the server refuses the addition with an answer of its own, which the
    dialog takes as the start of the hand-out. Every other refusal is
    shown by its own text. "Assign an owner" is the
    people selector with active users who are no guests, the confirmation
    and one request. No route gives a recovery administrator the members
    of a room, so the server's answer decides: 400 for a person who is no
    member, 409 for a member who lacks keys of files that have an entry
    for the recovery key, 403 with the error type of a missing key for a
    member without a personal key, 422 while the room has an acting owner.
    For the first two the dialog says to add the person as a member and
    hand over the keys first and carries the action that does it. The
    intended order is: add the member (a person who is a member already
    answers 409 and goes straight to the hand-out), hand over the keys,
    assign the owner.
14. **The check of one entry lives in the session.** `RecoverySession`
    gains `check({ fileId, wrapped, header })`, which answers `"good"`,
    `"bad"` or `"unchecked"` and nothing else: it parses the header bytes
    with `parseDSE3Header`, answers `"unchecked"` for bytes that do not
    parse or hold no name, opens the wrap as `issue` does, answers `"bad"`
    when it does not open, decrypts the name with `decryptFileNameRaw`,
    wipes the file key and the name, and answers `"bad"` for a
    `DecryptionError` and `"good"` otherwise. The holder of the session
    gets no key and no name. The draft of the contract asked for a file
    without a name to be checked by its first chunk; the route of the
    header bytes gives no content, and the code has no function that
    checks one chunk ("Client as it is"), so such a file is counted apart as
    not checked and is never offered for deletion, which the backend team
    agreed for both sides ("Server as asked"). The one writer of this
    repository, `encryptFile` of `file-keys.ts`, always writes a name, so
    only a file written by code outside it lands in that count. The same
    count takes a file whose encrypted name is longer than 4063 bytes: the
    4096 header bytes less the 33 fixed ones do not hold it, and
    `parseDSE3Header` refuses the bytes.
15. **The run of the check** is
    `packages/shared/services/private-room/recovery-key-verify.ts`, with
    the loop of the recovery: the list of the rooms by keyset in ascending
    order of the room id, a room the list marks archived skipped with no
    request, per room the entries in pages in ascending order of the file
    id, per page the header bytes in batches of 50 files, the server's
    limit, decoded from base64, and `session.check` per entry. It keeps
    counts and, for each bad entry, the room, the file id and the author's
    id; the progress is counted against the number of rooms the list
    carries. A refused request for a room that is not archived marks the
    run incomplete and goes on with the next room; a closed session or
    "Stop" ends it. A complete run is one that read every private room
    that is not archived to its end, so an archived room does not keep the
    time from being recorded. Only a complete run asks the server to
    record the time, with the id of the key it checked; a 409 for a key
    that is no longer current records nothing and asks for a new read of
    the files settings (`onRecoveryKeySettingsStale`). The tab shows the
    one `verifiedOn` the list carries.

    The position of a running check (the id of the recovery key, the id of
    the room, the last file id, the counts, the bad entries) is written to
    `localStorage` under one name per user after every page and removed
    when the run ends. A run that finds a position of the same key id goes
    on from the first listed room whose id is not below the saved one,
    after the saved file id when that room is the saved one; a position of
    another key id is removed. It holds ids and numbers, so the rule that
    nothing derived from the secret reaches the storage stands.
    Alternative: keep the position on the server. Rejected for this stage:
    the contract gives no such route, and the position is no secret.

    The deletion is a second function of the module, called only by the
    confirmation dialog: per room, the ids of its bad entries in batches
    of at most 200, the server's limit, each call with the hash of the
    caller's password. That dialog has a password field; the hash is built
    with `createPasswordHash` and the hash settings of the portal, as the
    panel of the key builds it, lives for the calls of one deletion and is
    dropped with the last answer. The server answers a refused password
    and blocked attempts as 403, each with an `error.type` of its own,
    and a refused room with neither; the client reads `error.type` and
    never the text of a message. A refused password stops the whole
    deletion with `Common:OrganizationKeyPasswordRefused`, blocked
    attempts with `Common:OrganizationKeyPasswordBlocked`; a refused room
    leaves its entries, and the deletion goes on with the next room. The
    dialog of the list reads the same two types.
    Nothing is deleted without a password. The dialog is a client
    component under `organization-key/`, which resolves the names of the
    authors as `OrganizationKeyAdmins` resolves names, and which closes
    the session itself, with `close()`, when the run ends, on "Stop" and
    when it unmounts.
16. **Nothing changes without a recovery key, and how it is checked.**
    Every new request, dialog and text hangs on the active key of the
    files settings, except the tab for the owner and for a caller the
    settings name a recovery administrator. Unit cases record the
    requests of the Security category for an administrator outside the
    list and of an opened file whose own entry does not open, without a
    key; the existing E2E suites run once in the closing group with the
    settings mock unchanged. The specs of the recovery key of stage 3a are
    edited where a rule is reversed, each named by its task. In an OAuth frame
    nothing of this stage is offered: `isOAuthFrame()` of
    `packages/shared/utils/oauthToken.ts` is true for the same client
    bundle inside an iframe opened with `auth=oauth` or with
    `ClientConfig.isOAuthFrame`, and the request interceptor of
    `packages/shared/utils/axiosClient.ts` then switches `withCredentials`
    off and sends an application token, a kind of sign-in the server
    refuses on these routes ("Server as asked"). So
    `isOrganizationKeyTabAvailable` takes one more input and answers false
    in such a frame, which removes the tab, its route and its tree node
    with every dialog reached from it, and the option `restore-access` of
    `UsersStore.getUserContextOptions` is left out there. Elsewhere the
    requests of this change go through `request` of
    `packages/shared/api/client.ts` with `withCredentials`, so the browser
    sends the session cookie itself; no code of this change reads a cookie
    or sets an authorization header, and the server decides by the kind
    of sign-in.
17. **The server-contract delta states the behaviour asked**, as in stage
    3a (its decision 17). Task 2.1 revises the delta to what landed before
    any mock or type is written.

## Draft texts

English drafts for `public/locales/en/Common.json`. Legal review and
translations stay a condition of release. No text names a brand or a
product except through variables. Each key is added by the task that first
renders it, with its translator comment, since the locale tests refuse a
key no code calls.

Texts whose meaning changes get a key of another name, and the former key
is removed with its last call; none of the four was translated:

| New key | In the place of | Draft |
|---|---|---|
| `OrganizationKeyAdminsRightsText` | `OrganizationKeyAdminsText` | Recovery administrators hold the 24 words. Each of them can create and replace the organization key, change this list, return access to a user, add a member to any encrypted room and check the files prepared for recovery. These actions need their own password or the 24 words and are written to the audit trail. The list does not replace the words: keep them with people you trust. |
| `OrganizationKeyAdminsOwnerFixed` | `OrganizationKeyAdminsOwner` | Portal owner. Always a recovery administrator and cannot be removed. |
| `RestoreAccessKeyText` | `RestoreAccessKeysText` | The files will be encrypted for this key of the user. Ask the user for the fingerprint shown in their profile, outside this site, and compare it with this one. |
| `RecoveryKeyIssuedFileConfirmText` | `RecoveryKeyIssuedFileText` | Your organization returned access to files for you with its recovery key. You have not confirmed that key on this device yet. Compare the fingerprint with the one your administrator gave you outside this site. |

New texts:

| Key | Draft |
|---|---|
| `RestoreAccessFingerprintCompared` | I compared the fingerprint with the user |
| `OrganizationKeyAdminsBeforeKey` | No organization key exists yet. Anyone in this list can create it. |
| `OrganizationKeyAdminsLimitReached` | The list holds up to {{count}} people besides the owner. Remove somebody to add another person. |
| `OrganizationKeyAdminsPasswordTitle` | Confirm the change with your password |
| `OrganizationKeyPasswordBlocked` | Too many attempts with a wrong password. Nothing was changed. Try again later. |
| `OrganizationKeyAdminsPasswordText` | Enter the password of your account to change the list of recovery administrators. |
| `OrganizationKeyPasswordRefused` | The password was not accepted, and nothing was changed. If you sign in through your organization, set a password in your profile first. |
| `Private` (existing) | Encrypted rooms |
| `OrganizationKeyRoomsText` | Every encrypted room of this portal. You can add a member to a room and hand them the keys of its files prepared for recovery. The acting owner of the room gets an email about it, unless that is you, and the room history gets an entry. |
| `OrganizationKeyRoomsEmpty` | This portal has no encrypted rooms. |
| `OrganizationKeyRoomOwnerGone` | Owner disabled or removed |
| `OrganizationKeyRoomArchived` | Archived |
| `OrganizationKeyRoomFiles` | Files prepared for recovery: {{covered}} of {{total}} |
| `OrganizationKeyRoomAddMember` | Add a member |
| `OrganizationKeyRoomAddMemberText` | {{userName}} will become a member of {{roomName}} and can then be given the keys of its files prepared for recovery. The acting owner of the room gets an email about it, unless that is you, and the room history gets an entry. |
| `OrganizationKeyRoomAddMemberRefused` | This person cannot be added. Only an active user who has set up an encryption key can become a member of an encrypted room. |
| `OrganizationKeyRoomArchivedRefused` | An archived room has to be restored by its members first. |
| `OrganizationKeyRoomHandOutText` | Enter the 24 words of the organization key to give {{userName}} the keys of the files of this room. They stay on this page until the hand-over ends or you stop it. |
| `OrganizationKeyRoomHandOutDone` | Files whose keys were handed over: {{count}} |
| `OrganizationKeyRoomHandOutLeft` | Files not prepared for recovery, whose keys could not be handed over: {{count}} |
| `OrganizationKeyRoomAssignOwner` | Assign an owner |
| `OrganizationKeyRoomAssignOwnerText` | {{userName}} will become the owner of {{roomName}}. The room history gets an entry. |
| `OrganizationKeyRoomAssignOwnerNotMember` | This person is not a member of the room. Add them as a member and hand over the keys first. |
| `OrganizationKeyRoomAssignOwnerNoKey` | This person has not set up an encryption key and cannot own an encrypted room. |
| `OrganizationKeyRoomAssignOwnerNeedsKeys` | This person does not hold the keys of all files of the room yet. Add them as a member and hand over the keys first. |
| `OrganizationKeyCheckWraps` | Check the files prepared for recovery |
| `OrganizationKeyCheckWrapsText` | Enter the 24 words to check, room by room, that every file prepared for recovery can be opened with the organization key. Nothing is deleted without your confirmation and your password. Reading the headers of the files is written to the audit trail. |
| `OrganizationKeyCheckWrapsProgress` | Rooms checked: {{done}} of {{total}} |
| `OrganizationKeyCheckWrapsStop` | Stop check |
| `OrganizationKeyCheckWrapsGood` | Files that can be recovered: {{count}} |
| `OrganizationKeyCheckWrapsBad` | Files whose stored key does not open them: {{count}} |
| `OrganizationKeyCheckWrapsUnchecked` | Files that could not be checked: {{count}} |
| `OrganizationKeyCheckWrapsAuthor` | Written by {{userName}}: {{count}} |
| `OrganizationKeyCheckWrapsDelete` | Delete the keys that do not open |
| `OrganizationKeyCheckWrapsDeleteText` | The stored keys of {{count}} files will be deleted. These files stop being prepared for recovery until a member of their room opens the room and they are prepared again. This cannot be undone. |
| `OrganizationKeyCheckWrapsDeletePassword` | Enter the password of your account to delete them. |
| `OrganizationKeyCheckWrapsDeleted` | Stored keys deleted: {{count}} |
| `OrganizationKeyCheckWrapsInterrupted` | The last check was interrupted. Enter the 24 words to go on from where it stopped. |
| `OrganizationKeyCheckWrapsVerified` | Last full check: {{date}} |
| `RoomUserAddedByOrganization` | Users added by a recovery administrator. |
| `RoomUserAddedByOrganizationCount` | Users added by a recovery administrator ({{count}}). |

`OrganizationKeyPasswordRefused` is one text for the list and for the
deletion. The text of the creation, `OrganizationKeyPasswordWrong`, is not
reused there, since it says that the words are kept.

Reused as they are: `OrganizationKeyPasswordTitle`,
`OrganizationKeyPasswordText` and `OrganizationKeyPasswordWrong` for a
recovery administrator at the creation and the replacement (they say "your
account" and name no owner); `RestoreAccessKeyInMemory`,
`RestoreAccessWrongWords` and `RestoreAccessProgress` in the hand-out and
the check; `RecoveryKeyFingerprint`, `RecoveryKeyIssuedFileTitle`,
`RecoveryKeyIssuedFileAccept` and `KeyChangedRefuse` in the dialog for an
issued file. A counted text puts the number after a colon, in one key. No
second wording of the kind `WithRecoveryKey` is added: every new text is
shown only with a recovery key or on the tab.

## Screens in the portal's style

Task 9.1. Every screen and dialog of the recovery key, the portal pattern it
follows and what changes; tasks 9.2 to 9.4 implement it. Nothing here
changes behaviour: the same requests, the same refusals, the same moments a
dialog opens, and a portal without a recovery key still shows nothing new.
Paths are under `packages/client/src/` unless they start with `packages/`.

### Rules for every screen

- **Sections of a settings page** follow
  `pages/PortalSettings/categories/security/access-portal/index.js` and
  `categories/developer-tools/ApiKeys/index.tsx`: heading `Text` 16px/700,
  description in the `category-item-description` style (13px,
  `--settings-common-description-color`, at most 700px wide, at most two
  lines), the action under the description, sections divided by
  `StyledSettingsSeparator`. A rule that needs more than two lines goes into
  a `HelpButton` tooltip beside the heading, as `renderTooltip` in
  `categories/data-management/index.js` does.
- **Buttons.** On the tab: `ButtonSize.small`, one primary per state of the
  tab at most; on mobile `normal` and `scale`, as ApiKeys does. Actions on a
  row go into the row menu (`ContextMenuButton` "⋯" or the `DataTable` row
  context menu); no `extraSmall` button stays on the tab and no button sits
  inside a dialog body.
- **Dialogs** follow `DeleteApiKeyDialog` and `KeyRotationDialog`:
  `ModalDialog` with `displayTypeDetailed={KEY_DIALOG_DISPLAY_TYPE}` (modal on
  desktop, aside on mobile) for every dialog of the key; a header of plain
  text of at most 30 characters, so that it is shown whole; a body in one
  column with a gap of 16px; a footer of two `normal` `scale` buttons, the
  primary first. A refusal is error text (`info-error-text` style, or the
  `errorMessage` of its `FieldContainer`), never plain body text. A password
  is typed into `PasswordInput`, as `PasswordEntryDialog` does.
- **Fingerprint.** In Roboto Mono 12px (`.monoValue` of
  `keys-management/KeysManagement.module.scss`), the label above in the
  description colour; the restore-access dialog gets the same.
- **People** are shown as a 32px `Avatar` with the name 14px/600 and a
  secondary line 12px, as `ByokKeyCard` and the ApiKeys author cell show
  them; while a name loads, a `RectangleSkeleton` stands in its place, never
  an empty string or an id.
- **Status** words (archived, owner disabled or removed, check interrupted)
  are `Badge`s, as `Webhooks/sub-components/StatusBadge.js` does.

### Organization key tab (task 9.2)

1. **Key.** No heading, as the first block of a settings page has none:
   the description `OrganizationKeyDescription`, the fingerprint, then
   "Check the secret" and "Replace organization key" side by side (small,
   secondary), with the rule of replacement in a `HelpButton` tooltip beside
   them; the button and its refusal stay as they are. Without a key: the
   description and one primary "Create organization key".
2. **Recovery administrators.** Heading with a tooltip carrying the rights
   (`OrganizationKeyAdminsRightsText`, 381 characters, moves there). The
   list is rows of person cells: the portal owner first, with
   `OrganizationKeyAdminsOwnerFixed` as the secondary line and no menu, each
   other administrator with a "⋯" menu holding "Remove". "Add" (small)
   under the list; the limit note stays under it.
3. **Encrypted rooms.** Rows of their own with a top and bottom border, as
   `CertificatesTable` and `ByokKeyCard` draw theirs, not `DataTable`: the
   section sits in the middle of a page, pages with "Show more", and a
   keyboard reaches every row menu, which `Rows` does not give. Columns:
   room (title with the badges "Archived" and "Owner disabled or removed",
   and for an archived room `OrganizationKeyRoomArchivedRefused` under the
   title), owner (person cell), files prepared ("12 of 12"), menu. Below
   600px the owner and the count move under the title. The row menu holds
   "Add a member" and "Assign an owner"; a room that allows neither shows
   the menu button disabled. The server gives no time of check per room, so
   there is no such column. "Show more" stays a small button under the rows.
4. **Check of the prepared files.** Under the rows of the same section, on
   one line: the button "Check prepared files" (small), "Last full check:
   date" and, when the last check stopped, its note in the warning colour.

The people picker of "Add a member" leaves out the owner of the room. The
picker of "Assign an owner" cannot leave out the people who are no members:
a recovery administrator has no access to the room and so cannot read its
members; the refusal of the server and its "Add a member" action stay the
path for them.

The scss of the tab keeps only what the patterns above do not give: the
fingerprint, the person card. `.adminList` stops serving the rooms.

### Dialogs (task 9.3)

| Dialog | Change |
|---|---|
| Password of the caller (`OrganizationKeyCommon.tsx`) | `PasswordInput` (`simpleView`); a body of its own instead of the tab's `.container`; footer `scale` |
| Create or replace key (`OrganizationKeyCreatePanel.tsx`) | The title of the step in the header, no bold sub-title in the body; "Create organization key · Step N of 3" (`KeySetupStep`) as the first line of the body; the words in the grid of `RecoveryPhraseContent` (`phraseBox`, four columns); the fields of the confirmation labelled "Word 3" (`OrganizationKeyConfirmWord`); `PasswordInput`; Cancel on every step; footer primary first, `scale` |
| Check of the prepared files (`OrganizationKeyWrapsCheck.tsx`) | The counts as a summary with a line between rows, the count of keys that do not open in the warning colour when it is not zero; an author whose name cannot be read is "Unknown", never the id; footer `scale` |
| Add a member (`OrganizationKeyAddMember.tsx`) | The role `ComboBox` inside a `FieldContainer` labelled `Common:Role`; refusal in the error colour |
| Assign an owner (`OrganizationKeyAssignOwner.tsx`) | The "Add a member" button leaves the body: after a refusal it takes the place of the primary button of the footer; refusal in the error colour |
| Restore access (`dialogs/RestoreAccessDialog`) | Fingerprint in mono (`.monoValue`); the counts handed over and left on lines of their own |
| Key changed, coverage, file trust (`packages/shared/dialogs/key-change-dialog/RecoveryKeyChangeDialog.tsx`, `recovery-key-coverage`, `organization-file-trust`) | Primary first in the footer; the first and last time a key was seen on lines of their own instead of joined by " \| " |

Every dialog of the key opens with `KEY_DIALOG_DISPLAY_TYPE`: a modal on
desktop and tablet, an aside on a phone.

Left as they are, since they also serve the personal key and their
screenshots lie outside the recovery key: `KeyChangeDialog` (its refusal
stays first), `RecoveryPhraseContent` (Download as a button, Print and Copy
as links) and the fingerprint helper of the shared dialogs
(`formatFingerprint`, already in mono). The accept buttons keep their own
words: "Trust new key" for a changed key and "Trust key" for a key that
issued a file name two different decisions.

### Blocks outside the tab (task 9.4)

- `pages/Home/Section/Body/PrivateRoomRecoveryKeyBlock.tsx` keeps the scale
  of `PrivateRoomLockedBlock`, its sibling with an icon and a button (title
  13px/600, text 12px). `PrivateRoomReplacedKeyNotice.tsx` is not changed:
  it serves a portal without a recovery key too, whose screens stay as
  they are.
- `pages/Home/Section/Header/sub-components/PrivateSectionNote.tsx`: the
  header cuts the longer note of a portal with a recovery key; the whole
  note is its tooltip on such a portal.
- `pages/Profile/.../keys-management/RecoveryKeyBlock.tsx`: "Review key"
  stays a link, as every action of that page is; its fingerprint takes its
  test id through `dataTestId`.
- Room history (`pages/Home/InfoPanel/Body/views/History` and the SDK copy):
  the time of an entry is never cut; a long action text wraps instead.
- `components/RecoveryKeyTrust.tsx`: the toasts keep their texts.

### Texts shortened

The keys of this stage are in English only so far, so a shorter English
value needs no translation redone. "Draft texts" above keeps the first
wording; the values below replace it.

| Key | Before | Now |
|---|---|---|
| `OrganizationKeyAdminsPasswordTitle` | Confirm the change with your password (37) | Confirm with password |
| `OrganizationKeyCheckWraps` | Check the files prepared for recovery (37) | Check prepared files |
| `RecoveryKeyCoverageTitle` | Allow recovery of your existing files? (38) | Allow recovery of your files? |
| `OrganizationKeyRoomsText` | 235 characters | Encrypted rooms of this portal and how many of their files can be recovered. You can add a member to a room and hand them the keys of those files. |
| `OrganizationKeyCheckWrapsText` | 249 characters | Enter the 24 words to check, room by room, that the prepared files open with the organization key. Nothing is deleted without your password; reading the file headers is written to the audit trail. |
| `OrganizationKeyRoomAddMemberText` | 162 characters | {{userName}} joins the room {{roomTitle}}. The acting owner of the room gets an email unless that is you, and the room history gets an entry. |

New: `OrganizationKeyConfirmWord` ("Word {{position}}"), the label of a field
of the confirmation. `PrivateRoomsSectionNoteWithRecoveryKey` keeps its
text and gets a tooltip instead (see the blocks above).

## Risks / Trade-offs

- [A user who saw the key long ago is asked at the first issued file] →
  Decided by the owner of the plan; one dialog per device, and none on a
  device that takes a record of a confirmed key.
- [An issued file does not open in the editor or the SDK before the key is
  confirmed in the client] → Neither may raise a dialog; the client is
  where the question is answered, and the record carries the answer to
  them.
- [The own entry is removed although another device of the user could have
  opened it] → The removal needs a tried key of the sender and no refusal
  of trust; the file is then listed as missing a key and can be written
  again by a room manager or returned by a recovery.
- [Each recovery administrator acts alone at the key and at the list] →
  Decided by the owner of the plan: every such action takes the caller's
  own password and is recorded in the audit trail, and the owner is never
  removed from the list.
- [The check decrypts the name in a header to tell a good entry] → The
  name stays inside `check` and is wiped there; the page gets one of three
  words per entry and shows counts and authors only.
- [A file without a name in its header is not checked] → Counted apart,
  never deleted; agreed with the backend team for both sides.
- [The position of a check in `localStorage` survives the run when the
  browser is closed] → Ids and counts only; bound to the key id and the
  user, removed at the next run.
- [Entries written while the check runs are not checked] → The recorded
  time is the time of the end of the run.
- [An archived room is not checked] → The time of a check speaks of the
  rooms that are not archived; a room restored from the archive is read by
  the next check.
- [The server lands other names or shapes than the draft] → The delta
  avoids the names; group 2 starts by reading the branch through CodeGraph
  and revises the delta, design.md and tasks.md first.

## Migration Plan

Nothing is migrated. No stored file, key or member wrap changes, and the
pin record keeps version 2. A pin without an origin is read as seen for the
first time, so its user confirms the key once at the first issued file. A
list of recovery administrators longer than four stays readable and is
saved only shortened. Rolling back the client leaves the added members,
the assigned owners and the deleted entries as they are on the server, and
a list filled before a key exists stays stored; a page of stage 3a behaves
as stage 3a specified.

The library built for the Document Server keeps its bytes (task 7.3,
2026-12-21): `pnpm run build:crypto` at `5db0532556a`, the commit before
this change, and at `cd2330aaed4` gives files of 226 325 bytes that are
equal byte for byte once the commit stamp is the same. The base was built
in a worktree with its own install from its lockfile. `LIBRARY_VERSION`
stays `2.2.1`. The file of the head is SHA-256
`8161a855d0a6981ad5b4d8bbd367f4534714037f64e7f7bbfa3a55bdca1067d7` with
the stamp `cd2330aaed4a`, the file of the base
`c6906dc733a007aa7be466aa8767ae23a0232ea4e10f5c1319704cf91e1a766f` with
the stamp `5db0532556a8`; both with the stamp written as `STAMP` hash to
`b89652ba28266bb36a2ab20dee1ae42c96cf712f1ffd2d68be4b556563dc53c3`, the
value stage 3a recorded.

## Open Questions

None is open. The points the draft of the contract left open were answered
on 2026-12-17 and are in "Server as asked"; task 2.1 records the exact
names, statuses and limits from the code. The decisions of the owner of
the plan are listed in the proposal, "Decided by the owner of the plan".

## Results of the closing tasks

- Task 7.7, 2026-12-22: `pnpm test:pre-push:no-cache` passed in 246 s
  (common, openspec, and tsc, lint and unit tests of the six packages);
  `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` passed, 65 of
  65.
- Task 7.1, 2026-12-22: the whole client E2E suite ran under Docker
  (tests-dev), the private-room specs included: 355 passed, 3 skipped, 1
  failed. The failure was `plugins/settings-tab.spec.ts`: the organization
  key tab came after the plugin tabs of the security settings; the plugin
  tabs now come last, the spec passes, and its screenshot `settings-tab`
  was regenerated because the owner of the mocked portal sees the
  organization key tab in the tab bar. No other spec or screenshot outside
  the recovery key changed. SDK, `__tests__/e2e/private` under Docker
  (tests-dev): 57 passed, 7 skipped.
- Task 9.5, 2026-12-21: the six spec files of the recovery key
  (`portal-settings-organization-key`, `-rooms`, `-check`,
  `private-room-recovery-key`, `private-room-recovery-restore`,
  `private-room-organization-files`) pass under Docker (tests-dev), 32
  tests. Twelve screenshots under `organization-key/` were regenerated for
  the layout of group 9; no screenshot outside the recovery key moved.
- Task 7.5, 2026-12-21: the deltas of this change were compared with the
  main specs of `openspec/specs/private-rooms` and with the deltas of every
  open change. All 8 renamed and 26 modified requirements of the five
  capabilities (encryption-core, key-management, room-membership,
  sdk-surface, server-contract) name a requirement the main spec holds
  under that name; none of the 29 added requirements exists there already;
  no other open change modifies, renames, removes or adds a requirement of
  the same name. No difference to report.
- Task 6.4, 2026-12-18: `portal-settings-organization-key-check.spec.ts`
  passes under Docker (tests-dev), three tests, screenshots `check-result`,
  `check-delete` and `check-interrupted`; the screenshots `owner`,
  `recovery-admin` and `limit` of `portal-settings-organization-key.spec.ts`
  were regenerated for the section of the rooms task 5.1 added, nothing else
  in them moved. `test/locales.test.js`: 46 of 48 pass; the two that fail
  are the completeness checks NotTranslatedOnBaseLanguages and
  NotTranslatedOnAllLanguages, for the new keys of the stage, which the
  pre-push gate skips.

## Stand runs

The joint run of the closing group is recorded here step by step (tasks
7.2 and 7.4); the stage page gets one entry when it starts and one when it
ends.

### Run of 7.2 on 2026-12-22: passed

The developer's local stand (`localhost:8092`, self-hosted): the server of
the paired branch at `01ce4c03e0`, Document Server 10.0.5; the client of
`release/v4.1.0` at `bf09f3ef691` and the client of this branch at
`5530ed587e3`, switched on the same dev ports. The run without a recovery key
is the server's run of 7.4; this run covers the portal with one. The owner of
the portal was the room owner, S (room admin) the member; both reset their
encryption keys at the start, since the earlier passphrases were unknown.

1. Client of this branch: the owner created a recovery key (fingerprint
   F22E546E ... 71BA51EA). The organization key tab listed the rooms with
   their counts.
2. Released client: the owner created room 33 and uploaded files 81 and 82.
   The room had no wraps for the recovery key (2 of 2 not prepared), as the
   released client does not know the key. The owner invited S: one
   `PUT files/{id}/access` per file, 200, each with the entries of the owner
   and S; S opened the room and read both names.
3. Client of this branch: on opening room 33 the owner saw the notice of the
   key and its one-time confirmation; after "Allow recovery" both files had a
   wrap for the recovery key (0 of 2 not prepared).
4. Released client, recovery wraps present: the owner created a password link
   (`PUT files/rooms/33/links`, 200), and the client wrote the link's entries
   (`PUT files/{id}/access` for 81 and 82, 200). The two wraps for the
   recovery key were still there.
5. S reset the key and made a new one. Device without the pin of S's former
   key (the owner's pin stores deleted): after unlocking, the background pass
   wrote S's entries (two `PUT files/{id}/access`, 200); the report of missing
   keys was empty and both recovery wraps were kept.
6. S reset the key again. Device that pinned S's former key: the pass left S
   out, the report named S for 81 and 82, the members panel showed S as
   "Access pending"; its retry opened the dialog of a changed key, and while
   it was open the report was unchanged. After "Trust new key" the client
   wrote 81 and 82 (two `PUT files/{id}/access`, 200); the report was empty,
   both recovery wraps were kept, and S read both names again.

Every write of the released client was answered 200, and no write of it
removed a wrap for the recovery key. The steps of groups 3 to 6 with the
client of this branch are the server's run of 7.5 on 2026-12-21
(`e2acf9a53a`). Seen outside this stage, as in the server's run: one view of
room 33 after the link was created sent `access/missing?userIds=<link id>`
about ten times.

### Run of 7.4 on 2026-12-22: passed

The same stand: the server at `01ce4c03e0`, Document Server 10.0.5.14 with
the encryption library, the client of this branch at `5530ed587e3`. The owner
of the portal acted as the recovery administrator, S (room admin) as the
member whose entries the organization issued. Room 33 of the run of 7.2.

1. S was removed from room 33 and added again from the organization key tab
   ("Add a member", Viewer; the fingerprint of S's key compared, the 24 words
   entered): "Keys handed over for 2 files" (81, 82).
2. Device of S that pinned the key at first sight and did not confirm it:
   the client showed "Trust the organization key?", left unanswered. File 81
   in the editor did not open ("Something went wrong."); no dialog about the
   recovery key was shown. The editor read `privacyroom/keys`,
   `files/81/access` and `files/file/81/publickeys` and sent nothing else.
3. In the client S chose "Trust key", then "Allow recovery". File 81 then
   reached the step after its key ("This file format cannot be opened in an
   encrypted room"): a `.txt` file does not open in the editor of an
   encrypted room in any case, so the rest of the run used a document.
4. The owner created `r74-doc.docx` (83) in room 33 with the client of this
   branch; it got a recovery wrap. S was removed and added again from the
   tab: "Keys handed over for 3 files". S's role was raised to Editor.
5. Device of S with the confirmed pin: 83 opened in the editor, in editing
   mode, with nothing about the recovery key shown. S typed a line and
   saved ("All changes saved"); after the editor was closed the file was at
   version 3. Reopened: the line was there.
6. During step 5 and the reopening the editor sent no request naming the
   recovery key and no `PUT files/{id}/access`. S's entry of 83 and the
   recovery wraps of room 33 were byte-identical before and after (hashes
   of the answers compared); the report of missing keys of room 33 was
   empty.
7. The portal was brought to no recovery key as in the server's run of 7.4:
   the key's settings row, the pin records of the owner and S and the three
   wraps for the key were removed from the database (the portal had no
   list row), and the five-minute settings cache let expire. The
   organization key tab then offered "Create organization key".
8. Owner, client of this branch: room 33 showed no dialog and sent no
   request naming the recovery key. The owner created `r74-nokey.docx` (84):
   the owner's and S's entries were written, no wrap for a recovery key.
   The editor opened it in editing mode; the owner typed a line and saved,
   the file reached version 3, and reopened it with the line there. The
   editor read `privacyroom/keys`, `files/settings`, `files/84/access`,
   `files/file/84/publickeys` and posted `files/file/84/recent`, nothing
   else; the report of missing keys of room 33 was empty.
9. S, the device whose pin of the removed key stays confirmed: 83 still
   opened in the editor after a reload.

Seen outside this stage: S's editor of 83, left open for about half an hour,
showed the stored name of the file in its tab title instead of the
decrypted one; a reload showed the decrypted name again.
