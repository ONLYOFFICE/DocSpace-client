# Design

## Context

See proposal.md for the motivation and the scope. No stashed design document
covers a recovery key of the portal: `FORMAT.md` (v2) describes the version 2
wrap this change leaves alone, and `V1_RELEASE_PROGRESS.md` item #55 is the
abandoned model of `private-rooms-admin-recovery`. The decisions below are
taken anew.

The plan, the coordination page and the draft of the stage-1 contract are
kept outside the repository by the owner of the plan. Stage 1 covers the
plan's client tasks on the wrap format, the creation of the key at the
service level, the inventory of other producers and this change. The server
team works under the same change name on the branch
`feature/private-rooms-organization-key` of `../server`.

### Client as it is

Read through CodeGraph on 2026-12-11, branch
`feature/private-rooms-organization-key` at `5180edf9f2c`.

- A file-key wrap is one blob of 102 bytes: magic, version 2, suite, the
  encapsulated key, the sender's user id, the ciphertext. Made and opened in
  `packages/shared/services/encryption/hpke.ts` in HPKE authenticated mode,
  with the label `docspace-dek-wrap-v2` and the sender id, the recipient id
  and the file id in the key schedule. The same two internal functions serve
  the wrapped secret of an external link, under another label and the id of
  the link (`link-key.ts`, `private-links.ts`).
- One size constant and one version constant guard the making, the opening
  and the inspection of a blob. The inspection is called from
  `room-file-access.ts`, `link-key.ts`, `private-links.ts` and the library
  entry.
- The 24 words of a personal recovery phrase are generated and validated in
  `recovery.ts`: 256 random bits and one checksum byte over the BIP-39 word
  list. `identity.ts` uses the words, with Argon2id and a random salt kept in
  the envelope, to seal the personal key. Nothing derives a key pair from
  words.
- The unlocked personal key lives in the in-memory slot of
  `secret-storage.ts`, in the remembered-device record
  (`device-unlock-store.ts`) and in the passkey record (`passkey-unlock.ts`).
- The files settings are loaded by the client store
  (`packages/client/src/store/FilesSettingsStore.ts`), by the SDK
  (`packages/sdk/src/api/files`), by the editor
  (`packages/doceditor/src/utils/actions.ts`) and by the management app. The
  type `TFilesSettings` holds `privateRoomLinks`, and the client store follows
  the socket event `s:change-private-room-links-settings`.
- A file-key write is `setFileEncryptionKeys` in
  `packages/shared/api/files/index.ts`; it returns `skippedUserIds`.
- The library built for the Document Server (`lib-entry.ts`) exports the
  version 2 wrap functions, the inspection and the version constant.

### Server as it is

`../server`, branch `feature/private-rooms-organization-key` at `3d2d3854dd`
(2026-12-11), read through CodeGraph that day. The branch holds no commit of
its own yet: it is `release/v4.1.0`.

- Files settings: `SettingsController.GetFilesSettings`
  (`products/ASC.Files/Server/Api/SettingsController.cs`),
  `GET api/2.0/files/settings`, answers `FilesSettingsDto`
  (`products/ASC.Files/Server/ApiModels/ResponseDto/FilesSettingsDto.cs`)
  built by `FilesSettingsDtoConverter.Get`. The action is open to a caller
  with a session or with the key of an external link. The DTO holds
  `PrivateRoomLinks` and nothing about a recovery key.
- The change of `PrivateRoomLinks` is sent by
  `QuotaSocketManager.ChangePrivateRoomLinksSettingsAsync`
  (`common/ASC.Core.Common/Quota/QuotaSocketManager.cs`) and emitted as
  `s:change-private-room-links-settings` with `{ enabled }`
  (`common/ASC.Socket.IO/app/hubs/files.js`).
- File-key write: `FilesController<T>.SetEncryptionInfoAsync`
  (`products/ASC.Files/Server/Api/FilesController.cs`),
  `PUT api/2.0/files/{fileId}/access`, body a list of `AccessRequestKeyDto`
  (`UserId`, `PublicKeyId`, `PrivateKeyEnc`;
  `products/ASC.Files/Server/ApiModels/RequestDto/AccessRequestDto.cs`),
  answer `FileKeysWrittenDto` with the one field `SkippedUserIds`
  (`products/ASC.Files/Core/ApiModels/ResponseDto/FileKeysWrittenDto.cs`).
- `FileStorageService.SetEncryptionInfoAsync`
  (`products/ASC.Files/Core/Core/FileStorageService.cs`) demands that the
  caller reads the file and can create in its parent room, which is private;
  accepts a recipient who reads the file or is a working link that covers it;
  reports the others as skipped; stores through `FileDao.SetFileKey` and
  sends `MessageAction.FileKeysSet` when anything was stored.
- `FileDao.SetFileKey`
  (`products/ASC.Files/Core/Core/Dao/TeamlabDao/FileDao.cs`) replaces the
  entries of the listed recipients in one transaction. The row is
  `DbFileKeys` with the key (portal, file, recipient id)
  (`products/ASC.Files/Core/Core/EF/DbFileKeys.cs`); the third-party
  providers store nothing.
- File-key read: `FilesController<T>.GetEncryptionInfoAsync`,
  `GET api/2.0/files/{fileId}/access`, the caller's rows only.
- `PrivacyRoomControllerCommon`
  (`products/ASC.Files/Server/Api/PrivacyRoomController.cs`, route prefix
  `privacyroom`) holds the routes of a user's own keys (`POST`, `PUT`, `GET
  keys`, `DELETE keys/{id}`) and of a room (`GET {roomId}/access`,
  `access/candidates`, `access/missing`).
- Not on the branch: a recovery key in any settings record, a route
  `privacyroom/recovery-key`, a second field of `FileKeysWrittenDto`, a
  batch write or a batch read of file keys, a socket event for a recovery
  key. `../server/openspec/changes` holds no change of this name yet.

### Contract asked of the server (planned, not in code)

Taken from the draft of 2026-12-11. Names are the draft's and are not
agreed. The `server-contract` delta states the behaviour without the names,
so a renaming does not touch it.

| Subject | Draft | Extends |
|---|---|---|
| Key in the files settings | optional `recoveryKey: { id, publicKey, state, disableAt }`, `state` is `active` or `disabling`; absent without a key | `FilesSettingsDto` |
| Creation | `POST api/2.0/privacyroom/recovery-key`, body `{ publicKey }`, 201 with `recoveryKey`; 409, 403, 400 | `PrivacyRoomControllerCommon` |
| Announcement | socket event `s:change-recovery-key` with the key's `id` and `state` only; the page reads the files settings again | `QuotaSocketManager` |
| Entry for the key | `userId` and `publicKeyId` both `recoveryKey.id`; version 3, 102 bytes; stored only when absent | `FileStorageService.SetEncryptionInfoAsync` |
| Answer of the write | `alreadyWrittenUserIds` next to `skippedUserIds` | `FileKeysWrittenDto` |
| Batch write | `PUT api/2.0/files/access`, `[{ fileId, keys }]` → `[{ fileId, skippedUserIds, alreadyWrittenUserIds, error }]` | the write above |
| Batch read | `POST api/2.0/files/access/own`, `{ fileIds }` → `[{ fileId, fileKeys }]` | `GetEncryptionInfoAsync` |

All new addresses start with `api/2.0/files/` or `api/2.0/privacyroom/`,
which the nginx of `../buildtools` already routes to the files service, so
that repository is not touched.

## Goals / Non-Goals

**Goals:**

- A wrap for the recovery key that opens without any key of its maker.
- A recovery key whose private half is never stored anywhere, in the browser
  or on the server.
- Version 2 wraps, link secrets and the Document Server library byte for byte
  as they are.
- Client code that names a server shape is written only against the server's
  code.

**Non-Goals:**

- Deciding whether a browser trusts the recovery key the settings carry.
  Stage 1 reads it and wraps nothing for it.
- Any interface. The functions of stage 1 have no caller in the product until
  the settings page of a later stage.
- Choosing the storage, the route names or the error shapes for the backend
  team.

## Decisions

1. **Version 3 is a second format next to version 2, not a replacement.**
   The constants of version 2 keep their names and values. Version 3 gets a
   version constant, a label and a pair of functions of its own; the shared
   parts (header, sizes, key import) are reused. Alternative: one function
   with a mode switch. Rejected: a caller could then ask for a member wrap
   without a sender by passing the wrong argument.
2. **Layout and binding of version 3.** Magic `HPKE`, version `0x03`, suite
   `0x01`, encapsulated key (32), the maker's user id (16), ciphertext (48):
   102 bytes. HPKE base mode. The info is the label
   `docspace-dek-wrap-recovery-v3`, the byte `0x01` that follows the label in
   version 2, the id of the recovery key (16) and the file id as 8 bytes: the
   info of version 2 without its sender id. The maker's id is not part of the info: it is a hint, and a
   base-mode wrap cannot prove its maker whatever is bound. The size check
   becomes a lookup by version; both versions give 102 today. The server is
   asked to check the length and the version byte only. Alternative: drop the
   16 bytes of the maker. Rejected: the size would differ from version 2, and
   the later audit of recoveries wants the hint.
3. **Key derivation, proposed and not yet approved.** The 24 words are
   validated and turned back into their 32 bytes of entropy; HKDF-SHA256 over
   that entropy with an empty salt and the info `docspace-recovery-key-v1`
   gives 32 bytes; `DeriveKeyPair` of DHKEM(X25519, HKDF-SHA256) (RFC 9180,
   7.1.3) turns them into the key pair. The HPKE library already in the
   bundle has `deriveKeyPair`. No password hash: the input is 256 random
   bits, and a slow hash would need a salt that has nowhere to live. No
   server value enters the derivation: the id of the key is assigned after
   the public key is sent. Alternatives: the entropy as the private scalar
   (no label, so the same words would give the same key in any other use);
   Argon2id over the words with a fixed salt, as the personal recovery slot
   does with a random one (binds the key to the text form of the words and
   costs seconds for no gain); the BIP-39 seed (brings the optional BIP-39
   passphrase into a scheme that must have none). The scheme is frozen by the
   first key created with it, so the review of task 3.1 comes before task
   3.2, and the known-answer vector of the spec is recorded only after it.
   The review also confirms decision 2.
4. **Three service functions, no state.** Generate a secret; register a key
   from a secret (derive, send the public half, return the id and the
   fingerprint); check a secret against the published key. Each derives the
   key inside one call and erases the private bytes and its copy of the words
   in a `finally`. None of them imports the secret storage, the device unlock
   store or the passkey module. They live in a new module under
   `packages/shared/services/encryption` and are not re-exported from
   `lib-entry.ts`. The check takes the published key as an argument and sends
   nothing. Alternative: a slot for the recovery key next to the personal
   one. Rejected: it would give the key a lifetime beyond the operation.
5. **The check of the secret compares public keys only.** The plan also asks
   to open one stored wrap. Stage 1 cannot: no client writes a wrap for the
   recovery key yet, and no route hands one out. That half of the check
   belongs to the stage that adds those routes.
6. **The recovery key is read where the settings are already read.** The
   optional field is added to `TFilesSettings`; the client store keeps it and
   replaces it on the socket event, as it does for `privateRoomLinks`. The
   SDK, the editor and the management app get the type and no code: they need
   the key only when they wrap for it. A key whose state is not `active`, or
   whose public key is not 32 bytes, is kept for display and never reported
   as usable, so that a state added later is not mistaken for an active key.
7. **The server-contract delta states the behaviour asked.** MODIFIED where
   the main spec has a requirement on the subject, ADDED otherwise, as in
   `private-rooms-server-followups` (its decision 2). The main spec keeps
   describing the server as it is until the work lands; task 4.1 revises the
   delta to what landed before any mock or type is written.
8. **Nothing changes without a recovery key, and how it is checked.** The
   only new input is an optional field of an answer the client already
   reads. A unit test records the requests of an upload with and without the
   field and expects the same list; the existing private-room E2E suites of
   the client and the SDK run with the settings mock unchanged and must need
   no edit of a spec or a screenshot.
9. **`private-rooms-admin-recovery` is deleted, not archived.** It had 0 of
   19 tasks done, nothing of it was built, and its deltas describe a model
   that is not wanted. An archive would merge them into the main specs.

## Risks / Trade-offs

- [The derivation scheme is found wanting after a key exists] → Task 3.1
  blocks task 3.2, the scheme carries a version in its label, and no
  interface can create a key in stage 1.
- [The server lands other names or shapes than the draft] → The delta avoids
  the names; the tasks of group 4 start by reading the branch through CodeGraph and
  revise the delta, design.md and tasks.md first.
- [A version 3 blob reaches a place that expects version 2] → Every opener
  checks the version before decryption; scenarios cover the member wrap and
  the link secret.
- [`private-rooms-server-hardening` also carries MODIFIED deltas of "File
  access entries write" and "No administrative recovery endpoints"] → Its
  text is already what the main spec holds. Archive it before this change,
  or its archive puts the old text back; task 5.3 compares the main spec with
  both deltas.
- [Open changes still name `private-rooms-admin-recovery`] → Listed in
  proposal.md, decision 3; task 1.2.
- [Stage 1 ships functions nothing in the product calls] → Accepted: the
  unit tests are their callers until the later stages.

## Migration Plan

Nothing is migrated. No stored file, key or wrap changes, and a portal has
no recovery key until a later stage offers the creation. Rolling back is
removing the code: no data depends on it.

## Other producers of file-key wraps

Result of task 1.3, to be filled in by it. One entry per producer: where it
was looked at, whether it writes file-key entries, in which format, and
whether work is needed, with an owner for any that is.

- Desktop application: not looked at yet. Starting points in this
  repository: `packages/shared/utils/desktop.ts`,
  `packages/doceditor/src/utils/initDesktop.ts`.
- Mobile applications (iOS, Android): not looked at yet.
- Document Server and its crypto library (`lib-entry.ts`): not looked at
  yet for this purpose.
- Other callers of the public API (plugins, embedding hosts of the SDK):
  not looked at yet.

## Open Questions

Each is settled with the backend team or the owner of the plan before the
task that depends on it; none changes the tasks that can start today.

1. The names `recoveryKey`, `recovery-key`, `alreadyWrittenUserIds` and
   `s:change-recovery-key`.
2. What the server does with an entry for the recovery key that is not a
   version 3 wrap: refuse the whole request or leave that entry out. The
   delta says only that no such entry is stored.
3. Whether every user gets `disableAt`, or the state only. Stage 1 does not
   use it.
4. The limit of files in a batch and the shape of the refusal of one file in
   the batch answer.
5. Whether the files settings answer of a visitor of an external link, which
   the same action serves, leaves the recovery key out, as the delta asks.
6. Which audit event, if any, a stored entry for the recovery key writes in
   stage 1. If it differs from the event of a member's entry, the main
   requirement "Audit log scope for private rooms" needs a MODIFIED delta
   here; task 4.1 decides it from the code.
7. Whether the announcement of a change reaches the pages over the same
   socket room as the links setting does.
8. Whether the recovery of a later stage wants the maker's id of a version 3
   wrap bound into the key schedule after all (decision 2). To be answered
   in the review of task 3.1, before any version 3 wrap is stored.
