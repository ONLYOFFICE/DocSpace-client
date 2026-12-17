# Design

## Context

See proposal.md for the motivation and the scope. No stashed design document
covers a recovery key of the portal; the decisions of stages 1 and 2 are in
`openspec/changes/archive/2026-12-12-private-rooms-recovery-key-recipient/design.md`
and
`openspec/changes/archive/2026-12-14-private-rooms-recovery-key-coverage/design.md`
and are not repeated here. Where this file says "stage 2, decision N" it
means the second of them.

The plan, the stage page and the draft of the stage-3a contract are kept
outside the repository by the owner of the plan. Stage 3a covers the
client tasks on the settings page of the key, the recovery of one user in
the browser and the files the organization issued, after a first group
that follows the hand-over check of stage 2. The server team works under
the same change name on the branch `feature/private-rooms-organization-key`
of `../server`.

### Client as it is

Read through CodeGraph on 2026-12-14, branch
`feature/private-rooms-organization-key` at `b7891ed2797`, which holds the
merge of `release/v4.1.0` made after the archive of stage 2. Task 1.1
merged `release/v4.1.0` at `f1b8f7ccc55` on 2026-12-15 (merge commit
`c47f77d5f3c`); the merge changed none of the files the statements below
name, so they stand as read.

- Trust is `packages/shared/services/encryption/recovery-key-trust.ts`.
  `decideRecoveryKeyTrust(key, pin, record)` is the table of stage 2,
  decision 4, and answers `TrustDecision { outcome, pinAction, from }`.
  `resolveRecoveryKeyTrust` runs `decide`, which reads the device's pin
  (`TofuStore.readRecordOf(RECOVERY_KEY_PIN_NAME)`, turned into a
  `DevicePin` by `devicePinOf`), reads the record (`readRecord`, through
  `getRecoveryKeyPin` of `packages/shared/api/privacy`), and stores what it
  decided with `remember`, which calls `TofuStore.setExtras` and
  `setRecoveryKeyPin`. The state of the page is `RecoveryKeyTrustState`,
  published by `publish`; `getTrustedRecoveryKey()` answers the key only in
  the `trusted` outcome. A counter (`latest`) lets only the last call of
  `resolveRecoveryKeyTrust` publish. `markRecoveryKeyNoticeShown`,
  `setRecoveryKeyDecision`, `acceptChangedRecoveryKey` and
  `refuseChangedRecoveryKey` publish on their own.
- The record is `packages/shared/services/encryption/recovery-key-pin.ts`:
  `encodePinRecord` and `decodePinRecord` for the 59 clear bytes of version
  1 (`RECORD_VERSION`, `PIN_RECORD_SIZE`), `sealRecoveryKeyPin` and
  `openRecoveryKeyPin` for the 189 bytes of the value (`PIN_VALUE_SIZE`),
  sealed under the label `PIN_LABEL`. `openRecoveryKeyPin` answers null for
  a value of any other length.
- What the device remembers next to its pin is `TofuRecordExtras` of
  `tofu-store.ts`: `keyId`, `decision`, `noticeShown`. `normalizeRecord`
  and every writer of the store keep it.
- The hook is `useRecoveryKeyTrust` of `packages/shared/hooks/useRecoveryKeyTrust.ts`:
  it resets the state when the user changes, decides when the key id, the
  public key, the user id, the unlocked state or the count of
  `s:change-recovery-key-pin` announcements change, and does nothing in
  that effect while one of them is missing.
- The client's component is `RecoveryKeyTrust`
  (`packages/client/src/components/RecoveryKeyTrust.tsx`), mounted by
  `packages/client/src/components/EncryptionProviderWrapper.jsx`. It shows
  the notice, raises `RecoveryKeyCoverageDialog` and
  `RecoveryKeyChangeDialog`, and starts `runRecoveryKeyPass`. The page of a
  link visitor is told from the others by `isPrivateLinkPage` of
  `packages/shared/utils/privateLinkPage.ts`.
- The pass is `packages/shared/services/private-room/recovery-key-coverage.ts`:
  `runRecoveryKeyPass` checks the state once, takes the Web Lock and calls
  `coverRoomForRecoveryKey` per room. That function reads report pages with
  `getRoomRecoveryKeyMissingFiles` and moves its cursor to the last id of a
  page; `coverBatch` takes the personal key (`SecretStorage.getCached`),
  reads own entries (`getOwnFileEncryptionKeysBatch`), opens them
  (`openOwnEntry`), compares the trusted key with the one it started with
  (`sameKey`, by `===` on the id) and writes (`setFileEncryptionKeysBatch`),
  reading `skippedUserIds` of each item.
- `FilesSettingsStore.setRecoveryKey`
  (`packages/client/src/store/FilesSettingsStore.ts`) publishes
  `activeRecoveryKey` once the fingerprint of a key is computed
  (`getPublicKeyFingerprint`) and keeps the held key when the incoming one
  has its id and public key. `FilesSettingsStore.getFilesSettings` is
  called from the profile and from the Security category of the portal
  settings (`access-portal/accessControl.tsx`), so the portal settings can
  hold the files settings.
- `unwrapDekForCurrentUser`
  (`packages/shared/services/encryption/room-file-access.ts`) finds the
  caller's entry, reads the sender id with `inspectVersion2Wrap`, reads the
  sender's pins (`TofuStore.readKeys`), builds its candidates from the pins
  and from the keys the caller passed for that sender id, and releases the
  file key once `TofuStore.checkKey` stored or matched the candidate that
  opened it. It has twelve callers outside the tests: `acquire` of
  `packages/doceditor/src/hooks/useFileEncryptionKeys.ts` (the editor),
  `readVisitorFileDek` and `readVisitorFileName` of
  `private-link-visitor.ts` (the link visitor), `decryptFile` of
  `packages/shared/components/media-viewer/MediaViewer.tsx`,
  `decryptEncryptedItemToFile` of `encrypted-copy.ts`,
  `decryptDownloadedFile` of `encrypted-download.ts`, `recoverOneUncached`
  of `encrypted-filename-recovery.ts`, `recoverDekForReimport` of
  `encrypted-upload.ts`, `wrapFilesForMembers`,
  `backfillEncryptedFilesForRoomMembers` and `wrapFilesForLink` of
  `room-encryption.ts`, and `openOwnEntry` of `recovery-key-coverage.ts`.
  It returns the file key and nothing else. `room-file-access.ts` is not
  among the modules of `lib-entry.ts`, the library built for the Document
  Server.
- `wrapDekForRecipients` (same file) wraps a file key with `wrapDEK` for
  each recipient under a sender pair and a sender id the caller gives, and
  leaves out a recipient whose wrap throws. `IdentityKeyPair` (`types.ts`)
  is two byte arrays.
- `recovery-key.ts` exports `generateRecoveryKey`, `confirmRecoveryWords`,
  `registerRecoveryKey`, `replaceRecoveryKey` and `checkRecoverySecret`;
  their callers are unit tests. `deriveRecoveryPublicKey` is private to the
  module, returns the public key and zeroes the rest. No function gives the
  private half. `unwrapDekWithRecoveryKey` of `hpke.ts` opens a version 3
  wrap with a private key passed as bytes.
- The Security category is
  `packages/client/src/pages/PortalSettings/categories/security/index.js`
  (`SecurityWrapper`, three tabs: `access-portal`, `login-history`,
  `audit-trail`); its routes are in `packages/client/src/routes/portalSettings.js`,
  which already holds a component that renders by `settingsStore.standalone`
  (`PaymentsRedirect`); its node of the settings tree is
  `portal-settings_catalog-security` in
  `packages/client/src/pages/PortalSettings/utils/settingsTree.js`.
- The context menu of a user in the accounts list is built by
  `UsersStore.getUserContextOptions`
  (`packages/client/src/store/contacts/UsersStore.ts`, the names of the
  options by the caller's `isOwner` and `isAdmin`) and
  `ContactsContextOptionsStore.getUserContextOptions`
  (`packages/client/src/store/contacts/ContactsContextOptionsStore.ts`, one
  `case` per name).
- Whether the private rooms section is offered is
  `FilesStore.isPrivateRoomsSectionAvailable`
  (`packages/client/src/store/FilesStore.ts`).
- The second wordings of stage 2 are chosen by `useHasRecoveryKey` of
  `packages/shared/context/recovery-key`, false where no provider is
  mounted; the editor mounts none. `KeySetupDialog.tsx`
  (`packages/shared/dialogs/key-generation`) shows
  `Common:KeySetupIntroWithRecoveryKey` or `Common:KeySetupIntro` and, in
  the same dialog, `Common:KeySetupNotStored`.
- The texts that say access cannot be restored, found in
  `public/locales/en/Common.json` and at their call sites by a text search
  on 2026-12-14: `KeySetupNotStored` and `KeySetupPassphraseWarningText`
  (`KeySetupDialog.tsx`); `RecoveryKitWhatText`, `RecoveryPhraseHint`,
  `RecoveryPhraseWarning` and `RecoveryPhraseWarningText`
  (`key-generation/RecoveryPhraseContent.tsx`); `ResetEncryptionKeysHint`
  and `UnusedEncryptionKeysNotice` (`keys-management/KeysManagement.tsx`,
  the second also `flows/useDeleteUnusedKeysFlow.tsx`);
  `ResetEncryptionKeysWarning` (`modals/ResetKeysConfirmDialog.tsx`);
  `DeleteKeyAffectedRooms` and `DeleteKeyWarning`
  (`flows/useDeleteKeyFlow.tsx`); `EncryptedFileKeyReplaced`
  (`packages/shared/services/encryption/error-i18n.ts` and the client's
  `filesActionsStore/copyMove.helpers.ts` and `download.helpers.ts`);
  `EncryptedFileKeyReplacedHint` (`packages/doceditor/src/components/Editor.tsx`
  only); `PrivateRoomReplacedKeyBarTitle` and the plural
  `PrivateRoomReplacedKeyBarText`
  (`pages/Home/Section/Body/PrivateRoomReplacedKeyNotice.tsx`);
  `GhostStateDetected` (the client's `EncryptionProviderWrapper.jsx` and
  the SDK's `private-shell/GhostStateToastEffect.tsx`). The locale folders
  of the packages hold none.
- Mocks: `recoveryKeyHandlers` of
  `packages/shared/__mocks__/handlers/privacyroom/index.ts` with its
  contract tests in `__tests__/contract.test.ts`.

### Server as it is

`../server`, branch `feature/private-rooms-organization-key` at `f34f968a85`
(2026-12-14), read through CodeGraph that day. The branch holds stages 1
and 2 and nothing of stage 3a; `../server/openspec/changes` holds no change
of this name yet.

- The classes whose names carry `RecoveryKey` are those of stages 1 and 2
  (`RecoveryKeyManager`, `RecoveryKeySettings`, `RecoveryKeyPinSettings`,
  the DTOs of the report, the summary and the pin, and their tests). No
  class, action or DTO names a recovery administrator or a route under
  `recoveryKey/users`.
- A symbol search for a confirmation of the password before an action
  (`PasswordConfirm`, `RecentPassword`, `ConfirmPassword`, `VerifyPassword`)
  finds nothing. `PasswordHash` is a property of request DTOs such as
  those of the sign-in (`AuthRequestsDto.cs`), the wizard and a member
  (`MemberRequestDto.cs`); no DTO of the privacy room controller has one
  yet.
- What stage 2 recorded still holds (the archived design, "Server as it
  landed").

### Server as it landed

`../server`, branch `feature/private-rooms-organization-key`, read on
2026-12-15 at `6ad664a197` from the source of the commits after
`f34f968a85`: `3a4b4c748d` (the server's change), `bc77e10062` (the
shapes), `ef6a2a504f` (a fix of stage 2) and two commits of documents.
`bc77e10062` brings the routes, the request and response types and the
audit actions; every new action checks the installation and answers the
empty value of its shape. The statuses below are those its doc comments
and `SwaggerResponse` attributes name; the checks behind them land with
the server's groups 3 to 5, and the mocks are checked against them then.

| Subject | In code |
|---|---|
| Recovery administrator flag | `RecoveryKeyDto.IsRecoveryAdmin` (`isRecoveryAdmin`), `bool?`: true for the portal owner and a listed DocSpace admin, absent for anybody else; since `81c4e22428` the files settings carry it from the cached list, and the answers of `POST` and `PUT privacyroom/recoveryKey` carry true |
| List of recovery administrators | `GET privacyroom/recoveryKey/admins` and `PUT` with `SetRecoveryKeyAdminsRequestDto { userIds }`, both answering `RecoveryKeyAdminsDto { ownerId, userIds }`; `userIds` never holds the owner, holds 0 to 100 ids, a repeated id is stored once. `GET`: 403 to anybody but the owner and the listed, 404 without an active key. `PUT` (logic since `942309e0e2`, `RecoveryKeyManager.SetAdminsAsync`): 400 for a non-GUID from the model binding, 403 for anybody but the owner, 400 for a missing list or more than 100 ids as sent (`RecoveryAdmins.Normalize`), 404 without an active key, 400 for an id that is no active DocSpace admin. Since `7977c80764`: a listed user who is disabled or deleted is dropped from the stored list at once (`RecoveryKeyManager.DropAdminAsync`); one who is demoted holds no right at once and is dropped from the stored list at the next `GET` or `PUT`, so a promotion before that read lists the user again and one after it does not. A change is recorded as `RecoveryKeyAdminsChanged` (5178) and the clients of the owner and of each user added or removed are notified by `s:change-recovery-key-admins`, without a value, to their private socket room (`9b9177d862`, `QuotaSocketManager.ChangeRecoveryKeyAdminsAsync`); the same list again and a refused call send nothing. Since `644128ad00` (`RecoveryKeyManager.AnnounceAdminsAsync`) a write announces to the owner and every user of the new and of the former list, and a list cut down by `DropAdminAsync` (a disabled account) or `PruneAdminsAsync` (a read after a demotion) announces to the owner and the former list; the audit names the sent list and the removed ids. Also since `644128ad00`, a recipient whose key set cannot be read keeps the stored entry against a member who does not manage the room (`FileKeyReplaceRule.MayReplace`); the mocks always read a key set, so they do not model it |
| File keys | Since `069c29735e`: `privateKeyEnc` of each entry 1 to 4096 characters (`FileStorageService.MaxFileKeyLength`), checked after a repeated recipient, else 400 for the single write and `error` 400 for an item of `PUT files/access`; an item of the batch takes at most 500 entries (`FilesControllerCommon.BatchItemKeysLimit`). Since `c5dab23409` the single write `PUT files/{fileId}/access` takes any number of entries |
| Password | `CreateRecoveryKeyRequestDto.PasswordHash` and `ReplaceRecoveryKeyRequestDto.PasswordHash` (`passwordHash`), hashed as for `POST authentication`, checked since `bba0618c8a` by `RecoveryKeyManager.DemandOwnerWithPasswordAsync` after the owner and the public key, before the store is read: 400 `ArgumentException` for a missing or empty hash, 403 "The password is wrong" for another hash and, with the same answer, while the attempts of the sign-in are blocked (`BruteForceLoginManager.AttemptAsync`). No refusal for an account without a password: every account holds one |
| Rooms of a user | `GET privacyroom/recoveryKey/users/{userId}/rooms?startIndex=&count=`, `count` 1 to 100 (default 100), answering `RecoveryRoomsDto { rooms: [{ roomId, title, filesToRecover, recoverableFiles }] }` in ascending `roomId`, only rooms with files to recover; archived rooms and rooms the user cannot read are left out. 400 for a range, 404 with the app off, without an active key or for a user who is not active or not known; since `2117c805ce` these checks are `RecoveryKeyManager.DemandRecoveryAsync`, shared by the five routes, and the logic of the rooms and the files is `b68c4fda6b` |
| Files of a room | `GET .../rooms/{roomId}/files?afterFileId=&count=`, `count` 1 to 1000 (default 1000), answering `RecoveryFilesDto { fileIds, hasMore }` in ascending order. 400 for a room that is not private or a range, 403 for an archived room or one the user cannot read, 404 for an unknown room and as for the rooms |
| Wraps | `POST .../rooms/{roomId}/wraps` with `{ fileIds }`, at most 200, answering `[{ fileId, privateKeyEnc }]` only for files that still need access and have a wrap; any other id is left out, a repeated id counts once. No refusal per file: the user's right to read is checked for the room (403). Since `90c9163a0a` (`RecoveryKeyManager.GetRecoveryWrapsAsync`): the user and room checks come first, then 400 for a missing `fileIds` or more than 200 different ids (`MaxWraps`); the answer is ascending by `fileId`; an id that is not a number is 400 from the model binding before any check. Recorded as `RecoveryKeyWrapsIssued` (5179), in no history of a file or a room; since `ff460a46cc` one record per call that gives a wrap, with the user, the room and the ids given (`RecoveryKeyManager.RecordRecovery`) |
| Keys of a user | `GET .../users/{userId}/keys`, answering `[{ id, publicKey }]` of the pairs the user holds now, an empty list for a user without one; since `90c9163a0a` in the order they are stored, a pair without a public half left out |
| Write | `PUT .../rooms/{roomId}/access` with `[{ fileId, publicKeyId, privateKeyEnc }]`, 0 to 200 items, a file named once; answering `[{ fileId, error? }]` in the order sent, `error` being `FileKeysBatchErrorDto { statusCode, message }`: 404 for a file that is no encrypted file of the room, 409 for a file that needs no access, 400 for a key id the user does not hold now or an empty or too long `privateKeyEnc`, 500 for a failed store. 400 for the whole body when it cannot be read, has more than 200 items or names a file twice; the room checks as for the files. Since `ae9cd6ceab` (`RecoveryKeyManager.SetRecoveryAccessAsync`, `RecoveryWriteRule`): the user and room checks come first, then the shape of the list (no list, more than 200 items, an empty item, a file named twice); a body that is no list, a `fileId` that is not a number or a `publicKeyId` that is not a GUID is 400 from the model binding before any check; a repeated write of a file answers its item 409. Recorded as `RecoveryKeyAccessRestored` (5180); since `ff460a46cc` one record per call that stores a key, with the ids stored, also when the call stops after some files |
| Write of file keys by a member | since `4c4aff677c`: `refusedUserIds` in `FileKeysWrittenDto` and in each `FileKeysBatchWrittenDto`, empty when nothing was refused; an entry over another recipient's stored entry is stored only as `FileKeyReplaceRule.MayReplace` allows (the caller's own entry, a caller who may change the room's access, or a stored key id the recipient no longer holds), a first entry inserted meanwhile is refused too, and the recovery key is decided before the rule and never refused; since `6874dfdb7f` a recipient named twice answers 400 for the whole call |

Every route of a recovery administrator answers 403 to every caller on an
installation that is not self-hosted (`RecoveryKeyManager.DemandStandalone`)
and to a caller who is not a recovery administrator; the routes under
`recoveryKey/users` answer 404 with the private rooms application off or
without an active key. Being a member of the room is not needed. No
socket event tells a user that access was returned. All addresses start
with `api/2.0/privacyroom/`, which the nginx of `../buildtools` already
routes to the files service, so that repository is not touched.

Each requirement of the `server-contract` delta and the server symbol it
is checked against (`PrivacyRoomController` unless named):

| Requirement | Symbol |
|---|---|
| The portal owner keeps a list of recovery administrators | `GetRecoveryKeyAdmins`, `SetRecoveryKeyAdmins`, `SetRecoveryKeyAdminsRequestDto`, `RecoveryKeyAdminsDto` |
| The files settings say whether the caller is a recovery administrator | `RecoveryKeyDto.IsRecoveryAdmin` |
| Creating and replacing the recovery key needs the owner's password | `CreateRecoveryKeyRequestDto.PasswordHash`, `ReplaceRecoveryKeyRequestDto.PasswordHash`, `RecoveryKeyManager.DemandOwnerWithPasswordAsync` |
| A recovery administrator reads what a user needs returned | `GetRecoveryRooms`, `GetRecoveryFiles`, `GetRecoveryUserKeys`, `RecoveryRoomsDto`, `RecoveryFilesDto`, `RecoveryUserKeyDto` |
| A recovery administrator is given the organization's entries of a user's files | `GetRecoveryWraps`, `GetRecoveryWrapsRequestDto`, `RecoveryWrapDto`, `MessageAction.RecoveryKeyWrapsIssued` |
| A recovery administrator stores file keys for a user | `SetRecoveryAccess`, `SetRecoveryAccessRequestDto`, `RecoveryAccessWrittenDto`, `FileKeysBatchErrorDto`, `MessageAction.RecoveryKeyAccessRestored` |
| Routes of a recovery administrator are refused to everybody else | `RecoveryKeyManager.DemandStandalone` and the 403 and 404 of the seven actions |
| A file-key write names the recipients whose entry the caller may not replace | `FileStorageService.StoreAcceptedFileKeysAsync`, `FileKeyReplaceRule.MayReplace`, `FileKeysWrittenDto.RefusedUserIds`, `FileKeysBatchWrittenDto.RefusedUserIds` (`4c4aff677c`) |
| No administrative recovery endpoints | the seven actions above; no other action gives a wrap |

Where the code differs from the draft of 2026-12-14, the delta follows the
code: the flag is absent rather than false; a demoted administrator is
dropped from the list; the wraps and the write check the user's right to
read for the room, and the wraps leave out the ids they do not answer; the
routes answer 404, not 403, with the application off or without a key; a
change of the list of administrators is announced to the clients
concerned. Tasks 2.3 and 2.5 wait for the server's groups 3 and 1.

Two later fixes are in the mocks: since `94dd12bff4` the coverage summary
answers the owner 404 while the private rooms application is off, after
the check of the owner and before the check of the key; since
`1ac148115b` a replacement is refused only while a file the summary counts
holds a wrap for the current key, and the wraps left under the current id
are deleted with the replacement. The client reads no summary, so neither
changes its behaviour. Since `f236aae45a` the key set of a room names each
link once, as the mock already does, so the client's merge of member and
link entries names no recipient twice.

## Goals / Non-Goals

**Goals:**

- A file key issued by the organization opens only with the recovery key
  the user's device trusts, and never with a key the server lists.
- The private half of the recovery key exists for one recovery of one
  user, in one place, and nowhere a personal key is kept.
- One record format that says how a key came to be trusted, so that a
  device is not moved to another key without the user.
- A portal without a recovery key, version 2 wraps of members, link
  secrets and the Document Server library as they are.
- Client code that names a server shape is written only against the
  server's code.

**Non-Goals:**

- Switching the key off, the coverage summary screen, the reminder.
- Rewriting the issued entries a user never opens. An issued entry is
  replaced when the user opens the file; the others stay issued and keep
  opening by the pin. Rewriting them all belongs to the stage that
  replaces a key with wraps (stage 4), and no report of issued entries is
  asked of the server.
- A check of the wraps members wrote for the recovery key (stage 3b).
- Final wording, legal review and translations of the texts.
- Choosing the storage, the route names or the error shapes for the
  backend team.

## Decisions

1. **Pin record version 2.** The clear record grows from 59 to 61 bytes:

   | Bytes | Field |
   |---|---|
   | 0 | record version, `0x02` |
   | 1 | decision about existing files: `0x00` not given, `0x01` allowed, `0x02` declined |
   | 2 | mark of the first-sight notice: `0x00` not shown, `0x01` shown |
   | 3 | origin of trust: `0x01` seen for the first time, `0x02` confirmed by the user with the fingerprint shown |
   | 4 | reserved, written `0x00`, not read |
   | 5 to 12 | time of writing, milliseconds since the epoch, unsigned big-endian |
   | 13 to 28 | id of the recovery key, in the order of the UUID's text form |
   | 29 to 60 | public key |

   The sealing does not change (stage 2, decision 5: a fresh key wrapped to
   the user with `wrapKeyForContext` under `PIN_LABEL`, the record under
   AES-256-GCM with the blob as additional data), so the value is 191
   bytes, 256 characters of base64, inside the 1024 bytes the server takes
   (`SetRecoveryKeyPinRequestDto`, stage 2). `openRecoveryKeyPin` takes a
   value of 189 or 191 bytes and `decodePinRecord` the matching version; a
   record of version 1 is read with the origin "seen for the first time".
   Every write is version 2. An origin byte other than the two values, or
   a length that does not match the version, is "no record".
   `RecoveryKeyPin` gains `origin: "first-seen" | "confirmed"`. Version 1
   was written only by builds of this branch, which was never merged into a
   release; a page of such a build reads a version 2 value as no record
   and writes its own, which a page of this change reads as "seen for the
   first time".

   The device remembers two more things in `TofuRecordExtras`, next to
   `keyId`, `decision` and `noticeShown`: `origin`, and `recordWrittenAt`,
   the time of writing of the last record this device opened and took, or
   sealed itself, whether or not the server stored it. A record whose time
   is lower than `recordWrittenAt` is stale and counts as no record. A pin
   made before this change has no `recordWrittenAt`; the last sight of its
   pinned key (`lastSeenAt`) stands in, which is the rule of stage 2. A
   record is sealed with the later of the clock and `recordWrittenAt` plus
   one millisecond, so a device's own writes never go back in time.
   Alternative: a counter in the record. Rejected: two devices would write
   the same number, and the time is already there.
2. **The trust decision for version 2.** `decideRecoveryKeyTrust` takes the
   key of the settings, the device's pin with what the device remembers,
   and the opened record, already reduced to "none" when it is stale.
   "Settings" is the active key of the files settings; ids are compared
   without regard to case, public keys in constant time (`keysEqual`).

   | Device's pin | Record | Outcome |
   |---|---|---|
   | any | any, while the settings carry no active key or the personal key is locked | none: the state of the page is emptied, nothing is wrapped, the pass stops |
   | cannot be read or stored | any | unavailable: nothing is wrapped |
   | none | none, stale or does not open | first sight: pin, write the record with the origin "seen for the first time" |
   | none | names the settings key, either origin | trusted, pinned, decision and origin of the record |
   | none | names another key | changed |
   | equals settings | names the settings key | trusted, decision of the record; the device remembers its time and origin |
   | equals settings | none, stale or does not open | trusted for new files; the decision, the notice mark and the origin the device remembers count; the record is written anew from them |
   | equals settings | fresh and names another key | the settings are read again once; nothing is written; if they still carry the pinned key, trusted as in the row above, without the write |
   | differs | fresh, names the settings key, origin "confirmed" | trusted, pinned, decision of the record, no dialog |
   | differs | anything else, a record with the origin "seen for the first time" among it | changed |
   | any | the read failed | a pin equal to settings is trusted for new files; no first sight is declared; no pass |

   The origin written: "seen for the first time" at first sight, in the
   client and in the SDK; "confirmed" when the user trusts a key in the
   change dialog or in the dialog of decision 6; the remembered or opened
   origin when only the decision or the notice mark changes. The eighth
   row needs a way to ask for a new read of the settings: the trust module
   gets a listener list (`onRecoveryKeySettingsStale`, as
   `onRecoveryKeyReview` is today) that the client's component answers by
   calling the files settings store; the SDK has no such read (its page is
   rendered with the settings) and treats the row as trusted without the
   write. The same listener is called when a write names the id of the key
   among `skippedUserIds` (the upload orchestrator and the pass).
   The table is the same in the client and in the SDK; what differs is the
   interface, as in stage 2.
3. **Trust ends with its conditions.** The effect of `useRecoveryKeyTrust`
   that decides also empties the state (`resetRecoveryKeyTrust`) when the
   key id or the public key is gone or the personal key is locked, so
   `getTrustedRecoveryKey()` answers null from that moment: the upload
   writes no entry and the pass stops before its next write.
   `FilesSettingsStore.setRecoveryKey` drops `activeRecoveryKey` as soon as
   the incoming key differs from the held one and publishes the new key
   only with its fingerprint; when the fingerprint cannot be computed the
   portal counts as having no active key. The actions of the user
   (`markRecoveryKeyNoticeShown`, `setRecoveryKeyDecision`,
   `acceptChangedRecoveryKey`, `refuseChangedRecoveryKey`) advance the
   counter `latest`, so a decision that started before them does not
   publish after them. One helper compares ids without regard to case and
   replaces every `===` on a key id in the trust module, the pass and the
   upload orchestrator.
4. **The pass asks again before every batch.** `coverBatch` reads the state
   of the page before it reads own entries: no trusted key equal to the
   one it started with, a record not read or a decision other than
   "allowed" ends the run. A write refused as a whole ends the run. A
   report page whose last id is not greater than the cursor, or that is
   empty, ends the room. The numbers of stage 2 stand (pages of 1 000 ids,
   batches of 200 files).
5. **The check for an issued file key is one place.** In
   `unwrapDekForCurrentUser`, right after the sender id is read, the id is
   compared with the ids of the organization's key known to the page: the
   `keyId` the device remembers next to its pin
   (`readRecordOf(RECOVERY_KEY_PIN_NAME)`), and the id of the key of the
   files settings the page holds, which the trust state has in the client
   and the SDK and which the editor gives through one setter
   (`noteRecoveryKeyOfSettings(id)`, called where
   `packages/doceditor/src/hooks/useFilesSettings.ts` has the settings; it
   requests nothing and pins nothing). When the sender is the
   organization, the function leaves its usual path: the candidates are
   the public keys of the device's pin under the constant name, the latest
   first, and nothing else. The keys the caller passed for that id are not
   looked at, no pin is made under that id, and the handler of a peer's
   key change is not called. A wrap that opens with none of them throws
   `OrganizationKeyNotTrustedError`, a subclass of `AuthenticationError`,
   so every caller treats it as it treats a wrap that does not open today
   and no caller needs a new text. The check lives in a new module
   `packages/shared/services/encryption/recovery-key-sender.ts` that
   `room-file-access.ts` imports; neither is part of `lib-entry.ts`, so the
   library built for the Document Server keeps its bytes (task 7.3 shows
   it). The read of the device's record is the one call
   of the pin store a peer's file gains; it is local and requests nothing.
6. **A device without a pin.** When the sender is the organization and the
   device holds no pin, the function asks a resolver registered by the
   page (`registerOrganizationKeyResolver`, the shape of
   `registerKeyMismatchHandler`, but a list of its own: stage 2, decision
   7, keeps the peer path apart). Only the client's `RecoveryKeyTrust`
   component registers one. It first waits for a running trust decision
   and looks at its outcome: a record of the user that opens and names the
   key of the settings pins it (second row of "none" in the table). If the
   device still has no pin, and the id of the sender is the id of the
   active key of the settings, it raises a dialog with the fingerprint of
   that key; "Trust" pins the key, writes the record with the origin
   "confirmed" and lets the file open; anything else throws
   `OrganizationKeyNotTrustedError`. One question per page and key: the
   callers that arrive meanwhile wait for the same answer, and a refusal
   stands for the page. Where no resolver is registered (the editor, the
   page of a link visitor, the SDK) the absence of a pin is the refusal.
7. **The own entry is rewritten by a rewriter the client runs.** The
   function stays a function that returns a key. When it opened a wrap of
   the organization it tells the module of decision 5 the id of the file
   (`noteIssuedFile(fileId)`), which keeps ids only while a rewriter is
   registered and drops them otherwise. The rewriter is a new module
   `packages/shared/services/private-room/recovery-key-rewrite.ts`,
   registered by the client's `RecoveryKeyTrust` component and by nothing
   in the editor, on the page of a link visitor or in the SDK. It collects
   ids for two seconds or up to 200, then: the personal key from
   `SecretStorage.getCached`, and a stop without it; the own entries with
   `getOwnFileEncryptionKeysBatch`; each opened again through
   `unwrapDekForCurrentUser` (the organization's path, no room keys);
   wrapped for the user's own key with `wrapDekForRecipients`, the user as
   sender and as recipient, as an upload writes its own entry
   (`wrapDekForSelfAndRoom`); the file key wiped; one
   `setFileEncryptionKeysBatch`. An item the server refuses is left and
   not sent again on this page: the file keeps opening by the pin. That is
   the ordinary outcome for a member without the right to add content,
   whom the server lets write no entry at all; it is no error, nothing is
   shown, and such a file is not counted in the notice. A list of names
   recovered at once (`recoverOneUncached`) thus costs two requests per
   200 files, not two per file. The pass does not touch issued entries: it
   writes entries for the recovery key only, as in stage 2.
8. **The message needs no mark and no event.** No socket event tells a
   user that access was returned; the client learns it when a file opens
   with an issued entry. When the rewriter has been idle for five
   seconds after at least one stored entry, the client shows one toast,
   `Common:RecoveryKeyAccessReturnedNotice`, with the number of entries it
   stored since the last toast. An entry is rewritten once, on one device,
   and is the user's own afterwards, so no file is announced twice and a
   later recovery is announced again; a mark in the record could not tell
   a second recovery from the first. The record of version 2 therefore
   carries no such mark, and byte 4 stays reserved for a use like it.
   Accepted: a run cut short announces its part, and the next run the rest.
9. **The tab "Organization key".** A fourth tab of `SecurityWrapper`, id
   `organization-key`, route `security/organization-key`, node
   `portal-settings_catalog-organization-key` of the settings tree. One
   predicate decides all three places: a self-hosted portal
   (`settingsStore.standalone`), the private rooms application on
   (`FilesStore.isPrivateRoomsSectionAvailable`), and the caller either the
   portal owner or a DocSpace administrator while the files settings carry
   an active key. The route renders through a component like
   `PaymentsRedirect` that sends everybody else to `security/access-portal`.
   The portal owner sees the tab before a key exists, since the key is
   created there: the one new element of a portal without a key (proposal,
   decision 2). Opening the tab reads the files settings
   (`FilesSettingsStore.getFilesSettings`, as `accessControl.tsx` does) and,
   only with an active key, the list of administrators, which the server
   answers 404 without one: the section of the administrators is not
   rendered and not requested before a key exists.
   - Without a key, the owner: a description and "Create key". The three
     steps are one panel that holds one `RecoveryKeyDraft` in a ref from
     `generateRecoveryKey` to `registerRecoveryKey` and drops it after the
     answer: the words shown with the fingerprint; the four words of
     `draft.positions` typed back (`confirmRecoveryWords`); the password of
     the owner, then `registerRecoveryKey`. A reload before the third step
     loses the words, and the first step says so.
   - With a key: the fingerprint in the groups Keys management uses, the
     list of recovery administrators, "Check the secret" (the 24 words
     typed into a dialog and given to `checkRecoverySecret`, which sends
     nothing; the four results as texts) and, for the owner, "Replace key",
     the same three steps ending in `replaceRecoveryKey`. A 409 is shown as
     "files are already prepared for recovery with this key"; the button is
     not hidden beforehand, since only the server knows.
   - The list: the portal owner first and not removable; the owner adds
     DocSpace administrators through the people selector the settings
     already use and removes them; a recovery administrator sees the list
     read-only and no "Replace key".
   - The password (decided by the owner of the plan on 2026-12-14): the
     owner types the password of the account in the third step. The panel
     hashes it with `createPasswordHash` of `packages/shared/utils/common.tsx`
     and the hash settings of the portal, as `onSubmit` of
     `packages/login/src/components/LoginForm/index.tsx` does, and gives
     the hash to `registerRecoveryKey(draft, passwordHash)` or
     `replaceRecoveryKey(draft, passwordHash)`, which send it in the body
     next to `publicKey`. No new hashing. A wrong password is one refusal
     with one text, also for an owner who signs in only through SSO or
     LDAP: the server keeps a generated password for such an account, so
     the text tells that owner to set a password in the profile (decided on
     the server side on 2026-12-16). The refusal has a status, is never
     a lost answer, and leaves the panel on the third step with the same
     draft and words, so another password can be tried. After a lost
     answer the functions repeat the call with the same hash, as they
     repeat it today, inside the one call that holds it; the hash lives in
     that call and in the panel's state for the third step, is dropped
     with the draft, and is written nowhere.
10. **The private half lives in a session of one recovery.** A new module
    `packages/shared/services/encryption/recovery-session.ts`, under the
    import ban of `recovery-key.ts` (no `secret-storage`, no
    `device-unlock-store`, no passkey module) and outside `lib-entry.ts`.
    `openRecoverySession(words, published)` derives the pair as
    `deriveRecoveryPublicKey` does, compares the public key with the
    published one in the way `checkRecoverySecret` does, and throws
    `InvalidRecoverySecretError` or an error of its own class when they
    differ; nothing is kept then. The session is an object whose closure
    holds the 32 bytes; it exposes `keyId`, `isOpen`, `onClose`,
    `issue({ fileId, wrapped, recipients })` and `close()`, and no way to
    read the key. `issue` opens the version 3 wrap with
    `unwrapDekWithRecoveryKey`, wraps the file key for the recipients with
    `wrapDekForRecipients`, the organization's pair as the sender and the
    id of the key as the sender id, wipes the file key, and throws when
    the result has fewer entries than recipients, since that function
    leaves a failed recipient out. `close()` zeroes the bytes and makes
    every later `issue` throw; it is called at the end of the recovery, by
    "Stop", on `pagehide`, and when the dialog unmounts. No function takes
    words to make a key: the session checks words against the key the
    portal already has (stage 1, decision 4, stands). The words
    authenticate the published key by themselves, so the session needs no
    pin and no personal key of the administrator. Alternative: return the
    private bytes to the caller for the length of a callback. Rejected: a
    caller could keep them.
11. **Recovery of one user** is
    `packages/shared/services/private-room/recovery-key-restore.ts`, with
    the loop of the pass: per room of the user that has files to return,
    pages of the files route, and per page batches of at most 200 files:
    one request for the organization's wraps of that room, `session.issue`
    per file for one current key of the user, one write for that room. The
    server keeps one entry per user and file, so the recovery wraps for
    one key: the first of the user's current keys the keys route names,
    whose id goes into `publicKeyId`. An element answered 409 (the file
    needs no access any more) counts as returned, so a batch sent twice
    after a lost answer is harmless. The
    cursor always moves on; an element the server refuses is counted and
    left; a refusal of a whole request, a closed session or "Stop" ends
    the run. Nothing is stored in the browser: the counts of the rooms
    route are the progress and the state, so a run after an interruption
    asks for the words again and goes on with what is left. The rooms
    route is read in pages of 100 and the files route in pages of 1000,
    the server's limits, and a batch holds 200 files. A file the wraps
    leave out is counted as not returned. The keys route states no order;
    any current key serves, since a file needs access only while the user
    holds no entry for a current key.
12. **The recovery dialog and its entry.** A new option `restore-access` in
    `UsersStore.getUserContextOptions` and its `case` in
    `ContactsContextOptionsStore.getUserContextOptions`, for an active user
    who is not the caller, only when the files settings carry an active
    key whose flag in the settings says the caller is a recovery
    administrator (`TRecoveryKey` gains the boolean in task 2.2). The
    accounts list makes no request to learn it. The dialog is a client component under

    `packages/client/src/components/dialogs`: step 1 the user's keys with
    their fingerprints and an advice to compare them; step 2 the 24 words,
    with the input of the personal recovery phrase reused for the count
    and the unknown word; step 3 the rooms with their counts, the progress,
    a block "The organization key is in memory on this page" shown while
    `session.isOpen`, and "Stop". Closing the dialog closes the session.
    The end names the files returned and the files that could not be.
13. **The SDK and the editor.** Both open an issued file by the device's
    pin (decision 5). The SDK's silent trust hook still pins by a record
    of the user (decision 2), so a user who trusted the key in the client
    opens such files in the SDK. Neither registers a resolver or a
    rewriter, shows a dialog or a message, or writes an entry. The page of
    a link visitor reads with a link row, which the organization never
    issues; the check is the same code and finds no pin.
14. **The trust component is absent from the page of a link visitor by its
    route.** `EncryptionProviderWrapper.jsx` does not mount
    `RecoveryKeyTrust` when `isPrivateLinkPage(window.location.pathname)`;
    the unit test renders the wrapper on that address with an active key
    in the store and an unlocked key and finds no pin request, no report
    and no notice.
15. **Second wordings.** The rule of stage 2, decision 18: a new key named
    after the existing one with the ending `WithRecoveryKey`, two literal
    `t()` calls chosen by `useHasRecoveryKey()`, no computed key name, the
    brand and the product through variables. A call site outside React
    reads `hasActiveRecoveryKey()` of the same module, which the provider
    sets while it is mounted (`error-i18n.ts`, `room-member-flows.ts`), and
    the two store helpers read `filesSettingsStore.activeRecoveryKey`. The
    provider wraps `EncryptionProvider` in the client and the SDK. The plural
    `PrivateRoomReplacedKeyBarText` gets one second key,
    `PrivateRoomReplacedKeyBarTextWithRecoveryKey`, with the number after a
    colon, so no call site picks a plural form.
    `EncryptedFileKeyReplacedHint` is shown by the editor only, which
    mounts no provider; it keeps its one wording in this stage (proposal,
    decision 3). The SDK shows the second wording of
    `GhostStateDetected` where it shows the first, as it does for the
    texts of stage 2. A second wording promises nothing: it says that an
    administrator may be able to return access to files prepared for
    recovery, and where to ask.
16. **Nothing changes without a recovery key, and how it is checked.**
    Every new request, dialog and text hangs on the active key of the
    files settings, except the owner's tab. The check of decision 5 makes
    no request; without a pin and without a key in the settings it
    compares the sender id with nothing and the function goes its usual
    way. Unit cases record the requests of the accounts list, of the
    Security category and of an opened file without a key; the existing
    E2E suites run once in the closing group with the settings mock
    unchanged. Task 4.5 runs the existing spec of the Security category
    with the new one and stops for the developer if a screenshot of it
    differs.
17. **The server-contract delta states the behaviour asked**, as in stage
    2 (its decision 17). Task 2.1 revises the delta to what landed before
    any mock or type is written.

## Draft texts

English drafts for `public/locales/en/Common.json`; all are new keys, and no
existing key changes. Legal review and translations stay a condition of
release. No text names a brand or a product except through
`{{organizationName}}` and `{{productName}}`, as `RecoveryKitWhatText`
does today. Each key is added by the task that first renders it, with its
translator comment, since the locale tests refuse a key no code calls.

New texts:

| Key | Draft |
|---|---|
| `OrganizationKeyTab` | Organization key |
| `OrganizationKeyDescription` | With an organization key, recovery administrators can return access to files of encrypted rooms to a user who lost their encryption key. Whoever holds the 24 words of this key can open those files. |
| `OrganizationKeyCreate` | Create organization key |
| `OrganizationKeyWordsTitle` | Write down the 24 words |
| `OrganizationKeyWordsText` | These words are the organization key. They are shown only now and are not stored anywhere. If you reload or close this page before the last step, a new key has to be created. |
| `OrganizationKeyConfirmTitle` | Confirm the words |
| `OrganizationKeyConfirmText` | Type words {{positions}} of your list. |
| `OrganizationKeyPasswordTitle` | Confirm with your password |
| `OrganizationKeyPasswordText` | Enter the password of your account to register the key. |
| `OrganizationKeyPasswordWrong` | The password was not accepted. Your words are kept: try again. If you sign in through your organization, set a password in your profile first. |
| `OrganizationKeyRegister` | Register key |
| `OrganizationKeyCreated` | The organization key is registered. |
| `OrganizationKeyAdminsTitle` | Recovery administrators |
| `OrganizationKeyAdminsText` | They can start a recovery for a user. Every recovery needs the 24 words and is written to the audit trail. The list does not replace the words: keep them with people you trust. |
| `OrganizationKeyAdminsOwner` | Always a recovery administrator |
| `OrganizationKeyCheckSecret` | Check the secret |
| `OrganizationKeyCheckSecretText` | Enter the 24 words to check that they belong to this key. Nothing is sent to the server. |
| `OrganizationKeyCheckMatch` | These words belong to the organization key. |
| `OrganizationKeyCheckOtherKey` | These words belong to another key. |
| `OrganizationKeyReplace` | Replace organization key |
| `OrganizationKeyReplaceText` | A key can be replaced while no file is prepared for recovery with it. Every user will be asked to review the new key. |
| `OrganizationKeyReplaceRefused` | Files are already prepared for recovery with this key, so it cannot be replaced. |
| `RestoreAccess` | Restore access |
| `RestoreAccessDescription` | Return access to the files of encrypted rooms to {{userName}}, who has set up a new encryption key. |
| `RestoreAccessKeysText` | The files will be encrypted for these keys of the user. If you can, compare a fingerprint with the one the user sees in their profile. |
| `RestoreAccessWordsText` | Enter the 24 words of the organization key. They stay on this page until the recovery ends or you stop it. |
| `RestoreAccessWrongWords` | These words do not belong to the organization key of this portal. |
| `RestoreAccessKeyInMemory` | The organization key is in memory on this page. |
| `RestoreAccessStop` | Stop recovery |
| `RestoreAccessProgress` | Files returned: {{done}} of {{total}} |
| `RestoreAccessDone` | Access returned to {{count}} files. |
| `RestoreAccessLeft` | {{count}} files could not be returned. |
| `RestoreAccessNothing` | This user has no files to return. |
| `RecoveryKeyIssuedFileTitle` | Trust the organization key? |
| `RecoveryKeyIssuedFileText` | Your organization returned access to files for you with its recovery key. This device has not seen that key before. Compare the fingerprint with the one your administrator gave you outside this site. |
| `RecoveryKeyIssuedFileAccept` | Trust key |
| `RecoveryKeyAccessReturnedNotice` | Your organization returned your access to files: {{count}} |

`RecoveryKeyIssuedFileTitle` reuses `Common:RecoveryKeyFingerprint` for the
label of the fingerprint and `Common:KeyChangedRefuse` for the second
button. A counted text puts the number after a colon, in one key.

Second wordings (decision 15), shown only with an active recovery key in
the files settings; the existing key and its value stay:

| New key | Shown in the place of | Draft |
|---|---|---|
| `KeySetupNotStoredWithRecoveryKey` | `KeySetupNotStored` | Neither your passphrase nor your recovery phrase is stored on the server, and nobody can restore them for you. If you lose both, an administrator may be able to return your access to files with the recovery key of your organization. |
| `KeySetupPassphraseWarningTextWithRecoveryKey` | `KeySetupPassphraseWarningText` | We can't restore your passphrase. Without it, you'll need your recovery phrase or the help of an administrator of your organization. |
| `RecoveryKitWhatTextWithRecoveryKey` | `RecoveryKitWhatText` | This {{wordCount}}-word phrase restores access to your encrypted files if you forget your passphrase. {{organizationName}} {{productName}} cannot recover it for you. Without it, only an administrator of your organization may be able to return your access, with the recovery key of the organization. |
| `RecoveryPhraseHintWithRecoveryKey` | `RecoveryPhraseHint` | If you forget your passphrase, these 24 words get you back into your encrypted files on your own. Write them down in order, or download them, and keep them somewhere safe and offline. Without them you depend on an administrator of your organization. |
| `RecoveryPhraseWarningWithRecoveryKey` | `RecoveryPhraseWarning` | Anyone with this phrase can decrypt your files. Never share it. We cannot recover it for you; without it, ask an administrator of your organization to return your access. |
| `RecoveryPhraseWarningTextWithRecoveryKey` | `RecoveryPhraseWarningText` | Never share it. We can't recover it for you; without it, ask an administrator of your organization to return your access. |
| `ResetEncryptionKeysHintWithRecoveryKey` | `ResetEncryptionKeysHint` | Use this only if you've lost both your passphrase and your recovery phrase. You'll lose access to all files encrypted with this key, on all devices, until an administrator of your organization returns it. |
| `ResetEncryptionKeysWarningWithRecoveryKey` | `ResetEncryptionKeysWarning` | This removes every encryption key registered to your account. You will lose access to all existing encrypted files. Room owners can share files with your new key again, and an administrator may be able to return access to files prepared for recovery with the recovery key of your organization. This action affects every device you are signed in on, not just this one. |
| `DeleteKeyAffectedRoomsWithRecoveryKey` | `DeleteKeyAffectedRooms` | You will no longer be able to open the files of these encrypted rooms unless an administrator of your organization returns your access: {{rooms}} |
| `DeleteKeyWarningWithRecoveryKey` | `DeleteKeyWarning` | Warning: Deleting this encryption key will make files encrypted with this key inaccessible to you until an administrator of your organization returns your access. Are you sure you want to continue? |
| `UnusedEncryptionKeysNoticeWithRecoveryKey` | `UnusedEncryptionKeysNotice` | {{count}} more encryption key(s) are stored for your account but not used. Files shared only with them cannot be opened; an administrator of your organization may be able to return your access to them. |
| `EncryptedFileKeyReplacedWithRecoveryKey` | `EncryptedFileKeyReplaced` | This file was encrypted for an encryption key you no longer have. Ask an administrator of your organization to return your access to it. |
| `PrivateRoomReplacedKeyBarTitleWithRecoveryKey` | `PrivateRoomReplacedKeyBarTitle` | Some files need an administrator to return your access |
| `PrivateRoomReplacedKeyBarTextWithRecoveryKey` | `PrivateRoomReplacedKeyBarText_one`, `_other` | Files here encrypted for an encryption key you no longer have: {{count}}. Ask an administrator of your organization to return your access to them. |
| `GhostStateDetectedWithRecoveryKey` | `GhostStateDetected` | Your encryption key on this device cannot open some files. Other members may have changed their keys, or your key may be out of sync. <0>Open encryption settings</0> to re-verify, or ask an administrator of your organization to return your access. |

`KeySetupIntroWithRecoveryKey` (stage 2) ends its description with "The
recovery key of your organization can open them too", and
`KeySetupNotStoredWithRecoveryKey` stands under it in the same dialog: it
keeps the statement that the phrases are not stored and adds what the
recovery key means for a user who loses both, so the two no longer read as
"the organization can open the files" next to "nobody can restore
anything". `EncryptedFileKeyReplacedHint` keeps its one wording (decision
15).

Locale check of group 6, 2026-12-15 (`npx vitest run
test/locales.test.js` in `common/tests`): 46 passed, 2 failed, and the two
are `NotTranslatedOnBaseLanguages` and `NotTranslatedOnAllLanguages`, the
completeness suites the pre-push gate skips; the fifteen new keys wait for
translation.

## Risks / Trade-offs

- [The clocks of two devices disagree] → A record that looks older than
  the one a device remembers is not taken; the device writes its own state
  anew, and the user may be asked the question about existing files once
  more. A question, never a silent trust.
- [The recovery issues what a stored wrap holds] → The check of stored
  wraps belongs to stage 3b; a wrap that does not open is counted among
  the files not returned.
- [The fingerprints of the user's keys are compared only if the
  administrator chooses to] → Decided by the owner of the plan; the dialog
  advises it.
- [The organization's key itself is the sender of the issued wraps] →
  Recorded for the outside review; no separate issuing key in this stage.
- [The words are in the page for the length of a recovery] → One user per
  session, a visible state, "Stop", `pagehide`, and no storage; copies
  inside the browser engine are out of reach, as for every key.
- [An issued entry the user never opens, or may not replace, stays
  issued] → It opens by the pin all the same; rewriting them all belongs
  to stage 4.
- [A recipient the caller may not replace is named in `refusedUserIds`] →
  The recipient already holds an entry the server keeps, so the readers
  of the write answer leave it out: it is neither counted as left without
  access nor written again, and no interface is added for it. Treating it
  as skipped, as first planned, would have listed a member who can read
  the file among those waiting for access.
- [The message counts in parts when a run is cut short] → Accepted
  (decision 8).
- [The tab on a portal without a key] → Shown to the portal owner only;
  task 4.5 checks the existing screenshots.
- [The server lands other names or shapes than the draft] → The delta
  avoids the names; group 2 starts by reading the branch through CodeGraph
  and revises the delta, design.md and tasks.md first.

## Migration Plan

Nothing is migrated. No stored file, key or member wrap changes. A pin
record of version 1 is read as it is and replaced by a version 2 record at
the next write. Rolling back the client leaves issued entries on the
server, which a page of stage 2 treats as entries of an unknown sender and
does not open, and version 2 records, which it reads as no record.

The library built for the Document Server keeps its bytes (task 7.3,
2026-12-15): `pnpm run build:crypto` at `b7891ed2797`, the commit before
this change, and at `0804aa89a8f` gives files that are equal byte for byte
once the commit stamp is the same and the source paths in the module
comments are written the same way (the base was built in a worktree that
reached the packages through a link). `LIBRARY_VERSION` stays `2.2.1`. The
file of the head is 226 325 bytes, SHA-256
`d931c68f3a9d4fa40c799f239130d37374c89f8b66f85a661794288a0b84fc9b` with
the stamp `0804aa89a8f2`; both files with the stamp written as `STAMP` hash
to `b89652ba28266bb36a2ab20dee1ae42c96cf712f1ffd2d68be4b556563dc53c3`.

## Open Questions

Each is settled with the backend team or the owner of the plan before the
task that depends on it.

1. Answered in task 2.3: one refusal of the password, 403, which a
   blocked owner gets as well (`bba0618c8a`); 400 for a missing hash. Answered for
   `refusedUserIds` in task 2.5 (`4c4aff677c`). The other names and statuses
   are recorded in "Server as it landed".
2. Answered in task 2.1: the limits are in "Server as it landed" and fix
   the sizes of decision 11; the keys route states no order.
3. Answered in task 6.1, as decision 15 says: the SDK shows the second
   wording of `GhostStateDetected`, and the editor keeps one wording of
   `EncryptedFileKeyReplacedHint`.

Answered on 2026-12-14 and built into this change: no report of issued
entries, so the pass rewrites none (Non-Goals); the password travels as
its hash in the body (decision 9); the caller learns of being a recovery
administrator from the files settings (decision 12); the wraps and the
write are per room, one entry per file (decision 11); a member without the
right to add content writes no entry (decision 7); no socket event about
returned access (decision 8).

## Comparison with the main requirements (task 7.5)

Compared on 2026-12-17: the eight requirements this change modifies, with
the text of `openspec/specs/private-rooms/` at this commit. The change
removes no requirement, and no other open change names any of the eight.
No scenario of the main text is dropped; every MODIFIED block keeps the
scenarios of the main text and adds its own.

| Requirement | Difference against the main text |
|---|---|
| The pin of the recovery key is recorded for the user's other devices | The record adds the origin of the trust; "Record older than the device's pin" compares with the last record the device knows instead of the time it last saw its pinned key. Intended: decision of the origin and of the newest record |
| A changed recovery key is used only after the user confirms it | A record settles a change on another device only with the origin confirmed and when it is not older than the last record the device knows, instead of being written after the device last saw its key. Intended, as above |
| The recovery private key lives for one operation | Adds "one recovery of one user is one operation". The delta first narrowed "every buffer of key material it created or got from the crypto library" to "it made" and dropped "erasing is best effort"; both were put back, since the session zeroes the bytes the library returns (`recovery-session.ts`) |
| The editor and the link visitor page take no part in recovery-key trust | Adds that both do not replace an issued entry and open it by the device's pin only. Intended |
| Nothing changes on a portal without a recovery key | Adds the one exception, the tab of the organization key for the owner of a self-hosted portal. Intended |
| Recovery-key change dialog | Settled by a record of a confirmed key only. Intended, as for the record |
| SDK shows nothing about the recovery key | Adds the trust of an issued file to what belongs to the client, and the second wordings to every text that has one (`Common:GhostStateDetected` among them), instead of the texts that name the type of encryption. Intended: group 6 |
| No administrative recovery endpoints | "Stored for another recipient" became "stored for a user or a link", and a recovery administrator is given the entries of the recovery key; "Recovery requested" no longer says no such route exists. Intended: the routes of group 5 |

## Full private-room runs (task 7.1)

Run on 2026-12-17 at `b6c7910d71e`, with the settings mock carrying no
recovery key, no spec edited and no screenshot regenerated:

- client, `tests-dev` under Docker, every spec matching `private-room` and
  `organization-key`: 218 of 220 passed in 9.7 minutes; the two that failed,
  "Link handed out before the change" and "Link of a private item" of
  `private-room-external-links.spec.ts`, passed with the file alone (16 of
  16). The branch does not touch the page of a link visitor;
- SDK, `tests-local` on an image built from this commit,
  `__tests__/e2e/private`: 57 passed, 7 skipped by the specs themselves.
  `tests-dev` of the SDK runs out of the Node heap while it builds Next.js
  in the container on this machine, so the image was used instead.

## Stand runs (tasks 7.2 and 7.4)

Run on 2026-12-17 on the joint stand: the client of this branch at
`4f70ba01002` (dev servers), the server at `644128ad00`, Document Server
10.0.5.14 with the encryption library. One portal, with an active recovery
key made in the settings page for this run; the owner and one user, each
with a personal key.

Recovery of one user, files of a text kind:

- the owner made a private room and uploaded two files; the coverage
  answered 3 files, 0 uncovered; the owner invited the user as Viewer, and
  `privacyroom/{roomId}/access/missing` answered an empty list;
- the user unlocked, saw the names, the notice of the first sight and the
  question for the existing files, and allowed it; the decrypted download
  had the length of the plain text;
- the user reset the key and made a new one; the room showed the names
  undecrypted and the notice that an administrator has to return access;
- the owner ran Restore access from the list of members, compared the
  fingerprint and typed the 24 words: "Files returned: 2 of 2". No storage
  of the origin (local, session, IndexedDB) held a word afterwards;
- the user unlocked with the new key and saw both names; the notice was
  gone.

Editor (task 7.4, first part):

- the owner created a document in the room, typed a line and saved it;
  the coverage stayed full (5 of 5);
- the user, made Editor, reset the key again and was recovered: "Files
  returned: 3 of 3";
- the user opened the document straight in the editor on the device that
  holds the pin: the owner's line was there, the editor showed nothing about
  the recovery key; a second line was typed and saved ("All changes saved"),
  and the document opened again with both lines. The editor sent no write
  to the server, only reads of `privacyroom/keys`;
- with the pin record of the recovery key removed from the device store,
  the same document did not open: the editor refused the issued entry with
  `OrganizationKeyNotTrustedError` and showed its generic error page. The
  record was put back afterwards.

Second run on 2026-12-17, on a portal made anew for it: the client of this
branch at `8dd66605c49` and the client of `release/v4.1.0` at
`9a8c2d9d4fc` (dev servers of a second worktree), switched between the
steps on the same stand; the server and the Document Server as above. One
private room, the owner, the user Bob as Viewer and, from step 4, a third
user.

1. Branch client, no recovery key on the portal: the owner made a
   personal key and a room; the room and the profile showed no text or
   dialog of the recovery key, and no page sent a request to a
   `recoveryKey` route. A document was
   made, typed, saved and opened again in the editor (task 7.4, third
   part).
2. Released client, no recovery key: Bob made a key; the owner uploaded
   two files, invited Bob and made an external link; Bob saw the names and
   opened a document in the viewer. After Bob reset his key, a new upload
   was wrapped for his new key once the owner trusted it; the two older
   files were not wrapped again, as `privacyroom/{roomId}/access/missing`
   counts any entry of the member, whatever its key (the same in
   `release/v4.1.0`; the server changes that route in stage 3b).
3. Branch client: the owner made the recovery key in the settings page
   (four words and the password); the owner and Bob saw the notice and the
   question for the existing files with the same fingerprint and allowed
   it (`PUT privacyroom/recoveryKey/pin`). Bob saw the name of the file
   uploaded after his reset, and the notice that an administrator has to
   return access to the three files of his deleted key.
4. Released client, with the recovery key: Bob saw the room as before,
   with the old notice and no request to a `recoveryKey` route. The owner
   uploaded a file, made a link on it, and invited a third user, who first
   made a personal key in this client; the invitation wrote entries for
   all five files. All answers were 200 or 201. The file uploaded here had
   no entry for the recovery key (coverage 5 files, 1 uncovered), and the
   writes of this client left the recovery entries of the others in place.
5. Branch client: the owner opened the room and the pass wrote the
   missing recovery entry (`privacyroom/{roomId}/recoveryKey/missing`,
   then `PUT files/access`); the room left the coverage list. Bob deleted
   his key (the dialog named the administrator who returns access) and
   made a new one: five files waited for an administrator. The owner ran
   Restore access: "Files returned: 5 of 5", the file of step 4 included;
   no storage of the origin held a word afterwards.
6. Released client on the returned files: Bob unlocked and the five names
   stayed undecrypted, with `Common:GhostStateDetected`. The returned
   entries name the recovery key as their sender, which this client does
   not know (see "Migration Plan"). On the branch client the same files
   opened by the pin and the rewriter sent its requests
   (`files/access/own`, `PUT files/access`, both 200), yet the entries
   still named the recovery key as their sender afterwards, and the
   released client still did not open them. Bob is a Viewer; the answer
   of that write was not read, so whether the server refused the items
   (decision 7) is not confirmed by this run.

Not run: the released client on a returned entry that the branch client
rewrote for a member who may write entries.
