# Design

## Context

See proposal.md for the motivation and the scope. No stashed design document
covers a recovery key of the portal; the decisions of stage 1 are in
`openspec/changes/archive/2026-12-12-private-rooms-recovery-key-recipient/design.md`
and are not repeated here. The decisions below are taken anew.

The plan, the coordination page and the draft of the stage-2 contract are
kept outside the repository by the owner of the plan. Stage 2 covers the
plan's client tasks on trust in the key, the entry written with new files,
the pass over existing files and the client part of the load measurement,
after a first group that follows the hand-over check of stage 1. The server
team works under the same change name on the branch
`feature/private-rooms-organization-key` of `../server`.

### Client as it is

Read through CodeGraph on 2026-12-12, branch
`feature/private-rooms-organization-key` at `3e19ba2c9aa`.

On 2026-12-13 `release/v4.1.0` at `cc88316a963` was merged into the
branch (task 1.1). It brings the AI scope of OAuth and API keys: three
English keys added to `Common.json`, a value added to an enum of
`packages/shared/enums/index.ts`, and OAuth utilities. None of the files
it touches holds a statement below except those two: `RoomSearchArea.PrivateRooms`
and the eleven texts named below were read again and are unchanged.

- The recovery key is created by `createRecoveryKey` of
  `packages/shared/services/encryption/recovery-key.ts`: one call that
  generates the words, derives the public key (`deriveRecoveryPublicKey`,
  which zeroes the entropy, the HKDF output and the private scalar in a
  `finally`), sends it through `createRecoveryKey` of
  `packages/shared/api/privacy/index.ts` (`POST privacyroom/recoveryKey`)
  and returns the words, the id and the fingerprint. Its callers are the
  unit tests of `__tests__/recovery-key.test.ts`. `checkRecoverySecret`
  compares public keys and sends nothing.
- `FilesSettingsStore` (`packages/client/src/store/FilesSettingsStore.ts`)
  keeps `recoveryKey` as the settings give it and `activeRecoveryKey`
  (`id`, `publicKey`, `fingerprint`) for an active, well-formed key.
  `setRecoveryKey` computes the fingerprint with `getPublicKeyFingerprint`
  (`identity.ts`) and publishes `activeRecoveryKey` when it is ready. The
  store reads the files settings once more on the socket event
  `s:change-recovery-key` and applies the answer of the latest read.
- The SDK reads the files settings on the server while it renders a
  private page (`getFilesSettings` of `packages/sdk/src/api/files/index.ts`,
  called by `packages/sdk/src/app/(private)/encrypted/[roomId]/page.tsx`,
  `encrypted/page.tsx` and `encrypted/archive/page.tsx`). The editor reads
  them in `packages/doceditor/src/hooks/useFilesSettings.ts` and
  `utils/actions.ts`, the page of a link visitor in `loadVisitorFilesSettings`
  of `packages/client/src/pages/PrivateLink/PrivateLinkContent.tsx`.
- Version 3 is made by `wrapDekForRecoveryKey` and opened by
  `unwrapDekWithRecoveryKey` of `hpke.ts`; neither has a caller outside the
  tests. `wrapKeyForContext` and `unwrapKeyForContext` of the same file wrap
  32 bytes in authenticated mode under a label and a UUID of the caller's
  choice (`WrapContext`); their one caller is `wrapLinkSecret` of
  `link-key.ts`.
- Upload, creation and copy end in one place. `uploadEncryptedFile` of
  `packages/shared/services/private-room/encrypted-upload-orchestrator.ts`
  calls `wrapDekForSelfAndRoom`, which writes the uploader's own entry first
  (`writeOwnEntry`, three attempts; a file whose own entry is not stored is
  removed by `removeStoredUpload`) and then `fanOutToRoom`, which reads the
  room's keys and the file's entries, wraps for the verified members and the
  links with `wrapDekForRecipients` (`room-file-access.ts`) and writes them
  with `setFileEncryptionKeys`. A creation reaches it through
  `createEncryptedFile` (`encrypted-file-creation.ts`, called by
  `runEncryptedFileCreation` of `packages/client/src/helpers/encryptedFileCreation.ts`
  and by the SDK hook `useEncryptedFileCreation`), a copy through
  `copyEncryptedFilesToFolderImpl`
  (`packages/client/src/store/filesActionsStore/copyMove.helpers.ts`), which
  decrypts with `decryptEncryptedItemToFile` and uploads the result.
- The other writers of file-key entries are `wrapFilesForMembers`,
  `backfillEncryptedFilesForRoomMembers` and `wrapFilesForLink` of
  `room-encryption.ts`. The backfill is started by
  `maybeBackfillEncryptedRoomImpl`
  (`packages/client/src/store/filesStore/encryption.helpers.ts`, for a user
  with `security.EditRoom`, with the key of `SecretStorage.getCached`), by
  `PrivateRoomFilesStore.maybeBackfillEncryptedRoom` of the SDK (for
  `canEditRoom`, from `BackfillEncryptedRoomEffect`) and by
  `rewrapForInvitedMembers` of `room-member-flows.ts` after an invitation.
  It works file by file: `getFilePublicKeys`, `getFileEncryptionAccess`,
  `unwrapDekForCurrentUser`, `wrapDekForRecipients`, `setFileEncryptionKeys`.
- `setFileEncryptionKeysBatch` and `getOwnFileEncryptionKeysBatch` of
  `packages/shared/api/files/index.ts` have no caller.
- `unwrapDekForCurrentUser` (`room-file-access.ts`) opens the caller's own
  entry with the sender's keys it is given and the sender's pins, pinned
  keys first; `loadRoomMemberKeys` and `loadFileSenderKeysSafe` of
  `room-member-keys.ts` supply the keys of a room and of one file.
- Pins live in `TofuStore` (`tofu-store.ts`), one database per current user
  (`getTofuStore(userId)`), one record per name: `checkKey` answers
  `first-seen`, `match`, `mismatch` or `unavailable` and stores the first
  sight; `acceptKey` adds an accepted key; `readKeys` gives the entries with
  `firstSeenAt` and `lastSeenAt`. The name is any string; today it is the id
  of a peer.
- A changed peer key is put to the user by `resolveKeyMismatch` of
  `packages/shared/context/encryption/EncryptionContext.tsx`, registered
  with `registerKeyMismatchHandler`; a request without a display name
  fetches the peer's profile with `getUserById`. The dialog is
  `KeyChangeDialog` of `packages/shared/dialogs/key-change-dialog`, mounted
  by `packages/client/src/components/EncryptionProviderWrapper.jsx`, by
  `packages/doceditor/src/components/EncryptionProviderWrapper.tsx` and by
  the SDK's `EncryptionShell.tsx`.
- The unlocked personal key lives in `SecretStorage` (`secret-storage.ts`):
  `getCached` reads it without a prompt, `requireUnlock` prompts,
  `subscribeSlotCleared` reports a lock, `suspendAutoLock` holds the
  auto-lock off. A lock is announced to other tabs by `lock-broadcast.ts`
  over a `BroadcastChannel`. No code takes a lock of the browser shared by
  tabs.
- Keys management is `KeysManagement.tsx` with `KeysList.tsx`, which shows
  the user's own fingerprint. The blocks above the file list of a private
  room are `PrivateRoomLockedBlock.tsx` and `PrivateRoomReplacedKeyNotice.tsx`
  of `packages/client/src/pages/Home/Section/Body`.
- The texts that say who can open or read the files of a private room,
  found in `public/locales/en/Common.json` and at their call sites:
  `EncryptedRoomsNoKeyDescription` (`EmptyEncryptedRoomsNoKey.tsx`),
  `PrivateRoomDescription` (`EmptyViewContainer.helpers.tsx`, the section
  header `pages/Home/Section/Header/index.js`, and the SDK's
  `private-room-header/index.tsx`), `PrivateRoomsListEmptyDescription`
  (`EmptyViewContainer.utils.tsx` and the shared
  `empty-views/empty-private-rooms-list`), `PrivateRoomsSectionNote`
  (`PrivateSectionNote.tsx`), `DashboardE2eRoomsDescription`
  (`helpers/apps-catalog.tsx` and `pages/Dashboard/hooks/useModuleItems.tsx`),
  `PrivateRoomPanelDescription` (the shared `room-type/RoomType.utils.ts`
  and the SDK's `create-edit-room-dialog/index.tsx`) and
  `PrivateRoomDisclosureBody` (the SDK's `private-shell/DisclosureBanner.tsx`).
  Each is one literal `t()` call. Four more texts name the type of
  encryption without saying who reads the files: `PrivateRoomDisclosureTitle`
  (the same `DisclosureBanner.tsx`), `PrivateRoomEmptyTitle`
  (`EmptyContainer/EmptyPrivateRoomView.tsx` and the shared
  `empty-views/empty-private-room/index.tsx`), `KeySetupIntro`
  (`packages/shared/dialogs/key-generation/KeySetupDialog.tsx`) and
  `KeysManagementIntro` (`KeysManagement.tsx`). A search of the English
  locales of every package for "end-to-end" and "E2E" in values, made on
  2026-12-12, finds these texts in `public/locales/en/Common.json` and none
  in the locale folders of the packages.
- Private rooms are listed with `RoomSearchArea.PrivateRooms`
  (`packages/shared/enums/index.ts`) through `getRooms` of
  `packages/shared/api/rooms/index.ts`; a room carries `security.Create`
  and `security.EditRoom` (`TRoomSecurity`, `packages/shared/api/rooms/types.ts`).
- The library built for the Document Server is `lib-entry.ts`; its version
  is `LIBRARY_VERSION` of `types.ts`, `2.2.0`, read by `vite.lib.config.ts`,
  and the build stamps a commit id into it (`BUILD_COMMIT`).
- Mocks: `recoveryKeyHandlers` of
  `packages/shared/__mocks__/handlers/privacyroom/index.ts`, and the batch
  handlers of `packages/shared/__mocks__/handlers/files/encryptedFiles.ts`
  (`BATCH_LIMIT`, `BATCH_REFUSAL`, `roomOfFile`, `isSaasPort`).

### Server as it is

`../server`, branch `feature/private-rooms-organization-key` at `3b3d359d71`
(2026-12-12), read through CodeGraph that day. The branch holds stage 1 and
nothing of stage 2; `../server/openspec/changes` holds no change of this
name yet.

- `PrivacyRoomControllerCommon`
  (`products/ASC.Files/Server/Api/PrivacyRoomController.cs`) holds
  `CreateRecoveryKey`, the routes of a user's own keys and the three room
  reads (`GetUserKeysForRoom`, `GetRoomCandidateKeys`,
  `GetRoomMissingFileKeys`). It has no action that replaces a recovery key,
  reports files without an entry for it, summarises coverage or keeps a
  value for a user.
- `RecoveryKeyManager`
  (`products/ASC.Files/Core/Configuration/RecoveryKeyManager.cs`) holds
  `GetAsync`, `CreateAsync`, `StoreAsync`, `RecordWrapsStored`,
  `IsCanonicalBase64Of`, `IsWrapOf` and `IssueIdAsync`.
- `FilesControllerCommon.SetEncryptionInfoBatch`
  (`products/ASC.Files/Server/Api/FilesController.cs`, `PUT files/access`)
  answers 403 off a self-hosted portal (`DemandStandalone`), 400 for a
  missing list, more than `BatchLimit` items, an empty item or a file named
  twice, sends each item through `FileStorageService.SetEncryptionInfoAsync`
  and turns a refusal recognised by `ApiRefusal.Of`
  (`common/ASC.Api.Core/Middleware/ApiRefusal.cs`) into the item's `Error`.
- `FilesControllerCommon.GetOwnEncryptionInfoBatch` (`POST files/access/own`)
  counts a repeated id once, refuses more than `BatchLimit` ids, and answers
  per file the caller's rows or a `FileKeysBatchErrorDto` with status 403
  and the text of the refusal (`FileStorageService.GetOwnFileKeysOfFilesAsync`).
- What stage 1 recorded about the files settings, the creation, the write
  for the recovery key and the announcement still holds (the archived
  design, "Server as it landed").
- Read again at `fd6d3371a8` (2026-12-13) for task 1.7: a
  `SecurityException` is answered 403 "Access denied" by
  `CustomExceptionHandler` and by `ApiRefusal.Of`, an
  `InvalidOperationException` 403 with its own text; an item of
  `PUT files/access` without `fileId` binds to file 0 and is refused as a
  missing file; `RecoveryKeyManager.CreateAsync` also answers 400 for a
  point of small order (`GivesUsableExchange`), the creation row of the
  table below.

### Contract asked of the server (planned, not in code)

Taken from the draft of 2026-12-12. Names are the draft's and are not
agreed. The `server-contract` delta states the behaviour without the names,
so a renaming does not touch it.

| Subject | Draft | Extends |
|---|---|---|
| Replacement of a key without wraps | `PUT api/2.0/privacyroom/recoveryKey`, body `{ publicKey }`, 200 with `recoveryKey` under a new id, or with the current key and nothing changed when the public key sent is the one the portal has; 409 while a file-key row exists under the current id, 404 without a key, 403, 400; announced as `s:change-recovery-key`; audit action `RecoveryKeyReplaced` | `PrivacyRoomControllerCommon`, `RecoveryKeyManager` |
| Report of a room | `GET api/2.0/privacyroom/{roomId}/recoveryKey/missing?afterFileId=0&count=1000` → `{ fileIds, hasMore }`, ascending, `count` at most 1000; 403 for an archived room, an empty list without an active key | next to `GetRoomMissingFileKeys`, which stays |
| Summary of the portal | `GET api/2.0/privacyroom/recoveryKey/coverage?startIndex=0&count=100` → `{ totalFiles, uncoveredFiles, rooms: [{ roomId, title, totalFiles, uncoveredFiles, archived, ownerId, ownerRemoved }] }`, the portal owner only | new |
| Pin record | `GET` and `PUT api/2.0/privacyroom/recoveryKey/pin`, `{ value }` in base64 of at most 1024 bytes, `{}` when none; served without a recovery key and with the private rooms application off; 401 for a link visitor without a session | a per-user settings record |
| Creation | also 400 for a public key the X25519 exchange refuses | `RecoveryKeyManager.CreateAsync` |
| Entry for the key | `publicKeyId` has to equal `recoveryKey.id`, else 400, in a batch the item's `error` 400 | `FileStorageService.SetEncryptionInfoAsync` |
| Batch write | a limit of `keys` per item, the item's `error` 400 above it; a failure of the storage is the item's `error` 500 | `SetEncryptionInfoBatch` |

All new addresses start with `api/2.0/privacyroom/`, which the nginx of
`../buildtools` already routes to the files service, so that repository is
not touched.

### Server as it landed

`../server`, branch `feature/private-rooms-organization-key` at
`43395e2a3b` (2026-12-13), read through CodeGraph and `git show` of that
commit. The rules of the server's first group came with `cdf4981231`,
`effbaee0ae`, `fd6d3371a8`, `91b6a28590`, `11f5ccb578`, `4266380df5` and
`53e0639deb`; the shapes of the five routes with `5798989b18`, the audit
action with `3ed9260ba5`. The five routes have their shapes only: off SaaS
each answers the empty result of its shape and stores nothing.

| Requirement of the `server-contract` delta | Server symbol |
|---|---|
| The portal owner replaces a recovery key that has no wraps | `PrivacyRoomControllerCommon.ReplaceRecoveryKey` (`PUT privacyroom/recoveryKey`, operationId `replaceRecoveryKey`), body `ReplaceRecoveryKeyRequestDto { publicKey }`, answer `RecoveryKeyDto`; audit action `RecoveryKeyReplaced` (5177), not yet written. Shape only |
| Files of a room without an entry for the recovery key are reported | `PrivacyRoomControllerCommon.GetRoomRecoveryKeyMissingFiles` (`GET privacyroom/{roomId}/recoveryKey/missing`, `getRoomRecoveryKeyMissingFiles`), `GetRoomRecoveryKeyMissingFilesRequestDto { afterFileId ≥ 0, count 1–1000, default 1000 }`, answer `RecoveryKeyMissingFilesDto { fileIds, hasMore }`. Shape only |
| The coverage of the portal is summarised for its owner | `PrivacyRoomControllerCommon.GetRecoveryKeyCoverage` (`GET privacyroom/recoveryKey/coverage`, `getRecoveryKeyCoverage`), `GetRecoveryKeyCoverageRequestDto { startIndex ≥ 0, count 1–100, default 100 }`, answer `RecoveryKeyCoverageDto { totalFiles, uncoveredFiles, rooms }` with `RecoveryKeyCoverageRoomDto { roomId, title, totalFiles, uncoveredFiles, archived, ownerId, ownerRemoved }`. Shape only |
| A user's pin record of the recovery key is stored as an opaque value | `PrivacyRoomControllerCommon.GetRecoveryKeyPin` and `SetRecoveryKeyPin` (`GET` and `PUT privacyroom/recoveryKey/pin`, `getRecoveryKeyPin`, `setRecoveryKeyPin`), body `SetRecoveryKeyPinRequestDto { value }`, answer `RecoveryKeyPinDto { value }`, the field left out when none is stored. Shape only |
| The portal owner creates the recovery key from its public half | `RecoveryKeyManager.CreateAsync`: 403, then 400 unless `IsCanonicalBase64Of` 32 bytes and `GivesUsableExchange` (u = 0, 1, p − 1 and the two points of order 8, the top bit ignored, reduced modulo p), then 409 from `StoreAsync`, then 201 |
| A change of the recovery key is announced to open pages | `QuotaSocketManager.ChangeRecoveryKeyAsync`, called from `RecoveryKeyManager.CreateAsync`; the replacement does not call it yet |
| The entry of the recovery key is written once per file | `FileStorageService.SetEncryptionInfoAsync` with the key from `RecoveryKeyManager.ReadAsync` (stored, not cached): `IsWrapOf` else `ArgumentException("privateKeyEnc")`, `publicKeyId` equal to the key's id else `ArgumentException("publicKeyId")`, then `FileDao.AddFileKeyIfAbsentAsync` |
| File keys of several files are written in one request | `FilesControllerCommon.SetEncryptionInfoBatch`: `BatchLimit` 200 files, `BatchItemKeysLimit` 500 entries per item (`ArgumentException("keys")`, the item's `error` 400), a failure that `ApiRefusal.Of` does not recognise is the item's `error` 500 with `ItemFailedMessage`; `RecoveryKeyManager.RecordWrapsStored` takes the ids of the files |

Beyond the draft: the report answers 400 for a room that is not private or
for a folder inside a room, 404 for an unknown room, and lists only
encrypted files; the summary answers 404 without a recovery key; the pin
write answers 400 for a value that is missing, empty, not canonical base64
or longer than 1024 bytes and keeps the stored one. A query parameter out
of range or not a number is refused by the model validation of ASP.NET
with 400 whose body carries a problem object (`title`, `status`, `errors`
by parameter) instead of `error.message`; the mocks repeat that shape.

At hand-over the server branch is at `095a38daae` (2026-12-14). Since the
reading above: a wrap for the recovery key is stored under the lock of the
replacement (`RecoveryKeyManager.StoreWrapIfCurrentAsync`), so a write
under a key replaced since stores nothing and names its former id among
the skipped, and a replacement deletes nothing; a stored pin record is
announced to the caller's own connections as `s:change-recovery-key-pin`,
with no payload, and a refused one is not; a failure of the store in the
checks or the write of file keys answers 500 (`FileKeysStoreException`),
a lock that cannot be taken 503 with `Retry-After`, and a pin record that
cannot be saved 500. The mocks repeat the skip under a former id and the
announcement; they do not model the 503 and the failed pin save, which no
client path tells apart from another failure.

## Goals / Non-Goals

**Goals:**

- No entry for a recovery key the user's browser does not trust, and no
  entry for an existing file before the user allowed it.
- One question per user, not per device, without giving the server a way to
  answer it for the user.
- A portal without a recovery key, the editor and the page of a link
  visitor untouched.
- The member re-wrap, the report of missing member keys, version 2 wraps,
  link secrets and the Document Server library as they are.
- Client code that names a server shape is written only against the
  server's code.

**Non-Goals:**

- Opening a wrap issued by the organization, or rewriting it (stage 3).
- A screen for the creation, the replacement or the coverage summary.
- Final wording, legal review and translations of the texts.
- Choosing the storage, the route names or the error shapes for the backend
  team.

## Decisions

1. **Creation is three functions around a key the module issued.**
   `recovery-key.ts` gets `generateRecoveryKey()`, which makes the words,
   derives the public key, zeroes the private half as today and returns an
   object with the words, the fingerprint and four positions it chose at
   random; `confirmRecoveryWords(key, typed)`, which compares the words
   typed for those positions; and `registerRecoveryKey(key)`, which sends
   the public key. The module keeps the public key and the confirmed flag
   of every issued object in a `WeakMap` of its own, so `registerRecoveryKey`
   refuses an object it did not issue and one that is not confirmed: the
   order of the steps cannot be skipped by a caller, and no function takes
   words to make a key (decision 4 of stage 1 stands). The one-call
   `createRecoveryKey` of the service module is removed; its only callers
   are tests. A lost answer is a request that ends without an HTTP status;
   a refusal with a status is reported as before. After a lost answer the
   module reads the files settings (`getSettingsFiles`): the same public key
   ends in success with the id of the settings; no key sends the same public
   key again; another key throws an error of its own class, kept in
   `recovery-key-errors.ts`. A repeated request answered 409 is settled the
   same way, reading the settings with the pauses of decision 2, since
   another instance of the files service may answer from its cache for a
   while (the archived design, "Server as it landed"). `replaceRecoveryKey(key)`
   is the same third step against the replacement route, and simpler after
   a lost answer: the call is repeated with the same public key, and the
   server's 200 carrying that public key, which it gives whether the first
   call or the repeated one stored the key, ends it as a success.
   Alternative: keep
   one function and add a callback that shows the words. Rejected: the order
   would depend on the callback awaiting the user, and a lost answer could
   not be told from a refusal inside it. No interface calls these functions
   in this stage.
2. **The store keeps an unchanged key and waits for an announced one.**
   `FilesSettingsStore.setRecoveryKey` leaves `activeRecoveryKey` in place
   when the incoming key has the id, the public key and the active state of
   the one it holds; the fingerprint of a key is computed before the key
   replaces the former one. On `s:change-recovery-key` the store reads the
   settings; when the answer does not carry the announced id (or still
   carries a key after an announcement of none), it reads again after 2, 5
   and 10 seconds and then every 30 seconds, until the id appears or five
   minutes have passed since the announcement. A newer announcement
   replaces the waiting one, as the latest-read rule of the store does
   today. The SDK has no such listener: it takes the key of the settings its
   page was rendered with, and a change reaches it with the next navigation.
3. **Trust is one module with a decision function and a page-wide state.**
   A new `packages/shared/services/encryption/recovery-key-trust.ts` holds
   (a) a pure function from the published key, the device's pin, the opened
   record and the clock to one of `none`, `first-sight`, `trusted`,
   `changed` and `unavailable`, and (b) the state of the page: the trusted
   key or null, whether a change waits, the decision about existing
   files and whether the notice was shown. `getTrustedRecoveryKey()` answers the key only in the `trusted`
   state; it is what the upload and the pass ask. The state is set by one
   React hook (decision 7) that the client runs with its interface and the
   SDK runs silently; where it does not run the state stays empty and
   nothing is wrapped. This is the
   shape `SecretStorage` and `registerKeyMismatchHandler` already have: the
   services ask a module, the interface feeds it. The module imports the
   pin store and the personal key cache for reading; `recovery-key.ts`
   keeps its import ban, and nothing of the private half of a recovery key
   exists in this stage outside `generateRecoveryKey`. Alternative: pass the
   trusted key through `EncryptedFileUploadArgs` from every caller.
   Rejected: every caller of the orchestrator in two applications would
   have to supply it, and a forgotten one would silently write no entry.
4. **The pin is a record of the peer-pin store under a constant name.**
   The name is `portal-recovery-key`, which is no UUID and so can never be
   the id of a user; the store is `getTofuStore(userId)`, so the pin is per
   user and per origin, and the origin is the portal. The id of the key is
   not part of the name: a key with another id finds the pin of the former
   one and is a change. Trust is decided only while the personal key is
   unlocked, because the record of decision 5 cannot be opened before; a
   locked page pins nothing and shows nothing. The decision, with "settings"
   for the active key of the files settings:

   | Device's pin | Record | Outcome |
   |---|---|---|
   | none | none, or does not open | first sight: pin (`checkKey`), write the record |
   | none | names the settings key | trusted, pinned (`acceptKey`), decision of the record |
   | none | names another key | changed |
   | equals settings | names the settings key | trusted, decision of the record |
   | equals settings | none, does not open, or names another key | trusted for new files; the decision and the notice mark the device remembers count; the record is written anew from them |
   | differs | names the settings key and was written after the pin's `lastSeenAt` | trusted, pinned (`acceptKey`), decision of the record, no dialog |
   | differs | anything else | changed |
   | cannot be read or stored | any | unavailable: nothing is wrapped |
   | any | the read failed | a pin equal to settings is trusted for new files; no first sight is declared; no pass |

   The table is the same in the client and in the SDK; what differs is the
   interface. In every trusted outcome the client shows the first-sight
   notice when the record, or its absence, says it was not shown yet, and
   then writes the record with the mark set; the SDK shows nothing and
   writes a new record with the mark clear. In the `changed` outcome the
   client raises the change dialog; the SDK does nothing, writes no entry
   and runs no pass until a record written by the client settles the
   change (the sixth row).

   The device remembers, next to its pin, the decision about existing
   files and the notice mark of the last record it opened or wrote: two
   optional fields of the pin record under the constant name, which
   `normalizeRecord` and the writers of `tofu-store.ts` have to keep. They
   are read only when no record opens; an opened record always wins and
   refreshes them. The pin compares public keys in constant time
   (`keysEqual`), the record also the id. After the user's own key is replaced
   (`applyNewIdentity` keeps the pin store) the record no longer opens:
   the recovery key stays trusted by the device's pin, with the decision
   and the notice mark the device remembers, and a new record is written
   from them under the new key of the user.
5. **The record: content and sealing.** The clear record is 59 bytes:
   byte 0 the record version `0x01`; byte 1 the decision about existing
   files, `0x00` not given, `0x01` allowed, `0x02` declined; byte 2 the
   mark of the first-sight notice, `0x00` not shown, `0x01` shown; bytes 3
   to 10 the time of writing in milliseconds since the epoch, unsigned
   big-endian; bytes 11 to 26 the id of the recovery key in the order of
   the UUID's text form (`uuidToBytes`); bytes 27 to 58 its public key. The
   mark is a byte of its own, so that a pin made where no notice is shown
   is told from one the user was told about without touching the decision. It is sealed in
   two parts with what the code already has. A fresh random 32-byte key is
   wrapped to the user's own key with `wrapKeyForContext` (authenticated
   mode, sender and recipient both the user, the user's id as both ids and
   as the context id, label `docspace-recovery-pin-v1`), which gives the 102
   bytes of a version 2 blob. The record is encrypted under that key with
   AES-256-GCM, a random 12-byte IV and the 102-byte blob as additional
   data, by the helper `identity.ts` uses for the envelope
   (`aesGcmEncrypt`, exported or moved for the purpose, whichever leaves
   the export list of `lib-entry.ts` as recorded). The value is the blob,
   the IV and the 75 bytes of ciphertext and tag: 189 bytes, 252 characters
   of base64, inside the 1024 bytes the draft allows. Opening checks the
   length, opens the blob with `unwrapKeyForContext` under the user's own
   public key as the expected sender, decrypts, and checks the version; any
   failure is "no record". Only the holder of the user's private key can
   make a value that opens, so the server can withhold a record or return
   an earlier one and nothing else; the time of writing and the rule of the
   table above keep an earlier record from replacing a device's pin.
   Alternatives: seal a 32-byte digest of the id and the key directly with
   `wrapKeyForContext` (one call, but the former fingerprint could not be
   shown on a new device and the fields could not grow); a new HPKE function
   for a longer plaintext (new code in the module that ships to the
   Document Server). The pin record is requested with
   `GET privacyroom/recoveryKey/pin` and written with `PUT` only by the
   trust hook, so only with a key in the settings and an unlocked personal
   key, although the server serves the routes on any self-hosted portal.
6. **The decision about existing files is the user's, carries over to a
   changed key, and is remembered by the device** (decided by the owner of
   the plan on 2026-12-12). It is given once. When the user accepts a
   changed key in the change dialog, the record for the new key is written
   with the decision of the opened record or, when no record opens at that
   moment, with the decision this device remembers next to its pin: a user
   who allowed is not asked again and the pass goes on with the new key, a
   user who declined stays declined. Only a device that holds no decision
   at all, a new device on which no record opens, asks the question. The
   change dialog therefore says, to a user who allowed, that trusting the
   new key also prepares the files created earlier for recovery with it.
   Accepted limit: a decision changed on another device reaches a device
   only through the record, so a device on which no record opens acts on
   the decision it remembers, which may be the earlier one, until a record
   opens.
7. **One hook decides, one client component shows, outside the encryption
   context.** A hook `useRecoveryKeyTrust` in `packages/shared` takes the
   published key and the user id and runs the decision of the table when
   the personal key is unlocked (`useEncryption().isUnlocked`). The client
   wraps it in a `RecoveryKeyTrust` component that shows the notice (a
   toast), the coverage dialog (a new dialog under
   `packages/shared/dialogs/recovery-key-coverage`) and the change dialog (a
   second component in `packages/shared/dialogs/key-change-dialog` that
   reuses the fingerprint grouping and the texts of the peer dialog where
   they fit). Nothing goes through `registerKeyMismatchHandler`: that path
   belongs to peers, fetches a profile by id, and is mounted in the editor
   and the SDK too. The client mounts the component in
   `EncryptionProviderWrapper.jsx` with `FilesSettingsStore.activeRecoveryKey`.
   The dialogs are raised only on pages of the Private section, once per
   page each, and never over an open unlock or key-change dialog. The block
   above the file list is a client component next to
   `PrivateRoomLockedBlock.tsx`; the block of Keys management is added to
   `KeysManagement.tsx` and reads the fingerprint from the store, so it
   needs no unlock. The hook also listens for `s:change-recovery-key-pin`,
   which the server sends to the user's own connections after each stored
   record (`RecoveryKeyManager.SetPinAsync` at `095a38daae`): with a key
   and an unlocked personal key it decides again, reading the record, so a
   decision or an accepted change made in another tab or on another device
   applies at once rather than at the next unlock. Since a page's own write
   comes back as the same announcement, the record is written only when it
   would differ from the one read (key, decision, notice mark); otherwise
   two open pages would answer each other's writes without end.
8. **The entry for the recovery key is a request of its own after the
   uploader's own entry.** In `wrapDekForSelfAndRoom`, once `writeOwnEntry`
   succeeded and while the file key is still in memory, the orchestrator
   asks `getTrustedRecoveryKey()`; with a key it makes the wrap with
   `wrapDekForRecoveryKey` and sends `setFileEncryptionKeys(fileId, [entry])`
   with `userId` and `publicKeyId` both the id of the key. It is not put
   into the request of the own entry, because a refusal of the recovery
   entry refuses the whole request (the archived design: 400 before
   anything is stored) and a file without its own entry is removed; and not
   into the request of the fan-out, which is skipped when the room has no
   other member and would be lost with it. A failure, a skipped id and an
   id already stored are all silent: the file stays in the server's report
   and the pass writes the entry later. The request is made once, with no
   retry. `fanOutToRoom` and the backfill send back only the caller's own
   stored rows, which the read gives, so they never carry the recovery
   entry. Upload, creation and copy all pass through this function, in the
   client and in the SDK; invitation, link creation and the member re-wrap
   do not, and are left alone. A viewer cannot upload, so the question of a
   viewer writing the entry does not arise on this path.
9. **The SDK shares trust and shows nothing** (decided by the owner of the
   plan on 2026-12-12). `EncryptionShell.tsx` runs the hook of decision 7
   silently, with the key of the page's settings: no notice, no dialog, no
   block, no key page and no new text, so its locale bundle gains nothing.
   A first sight pins the key and writes the record with the notice mark
   clear; the client shows the notice the next time that user unlocks the
   key there. New files get the entry for a trusted key. A changed key is
   not trusted in the SDK until the user accepted it in the client.
10. **The pass is a new module, not a mode of the member backfill.**
    `packages/shared/services/private-room/recovery-key-coverage.ts`
    exports the pass over one room and the loop over rooms. Per room: the
    keys of the room once (`loadRoomMemberKeys`); then, page by page, the
    server's report after the last id read; `SecretStorage.getCached` for
    the personal key, and a stop when it gives none; `getOwnFileEncryptionKeysBatch`
    for the page; per file `unwrapDekForCurrentUser` with the room's keys
    and a resolver that refuses, then `wrapDekForRecoveryKey`, then the
    file key wiped; `getTrustedRecoveryKey()` once more, and a stop when it
    no longer gives the key the wraps were made for; `setFileEncryptionKeysBatch`
    with one entry per file. An own entry that does not open with the
    room's keys is tried once with `loadFileSenderKeysSafe` and then left.
    An item refused with 403 or 400 is not sent again in the run; one
    refused with 500 is sent once more after the room is done, and after
    that waits for the next run; the id of the recovery key among the
    entries already stored counts as covered. The page cursor always moves
    on, so a file that cannot be covered does not hold the room. As
    measured (see "Measured"): report pages of 1 000 ids, each read and
    written in batches of 200 files, the requests of a room one after
    another, no pause between batches. The member backfill, its
    `EditRoom` gate and its file-by-file requests are not touched: on a
    portal with a key it behaves as on one without.
11. **Where the pass starts.** In the client, the trust hook starts
    the loop over rooms when the state is `trusted`, existing files are
    allowed and the key is unlocked: once per unlock, and again when the
    user allows. The rooms come from the request of the Private section
    (`RoomSearchArea.PrivateRooms`), page by page; a room without
    `security.Create` is skipped with no request; archived rooms are not in
    that list, and the server refuses the report of one. In the SDK the hook
    starts the pass for the open room only, next to
    `BackfillEncryptedRoomEffect`, when its `security.Create` is set, the
    room is not archived and the record says the user allowed existing
    files in the client; the SDK's archive pages start none. The gate is the create right, wider than
    the `EditRoom` of the member backfill, and applies only with a trusted
    key. The client shows a run that writes in the panel of operations it
    already has, as the re-wrap for invited members does
    (`OPERATIONS_NAME.roomReencryption`, `Common:ReEncryptingFiles`,
    `setSecondaryProgressBarData`), from its first write, with the share
    of listed rooms done as the percent; a run with nothing to write shows
    nothing. No bound, no button and no new text: a long run is visible
    and stops at a lock or when the tab closes. The SDK shows nothing
    (decision 9).
12. **One tab, by a Web Lock.** The loop runs inside
    `navigator.locks.request("docspace-recovery-coverage-" + userId, { ifAvailable: true }, …)`.
    A tab that gets no lock does nothing; where `navigator.locks` is
    missing no pass runs. The SDK's private pages are served from the
    portal's own origin, so they share the lock with the client's tabs. No
    progress is stored: the server's report is the state. The pass never
    calls `requireUnlock` or `suspendAutoLock`.
13. **The editor and the page of a link visitor.** Neither runs the trust
    hook, so `getTrustedRecoveryKey()` is null there and no request of
    this change is made. No caller of `uploadEncryptedFile` or
    `orchestrateEncryptedUpload` lies in `packages/doceditor`, and a
    visitor's files settings carry no recovery key (stage 1). Unit cases
    assert the absence of the hook and of the requests in both.
14. **Mocks and tests of stage 1 are brought to the server's code first.**
    Before any new handler, the recovery-key and batch mocks are compared
    with `ApiRefusal.Of`, `SetEncryptionInfoBatch`, `GetOwnEncryptionInfoBatch`
    and `RecoveryKeyManager` case by case: the text of each refusal, the
    answer to an item that names no file, and a room registry kept per
    port, so that a contract case cannot pass on the state of another
    port's handlers. The cases "Upload on a portal with a recovery key" and
    "Page opened without a recovery key" assert the composition of the
    recorded requests and fail when a request names the recovery key; a
    case checks that the intermediate buffers of the derivation are zeroed.
15. **The version of the Document Server library follows its bytes.** The
    library is built at the commit where the branch left `release/v4.1.0`
    and at the head of the branch, with the same commit stamp; when the two
    files are equal byte for byte the hashes are recorded here, otherwise
    `LIBRARY_VERSION` is raised. Version 3 and the recovery key stay out of
    its exports (the main spec, "The recovery-key wrap is absent from the
    Document Server library"); the pin record uses version 2 functions that
    are already there.
16. **Nothing changes without a recovery key, and how it is checked.** Every
    new request, dialog and text hangs on `activeRecoveryKey` or on the key
    of the SDK page's settings. Unit cases record the requests of an upload,
    of an unlock and of Keys management without the field; the existing
    private-room E2E suites of the client and the SDK run with the settings
    mock unchanged and need no edit of a spec or a screenshot. The scenarios
    of this change with a key get new spec files.
17. **The server-contract delta states the behaviour asked**, as in stage 1
    (its decision 7): MODIFIED where the main spec has the requirement,
    ADDED otherwise. Task 2.1 revises the delta to what landed before any
    mock or type is written. The items of the server's first group that
    change no shape the client reads are specified in the server's change
    only.
18. **The type of encryption is described in two ways, chosen by the key
    in the settings** (decided by the owner of the plan on 2026-12-12).
    The recovery key is a setting of the portal, so every text that names
    the type of encryption of private rooms or says who can read their
    files has two wordings. Without an active recovery key the text is the
    one of today, byte for byte. With one, the second wording uses one
    phrase for the type everywhere, "encrypted on your device", does not
    call the rooms or the files end-to-end encrypted, and says that the
    recovery key of the organization can open the files. The final wording
    belongs to the legal review. The eleven texts of "Client as it is" each
    keep their key and value and get a second key named after it with the
    ending `WithRecoveryKey`. Each call site becomes two literal calls,
    `hasKey ? t("Common:…WithRecoveryKey") : t("Common:…")`, with no
    computed key name. `hasKey` is the presence of an active recovery key
    in the files settings the page already holds, given to every call site
    by one context of the shared package
    (`packages/shared/context/recovery-key`, false where no provider is
    mounted): the client provides `FilesSettingsStore.activeRecoveryKey` in
    `EncryptionProviderWrapper.jsx`, the SDK the settings of the rendered
    page in `EncryptionShell.tsx`, and the shared components (`RoomType`,
    `empty-private-rooms-list`, `empty-private-room`, `KeySetupDialog.tsx`)
    read it, so no property is passed through their callers; the editor
    mounts no provider. It does not wait for trust or for an unlock: the
    wording describes the portal, not the device. A call site whose page
    holds no files settings keeps the former text and gets no request; so
    does the page of a link visitor, whose files settings carry no
    recovery key. The SDK shows the second wording wherever it shows the
    first; this is the one text change it has. The texts about the user's
    own passphrase, recovery phrase and replaced key (`KeySetupNotStored`,
    `RecoveryKitWhatText`, `ResetEncryptionKeysHint`,
    `ResetEncryptionKeysWarning`, `EncryptedFileKeyReplaced`,
    `PrivateRoomReplacedKeyBar*`) name neither the type nor the readers and
    keep their one wording in this stage; they are looked at again with the
    stage that brings recovery.

## Draft texts

English drafts for `public/locales/en/Common.json`; all are new keys, and no
existing key changes. The owner of the plan approved writing the drafts
now; legal review and translations stay a condition of release and belong
to the stage of texts. The SDK shows none of the keys of the first table. No text names a
brand or a product; `{{sectionName}}` is given the value of
`Common:KeysManagement`.

| Key | Draft |
|---|---|
| `RecoveryKeyFirstSeenNotice` | Your organization uses a recovery key for encrypted rooms. Files you add from now on can also be opened by whoever holds that key. Key fingerprint: {{fingerprint}} |
| `RecoveryKeyCoverageTitle` | Allow recovery of your existing files? |
| `RecoveryKeyCoverageDescription` | Your organization uses a recovery key for encrypted rooms. If you allow it, the files that are already in your encrypted rooms, including those created before today, can be opened by whoever holds that key. |
| `RecoveryKeyFingerprint` | Recovery key fingerprint |
| `RecoveryKeyCoverageVerifyHint` | Before you allow it, compare this fingerprint with the one your administrator gave you outside this site. |
| `RecoveryKeyCoverageAccept` | Allow recovery |
| `RecoveryKeyCoverageDecline` | Not now |
| `RecoveryKeyCoverageDeclinedHint` | Your existing files stay as they are. You can change this in your profile, under {{sectionName}}. |
| `RecoveryKeyChangedTitle` | Recovery key changed |
| `RecoveryKeyChangedDescription` | The recovery key of your organization is not the one you saw before. This happens when the key is replaced, but it can also mean that someone else is trying to get access to your files. |
| `RecoveryKeyChangedWarning` | Until you trust the new key, your files are not prepared for recovery with it. |
| `RecoveryKeyChangedCoversExisting` | You allowed recovery of your existing files earlier. If you trust the new key, the files created before today will be prepared for recovery with it as well. |
| `RecoveryKeyChangedVerify` | Compare the new fingerprint with the one your administrator gave you outside this site before you trust it. |
| `RecoveryKeyChangedBarText` | The recovery key of your organization has changed. New files are not prepared for recovery until you review the change. |
| `RecoveryKeyReview` | Review key |
| `RecoveryKeyBlockTitle` | Organization recovery key |
| `RecoveryKeyBlockText` | Your organization can recover files of encrypted rooms with this key. Compare its fingerprint with the one your administrator gave you outside this site. |
| `RecoveryKeyCoverageAllowed` | Existing files: recovery allowed |
| `RecoveryKeyCoverageNotAllowed` | Existing files: recovery not allowed |

Second wordings of existing texts (decision 18), shown only with an active
recovery key in the files settings; the existing key and its value stay.
The phrase for the type of encryption is "encrypted on your device" in
every draft.

| New key | Shown in the place of | Draft |
|---|---|---|
| `EncryptedRoomsNoKeyDescriptionWithRecoveryKey` | `EncryptedRoomsNoKeyDescription` | Files in encrypted rooms are encrypted on your device. You and the room members can open them, and so can whoever holds the recovery key of your organization. |
| `PrivateRoomDisclosureBodyWithRecoveryKey` | `PrivateRoomDisclosureBody` | Files are encrypted on your device, in your browser. They are readable by the people you invite and by whoever holds the recovery key of your organization. You rely on the code your workspace serves — lock your session when you are not using it. |
| `DashboardE2eRoomsDescriptionWithRecoveryKey` | `DashboardE2eRoomsDescription` | Encrypted rooms. Files are encrypted on your device before upload. The people you invite can read them, and so can whoever holds the recovery key of your organization. |
| `PrivateRoomDescriptionWithRecoveryKey` | `PrivateRoomDescription` | Encrypted on your device: room members and the holder of your organization's recovery key can read the files |
| `PrivateRoomPanelDescriptionWithRecoveryKey` | `PrivateRoomPanelDescription` | A room for confidential files, encrypted on your device. Room members can read them, and so can whoever holds the recovery key of your organization. An encrypted room cannot be turned into a regular room. |
| `PrivateRoomsListEmptyDescriptionWithRecoveryKey` | `PrivateRoomsListEmptyDescription` | Files in encrypted rooms are encrypted on your device before upload. The people you invite can read them, and so can whoever holds the recovery key of your organization. |
| `PrivateRoomsSectionNoteWithRecoveryKey` | `PrivateRoomsSectionNote` | Files here are encrypted on your device: room members and the holder of your organization's recovery key can read them. |
| `PrivateRoomDisclosureTitleWithRecoveryKey` | `PrivateRoomDisclosureTitle` | Encrypted on your device, with an organization recovery key |
| `PrivateRoomEmptyTitleWithRecoveryKey` | `PrivateRoomEmptyTitle` | Files in this room are encrypted on your device; your organization holds a recovery key |
| `KeySetupIntroWithRecoveryKey` | `KeySetupIntro` | Files in encrypted rooms are encrypted on your device: your key encrypts them, and the server stores them only encrypted. The recovery key of your organization can open them too. Setting it up takes two steps. |
| `KeysManagementIntroWithRecoveryKey` | `KeysManagementIntro` | Your encryption key protects files in encrypted rooms: they are encrypted on your device, and the server stores them only encrypted. The recovery key of your organization can open them too. Your passphrase unlocks the key; your recovery phrase helps restore access if you forget it. |

`RecoveryKeyReview` reads "Review key", not "Review": the locale tests
refuse a second key with the value of `Common:Review`, the name of an
access right.

The block above the file list takes its title from
`RecoveryKeyChangedTitle`: the locale tests refuse two keys of one
namespace with one value. Each key is added by the task that first renders
it, with its translator comment, since the locale tests also refuse a key
no code calls.

The eleven second wordings were added on 2026-12-13 (task 3.3). The
locale tests pass for them except `NotTranslatedOnBaseLanguages` and
`NotTranslatedOnAllLanguages`, which the pre-push gate skips: the
translations belong to the stage of texts.

The change dialog reuses `Common:KeyChangedKnownFingerprint`,
`Common:KeyChangedNewFingerprint`, `Common:KeyChangedFirstSeen`,
`Common:KeyChangedLastSeen`, `Common:KeyChangedAccept` and
`Common:KeyChangedRefuse` unchanged.

## Load measurement

The client part of the measurement the plan asks for before the pass
(group 5). It needs the report and the summary on the server and is made
with the server team on one stand; the sizes of the stand are agreed and
written down before the run. The client measures, in a production build:

- the time to open 200 own entries and make 200 version 3 wraps in the
  browser (`unwrapDekForCurrentUser`, `wrapDekForRecoveryKey`), in Chromium,
  Firefox and WebKit, and on a throttled CPU;
- the round trip of one page: the report, `POST files/access/own` and
  `PUT files/access` for 200 files, in rooms of 1 000, 20 000 and 100 000
  files with subfolders;
- the same with several users running the pass at once, and 50 private
  rooms for one user;
- whether the interface stays responsive while a batch is wrapped.

The result fixes the batch size, the page size of the report, the pauses,
the limit of entries per file the server applies, and the threshold above
which the pass is started by a button and not in the background. It is
recorded in this file under "Measured" with the date and the builds, and
decisions 10 and 11 and the tasks of group 6 are revised to it before
group 6 starts.

Stand, agreed with the server team on 2026-12-14 (coordination page): the
minimum of the plan, private rooms of 1 000, 20 000 and 100 000 files with
subfolders, 50 private rooms of one user, and several users at once.

The client part is `packages/shared/services/private-room/__bench__`, which
no product code imports. `recovery-key-pass.ts` takes the four requests of
a page as a transport and gives the four measures: one page from the
report to the write, with the time of each request and of opening and
wrapping in the browser (measures 1 and 2), several runs at once
(measure 3), and the longest time no timer could run while a page was
wrapped (measure 4). `recovery-key-pass.measure.test.ts` runs them against
the mocks and prints them; it is skipped unless `MEASURE` is set
(`MEASURE=1 pnpm exec vitest run services/private-room/__bench__
--silent=false` in `packages/shared`). The numbers of that run come from
Node and the mocks and decide nothing; on the stand the same functions get
the real requests of `packages/shared/api` in each browser.

## Measured

Run on 2026-12-14 with the server team on the stand of the server's task
7.2: a local Aspire stand of the server branch at `15dfe773d3`, portal
`perf12140906`, private rooms of 1 000, 20 000 and 100 000 files with
subfolders and 47 rooms of 20 files, the owner and three users holding
entries for the large rooms. One Windows machine ran the stand and the
client. The client functions of the pass (`unwrapDekForCurrentUser`,
`wrapDekForRecoveryKey`, `measureStall`) were bundled for production and
run by Playwright 1.58 in each browser; the requests went from Node with
the same shapes, since the stand names the portal by the `Origin` header,
which a browser does not let a page set. The entries on the stand are
placeholders, so the unwrap was timed on the browser's own entries and the
written wraps carry random file keys. The room keys answered 403 on the
stand (its rooms are marked private in the database) and are left out.

Measures 1 and 4, 200 files, one own entry opened and one version 3 wrap
made per file, median of three rounds after a warm-up:

| Browser | Open | Wrap | Longest stall |
|---|---|---|---|
| Chromium 145 | 0.62 s | 0.35 s | 8 ms |
| Chromium 145, CPU slowed 4 times | 3.3 s | 1.9 s | 38 ms |
| Firefox 141 | 1.04 s | 0.64 s | 26 ms |
| WebKit 26, Playwright build for Windows | 27.5 s | 21.1 s | 20 ms |

The WebKit build for Windows has no X25519 of its own and runs the
JavaScript fallback of the HPKE library; Safari on macOS was not measured.
The page answers in every browser while a batch is wrapped.

Measure 2, one page of 200 files as the owner, warm, in rooms of 1 000,
20 000 and 100 000 files: the report 17-60 ms, 92-103 ms and 520-780 ms
(the first request of a room up to 0.4 s and 4 s), the same with a page of
1 000 ids; `POST files/access/own` 50-73 ms; `PUT files/access` 1.8-2.4 s;
the page without the work in the browser about 2.4 s, 2.4 s and 2.6-3.2 s.
No item was refused.

Measure 3: four callers at once, one page each in different ranges, took
5.8 s in the room of 100 000 files and 5.5 s in the room of 20 000, the
write 3.3-3.6 s for each; all 27 rooms with uncovered files of the owner
one after another, 480 files written, took 7.8 s.

Chosen with the server team (its task 7.4) and the developer: batches of
200 files, as the server allows; report pages of 1 000 ids, since the
report costs the same for 200 and 1 000 and a room of 100 000 files then
spends about 2 s less per 1 000 files; no pause between batches; the limit
of 500 entries per file of the server stays. The pass needs no start by a
button: the client shows a run that writes in its existing panel of
operations (decision 11). A room of 100 000 files takes about 30 minutes
in Chromium.

## Existing suites without a recovery key

Run on 2026-12-14 under Docker, with images rebuilt from the branch at
`37bc3b82f77` (groups 3, 4 and 6 in place), the settings mock carrying no
recovery key as by default (`filesSettings.ts`). The client's whole suite:
1 645 cases, 1 635 passed, 4 skipped, 4 failed under the load of the run
(`files-list-keyboard`, `metadata-ai`, `top-row-fit`, none of them about
private rooms) and passed when run again with `--last-failed`. Its 17
private-room files (`private-room-*`, `private-rooms-*`, `keys-management*`,
`encrypted-file-ui`, `key-flow-edge-cases`) hold 270 cases, all passed. The
SDK's private suite: 54 of its 61 cases passed and the 7 marked `fixme` were
skipped, with the 3 new cases passed beside them. No existing spec was
edited and no screenshot was regenerated.

## Type check and unit suites

Run on 2026-12-14 on the branch at `759094533ec`: `pnpm exec tsc --noEmit`
in shared, client, sdk, doceditor, login and management, all without an
error; `pnpm exec vitest run services/encryption services/private-room
__mocks__/handlers dialogs` in shared, 1 897 cases passed and 1 skipped (the
load measurement, run only with `MEASURE`); the unit suite of the client,
3 789 passed and 41 skipped; the unit suite of the SDK, 686 passed.

## Released client against the server branch

Run on 2026-12-14 on the developer's local stand: the server branch at
`095a38daae`, the Document Server `4testing-documentserver-de:10.0.5.14`
whose crypto library (2.2.0) is served, portal `localhost`, whose recovery
key was created through the API in stage 1 and is active. The released
client is `release/v4.1.0` at `cc88316a963`, the commit merged into this
branch (the release has since moved to Node.js 26), served from a worktree
on the port the stand proxies; the client of this branch at `775d14d0d8f`
was served there in turn. The portal had no state without a recovery key
left: that half was run in stage 1 on the same stand (its task 5.2) and is
not repeated. The owner's personal key was reset and created again in the
released client.

1. Released client, new private room: two files uploaded, names decrypted
   in the list, each with the owner's entry and none for the recovery key
   (the report of the room named both); the image opened in the viewer;
   the second user invited, after which no member missed a file key; a
   link with a password created, after which no member or link missed one.
2. Client of this branch, the same browser after the released client: the
   first-sight notice with the fingerprint, the block of Keys management
   with the fingerprint, then "recovery not allowed" and Review key;
   allowed from there, the pass covered the room without it being opened
   (its report empty, the coverage summary naming only the two rooms of
   stage 1, whose own entries no longer open after the reset of the key);
   a file uploaded got the entry for the recovery key, and the member and
   the link still got theirs.
3. Released client again, on the covered files: the three names decrypted,
   the image opened in the viewer from its decrypted bytes, and a second
   link with a password created; afterwards no member or link missed a
   key and the entries of the recovery key were all still there.

Nothing failed and no answer of the server differed from the first run.

## Pre-push gate and validation

Run on 2026-12-14 on the branch at `61ac79883b5`: `pnpm test:pre-push:no-cache`,
the whole gate with the Nx cache skipped, passed in every step (the common
tests in 10 s, OpenSpec in 5 s, type check, Biome and the unit suites of
the six packages in 7 min 20 s); `npx -y @fission-ai/openspec@2.3.0
validate --all --strict` passed for all 65 items.

## Comparison before the archive

Made on 2026-12-14 against `openspec/specs/private-rooms` at `06d1d92bc91`
and the fourteen other open changes, by requirement name.

Every requirement this change modifies exists in the main specs under the
same name, and every one keeps all the scenarios it has there: the
modifications only add scenarios, and change the text of seven of them.

| Capability | Requirement | This change | Other open changes |
|---|---|---|---|
| encryption-core | The recovery key of the portal is read from the files settings | text, + "Settings read again with the same key" | none |
| encryption-core | Only the public half of the recovery key leaves the browser | text, + "Pin record" | none |
| encryption-core | Nothing changes on a portal without a recovery key | + two scenarios | none |
| encryption-core | No cross-device pin sync and no key transparency | text, + "Recovery key accepted on one device" | none |
| encryption-core | File operations write no entry for the recovery key | removed, split into two added requirements | none |
| key-management | Keys management opens with an introduction; Key setup names its introduction and its steps | + two scenarios each | none |
| room-membership | Private badge in permanent settings | + two scenarios | none |
| sdk-surface | Private room dialog explains the room | + two scenarios | none |
| server-contract | The portal owner creates the recovery key from its public half; A change of the recovery key is announced to open pages; The entry of the recovery key is written once per file; File keys of several files are written in one request | text, + one or two scenarios each | none |
| sidebar-section | Section empty state; Dashboard shows a card of private rooms; Private list says that its files are encrypted; An empty section invites a user without a key to create one | + two scenarios each | none |
| sidebar-section | Apps catalog titles the E2E rooms app Private | + two scenarios | `private-rooms-beta-release` |

Differences found:

1. `private-rooms-beta-release` ADDS "Apps catalog titles the E2E rooms
   app Private", which the main specs already hold with the same text, and
   REMOVES three requirements ("Section availability", "Section addresses
   fall back to Rooms when the section is not available", "Apps catalog
   uses the section label") the main specs no longer hold: its delta was
   synced already. Archived after this change, its ADDED requirement meets
   the one this change modified and the archive refuses it; it does not
   drop the two scenarios of this change. That change needs its delta
   brought to the main specs before its own archive; nothing is needed here.
2. "The entry of the recovery key is written once per file" says that an
   entry for the id of the recovery key is skipped while the portal has no
   active key, but names no scenario for the case the server settled at
   hand-over (`095a38daae`): a write under a key replaced since it was
   read stores nothing and names the former id among the skipped. The
   behaviour falls under the text (the former id is no active key) and
   the mocks and the pass follow it (task 2.6). At the developer's word the
   scenario "Key replaced since it was read" now names it; the contract
   case "Key replaced during the write" of the files mock covers it.

## Risks / Trade-offs

- [A recovery key not belonging to the organization is presented at the
  user's first sight] → Stated as a limit of the design
  (`encryption-core`, "No protection against a recovery key substituted at
  first sight"); the notice and Keys management show the fingerprint;
  existing files wait for a confirmation that shows it again.
- [The server withholds the record or returns an earlier one] → The user is
  told and asked again, or sees the change dialog; a device's pin is never replaced
  by a record older than the pin's last sight (decision 4).
- [Clocks of two devices disagree] → A record written "before" the pin's
  last sight is not honoured and the user sees the change dialog once more
  on that device: a question, never a silent trust.
- [The entry on upload is one more request per file] → One small request,
  made only with a trusted key; its failure is silent and the pass repairs
  it.
- [A long pass in a tab] → Batches of the measured size, the personal key
  read per batch, the auto-lock untouched, one tab by a lock; the threshold
  for a start by a button comes from the measurement.
- [A file whose own entry does not open is reported by the server for
  ever] → The cursor moves on within a run; the file is tried again on the
  next run and stays in the summary as uncovered.
- [Files written by a page that predates this change] → They carry no
  entry and are covered by the pass.
- [The server lands other names or shapes than the draft] → The delta
  avoids the names; group 2 starts by reading the branch through CodeGraph
  and revises the delta, design.md and tasks.md first.
- [The second wordings are drafts] → Legal review and translations are a
  condition of release owned by the stage of texts; until then a recovery
  key is created on test stands and in beta only.
- [A device acts on a decision the user has since changed elsewhere] →
  Only while no record opens on it; an opened record always wins
  (decision 6).
- [A user who works only through the SDK is never asked] → Decided by the
  owner of the plan: new files are covered there silently; existing files,
  and any file after a change of the key, wait until that user opens the
  client once.
- [Functions for the creation and the replacement have no caller] →
  Accepted, as in stage 1: the unit tests are their callers until the
  settings page.

## Migration Plan

Nothing is migrated. No stored file, key or member wrap changes. A portal
has no recovery key until one is created through the API. Rolling back the
client leaves the entries already written for the recovery key on the
server, where no released client reads them, and the pin records, which
nothing else reads.

## Open Questions

Each is settled with the backend team or the owner of the plan before the
task that depends on it.

1. The names of the draft: answered by `5798989b18` and `3ed9260ba5`,
   which keep them all and add the operationIds `replaceRecoveryKey`,
   `getRoomRecoveryKeyMissingFiles`, `getRecoveryKeyCoverage`,
   `getRecoveryKeyPin` and `setRecoveryKeyPin` ("Server as it landed").
2. The limit of entries per file in a batch: answered by `11f5ccb578`,
   500 (`BatchItemKeysLimit`), the item's `error` 400 above it; the audit
   record `RecoveryKeyWrapsStored` holds the ids of the files as the third
   value of its description (`4266380df5`).
3. Whether the portal owner types the password again to create or replace
   the key; the draft proposes the stage of the settings page.
4. A change of the portal owner hands over no words; it belongs to the
   administrator's guide and to a later stage.

Answered on 2026-12-12 and built into this change: the confirmation for
existing files carries over to a changed key (decision 6); the SDK shows
nothing (decision 9); the summary carries the titles of rooms; the
replacement answers 200 with the current key to the public key the portal
already has (decision 1); the report refuses an archived room with 403 and
answers an empty list without an active key; the pin routes are served
without a recovery key and with the private rooms application off, and
answer 401 to a link visitor without a session.
