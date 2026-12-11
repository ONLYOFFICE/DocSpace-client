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

### Server as it landed (task 4.1)

`../server` at `18dce7ddf5` (2026-12-11), read through CodeGraph and in the
source of the commits `eaf8b499a3`, `8e982f1eb7` and `62f1713e05`. The
shapes are on the branch; their logic is not: the server's tasks of groups
2 to 4 fill them in.

| Subject | In code |
|---|---|
| Key in the files settings | `FilesSettingsDto.RecoveryKey`, type `RecoveryKeyDto { Id: Guid, PublicKey: string, State: RecoveryKeyState }` (`products/ASC.Files/Server/ApiModels/ResponseDto/RecoveryKeyDto.cs`). `RecoveryKeyState` serialises as the string `"active"`, its only value. No date field. Never set yet; the API omits null properties (`DynamicIgnoreResolver`, `WhenWritingNull`), so the field is absent |
| Creation | `PrivacyRoomControllerCommon.CreateRecoveryKey`, `POST api/2.0/privacyroom/recoveryKey` (camelCase, not the draft's `recovery-key`), body `CreateRecoveryKeyRequestDto { PublicKey }`, 201 with `RecoveryKeyDto`; documented 400 (missing, not canonical base64, not 32 bytes), 403 (not the owner, not self-hosted), 409 (key exists). Today: 403 when not self-hosted, else 201 with `Guid.Empty` and nothing stored |
| Announcement | `QuotaSocketManager.ChangeRecoveryKeyAsync(id, state)` posts `change-recovery-key`; `common/ASC.Socket.IO/app/hubs/files.js` emits `s:change-recovery-key` with `{ id, state }` to the room `{tenant}-quota`, the room of `s:change-private-room-links-settings`. Not called yet |
| Answer of the write | `FileKeysWrittenDto.AlreadyWrittenUserIds: List<Guid>`, next to `SkippedUserIds`; `FilesController<T>.SetEncryptionInfoAsync` answers `[]` for it |
| Batch write | `FilesControllerCommon.SetEncryptionInfoBatch`, `PUT api/2.0/files/access`, body `List<SetEncryptionInfoBatchItemRequestDto { FileId: int, Keys }>`, answer `FileKeysBatchWrittenDto { FileId, SkippedUserIds, AlreadyWrittenUserIds, Error? }`; documented 400 over 200 items, a file named twice or a non-numeric id, `[]` for `[]`. Today: 403 when not self-hosted, else `[]` |
| Batch read | `FilesControllerCommon.GetOwnEncryptionInfoBatch`, `POST api/2.0/files/access/own`, body `GetOwnEncryptionInfoBatchRequestDto { FileIds: List<int> }`, answer `OwnFileKeysBatchDto { FileId, FileKeys?, Error? }`, `FileKeys` in the shape of `FileKeysDto`; a file named twice gets one item; documented 400 as the write. Today: 403 when not self-hosted, else `[]` |
| Refusal of an item | `FileKeysBatchErrorDto { StatusCode: int, Message: string }` (`products/ASC.Files/Server/ApiModels/ResponseDto/FileKeysBatchDto.cs`) |

The logic of the creation and of the settings field landed at
`1863179365` (`406da17c0d`, `a29f4f6308`, `8a34f55644`), read in the
source: `RecoveryKeyManager.CreateAsync` answers 403 on SaaS and to anybody
but the portal owner, then 400 unless `publicKey` is canonical base64 of
exactly 32 bytes (`IsCanonicalBase64Of`), then 409 while the portal has a
key, under a lock; it issues a random id that no user, group, share, link
or file-key row holds, records `RecoveryKeyCreated` and sends
`s:change-recovery-key`. `FilesSettingsDtoConverter` reports the key to a
signed-in caller only. Another instance of the files service may serve the
settings without a new key for up to 5 minutes, its settings cache; a page
that reads the settings again on the announcement can get the old answer
from such an instance. Stage 1 makes no wrap on the strength of the key, so
this matters first to the stage that does.

The write for the recovery key landed at `40671cb406` (`ad333da3a1`,
`3321804f7e`, `36b6362c57`), read in the source:
`FileStorageService.SetEncryptionInfoAsync` keeps its checks of the caller
(file, read, private room, create right), then takes out the entries for
the active recovery key; each must pass `RecoveryKeyManager.IsWrapOf`
(canonical base64 of 102 bytes, byte 4 equal to 3, the caller's id at bytes
38 to 53 in the byte order of the UUID's text form), or the whole request
answers 400 before anything is stored. The members' entries are stored as
before, with `FileKeysSet` naming them only; the last entry for the key is
then inserted through `FileDao.AddFileKeyIfAbsentAsync`, and a duplicate
row puts the key's id in `alreadyWrittenUserIds`. A stored entry records
`RecoveryKeyWrapsStored` once (`FilesController<T>.SetEncryptionInfoAsync`).
Without an active key the id is checked as any recipient and skipped. The
batch item's request schema is renamed `SetEncryptionInfoBatchItemRequest`;
its JSON is unchanged.

The batch routes got their logic in `d219d14ea1` and `6459886f51`, read
in the source at `c44e9b52c4` of the local server branch before its push;
pushed unchanged, the branch at `c6fb771901` (2026-12-11), whose last
commit changes the server's `tasks.md` only. The mocks and the delta of
this change match the server at that commit. The hand-over fixes of
`33150ac112` (2026-12-11) change no shape: a refused file of a batch now
answers the status code and text the call for one file answers
(`ApiRefusal.Of`: "Access denied" for a missing right, "The required file
was not found" for a missing file), the batch read checks the files in one
pass (`FileStorageService.GetOwnFileKeysOfFilesAsync`), and the audit record
of a batch is written even when a later file fails the call. The mocks
mirror the texts.
`SetEncryptionInfoBatch` answers 403 on SaaS, then 400 for the whole call
when the list is missing, has more than 200 items (`BatchLimit`), an empty
item or a file named twice; it sends each file through
`FileStorageService.SetEncryptionInfoAsync` and turns a refusal into the
item's `error` (`ArgumentException` 400, `SecurityException` and
`InvalidOperationException` 403) with both lists empty, and records one
`RecoveryKeyWrapsStored` for the call. `GetOwnEncryptionInfoBatch` answers
403 on SaaS, then 400 without `fileIds` or with more than 200 distinct ids,
counts a repeated id once, and gives per file the caller's rows
(`FileStorageService.GetOwnFileKeysAsync`) or the refusal in `error`.

Every requirement of the `server-contract` delta traced to its symbol:
"The files settings carry the recovery key of the portal" to
`FilesSettingsDto.RecoveryKey`; "The portal owner creates the recovery key
from its public half" and "Recovery key registered" to
`PrivacyRoomControllerCommon.CreateRecoveryKey`; "A change of the recovery
key is announced to open pages" to `QuotaSocketManager.ChangeRecoveryKeyAsync`;
"The entry of the recovery key is written once per file" and "File access
entries write" to `FilesController<T>.SetEncryptionInfoAsync` with
`FileKeysWrittenDto.AlreadyWrittenUserIds`; "File keys of several files are
written in one request" to `FilesControllerCommon.SetEncryptionInfoBatch`;
"The caller's own file keys of several files are read in one request" to
`FilesControllerCommon.GetOwnEncryptionInfoBatch`; "The recovery key is not
listed among the recipients of a room or a file" to the unchanged
`PrivacyRoomControllerCommon` room actions and
`SecurityController<T>.GetEncryptionAccess` (`file/{fileId}/publickeys`). Where the code is a shape without logic, the behaviour
of the requirement is the server's decision of the same date
(`../server/openspec/changes/private-rooms-recovery-key-recipient/design.md`,
decisions 4, 5, 8 and 9) until its logic lands.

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
   102 bytes, sent in the base64 of version 2. HPKE `mode_base` (0x00), no
   PSK, KEM 0x0020 / KDF 0x0001 / AEAD 0x0002, which is what suite byte
   `0x01` stands for. The info is, in this order: the ASCII label
   `docspace-dek-wrap-v3` (20 bytes, no terminator, no length prefix), the
   byte `0x01` that follows the label in version 2, the maker's user id
   (16), the id of the recovery key (16), the file id as an unsigned 64-bit
   big-endian integer greater than 0. That is 61 bytes, the info of version
   2 under another label, inside the 64 bytes RFC 9180 (7.2.1) recommends.
   Every id is 16 bytes in the order of the UUID's text form, as
   `uuidToBytes` gives them, not the mixed order of a .NET
   `Guid.ToByteArray()`. The AAD is empty; one seal, sequence number 0; the
   ciphertext is the 32-byte file key and the 16-byte tag. The maker's id
   is bound so that nobody who lacks the file key can alter it in a stored
   wrap. It is still no proof of the maker: in base mode whoever knows the
   file key can name anyone (this answers the former open question 8).
   Opening takes the maker's id from the blob, and the ids of the key and
   of the file from the caller. Version 3 gets functions of its own with
   their own version check; the shared size constant and `inspectWrap` stay
   as they are, since both ship in the library built for the Document
   Server. The server is asked to check the length and the version byte
   only. Alternatives: drop the 16 bytes of the maker (the size would
   differ from version 2, and the later audit of recoveries wants the
   hint); a table of sizes by version (it changes the order of the checks
   in code that ships in the Document Server library, for no gain while
   both sizes are 102); the label `docspace-dek-wrap-recovery-v3` of the
   first draft (with the maker bound the info would be 70 bytes).
3. **Key derivation, from published standards only.** The typed words are
   normalised as `normalizeMnemonic` does today (NFKD, trim, lower case,
   split on white space), validated, and turned back into the 32 bytes of
   BIP-39 entropy, not the BIP-39 seed; the bits of the first word are the
   high bits of byte 0. HKDF-SHA256, Extract then Expand (RFC 5869, section
   2), takes that entropy as IKM, a salt of zero length, the 24 ASCII bytes
   `docspace-recovery-key-v1` as info (no terminator, no length prefix) and
   L = 32. Those 32 bytes are the `ikm` of `DeriveKeyPair` of DHKEM(X25519,
   HKDF-SHA256), KEM 0x0020 (RFC 9180, 7.1.3); the key pair is its output
   as it is. In the installed library `deriveKeyPair` works on the KEM
   object (`DhkemX25519HkdfSha256`, or the `kem` of the suite), not on the
   bare `X25519` primitive the code builds today, which refuses the call.
   Turning words back into entropy is new code: `validateMnemonic` computes
   the entropy and discards it, so one function is taken out of it and
   `validateMnemonic` becomes a wrapper over that function. The HKDF step
   repeats what `DeriveKeyPair` does inside and is kept: `DeriveKeyPair`
   has no place for a label of ours, and RFC 9180 (9.2.3) forbids using its
   `ikm` anywhere else. No password hash: the input is 256 random bits, and
   a slow hash would need a salt that has nowhere to live. No server value
   enters the derivation: the id of the key is assigned after the public
   key is sent, and a value of the server adds nothing against the server.
   Alternatives: the entropy as the private scalar (no label); Argon2id
   over the words with a fixed salt, as the personal recovery slot does
   with a random one (binds the key to the text form of the words and costs
   seconds for no gain); the BIP-39 seed (brings the optional BIP-39
   passphrase into a scheme that must have none). Every primitive is a
   published standard; the composition and the labels are ours and are what
   the reviews examine. The tests pin each step to its standard: the
   24-word entries of the BIP-39 vectors (`vectors.json` of
   trezor/python-mnemonic) for words and entropy, RFC 5869 A.1 to A.3 for
   HKDF-SHA256, RFC 9180 A.1.1 (`ikmR` to `skRm` and `pkRm`, `ikmE` to
   `skEm` and `pkEm`) for `DeriveKeyPair`, and the entry kem 32 / kdf 1 /
   aead 2 / mode 0 of the CFRG `test-vectors.json` for a base-mode wrap of
   this suite. The whole chain is pinned to one recorded known answer,
   compared on the public key. The review ran the chain on the installed
   libraries: the words of 32 bytes `0x7f` (`legal winner thank year wave
   sausage worth useful` three times, the last word `title`) gave the
   public key
   `71b695224c645ca02105db6fb8d1e382b2fc0c12763c0909366045f432e5e314`;
   task 3.2 confirms it before recording it. The scheme is version 1, named
   in its label. A later version means a new recovery key: the portal
   changes its key as a later stage of the plan provides, and the check of
   a secret tries every version the client knows. A key made with a scheme
   found wanting protected its files less well until it was changed; that
   is why the internal review comes before any code of version 3 or of the
   derivation, and why the outside review is a condition of general
   availability (`private-rooms-release-gate`, task 1.8).
4. **Two service functions, no state.** Create a key: generate the words,
   derive the pair, send the public half, and return the words, the id and
   the fingerprint once. Check a secret: take typed words and compare. No
   function creates a key from words a caller supplies, so that a person's
   own recovery phrase, the words of another portal or of a test stand
   cannot become the key of a portal; the same words give the same key
   everywhere, and one secret belongs to one portal. Neither function
   needs the private half in this stage: creation takes the public key from
   the derived pair and zeroes the private one at once. The module holds no
   reference to key material after a call returns and zeroes, in a
   `finally`, every buffer it created or got from the library (the entropy,
   the output of HKDF, the bytes behind the private key object). The words
   are a JavaScript string and cannot be zeroed; the module keeps no
   reference to them. Copies inside the library and the engine are out of
   reach, so erasing is best effort and is specified as such. Words and key
   bytes never enter the text of an error or a log. The module imports
   neither the secret storage, the device unlock store nor the passkey
   module, and its errors live in a module of their own: the library built
   for the Document Server exports everything of `errors.ts`. Alternative:
   three functions with a separate "register from a secret". Rejected by
   the internal review for the reason above.
5. **The check of the secret compares public keys only.** It reports the
   id and the fingerprint of the key it compared with. A match says that
   the words belong to the key this browser was shown; it does not say
   that other users are shown the same key, nor that any wrap exists or
   opens. The plan also asks the check to open a real wrap; in stage 1 the
   client writes none and no route serves one. A control wrap made at
   creation and kept with the key record would let the check prove the id
   and the format as well; it is put to the server team as open question 9.
6. **The recovery key is read where the settings are already read.** The
   optional field is added to `TFilesSettings`; the client store keeps it and
   replaces it on the socket event, as it does for `privateRoomLinks`. The
   SDK, the editor and the management app get the type and no code: they need
   the key only when they wrap for it. A key whose state is not `active`, or
   whose public key is not 32 bytes, is kept for display and never reported
   as active, so that a state added later is not mistaken for an active key.
   Active is no statement of trust: how a browser comes to trust the key is
   the subject of the stage that first wraps for it.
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

- [The derivation scheme is found wanting after a key exists] → The scheme
  uses published standards only and is pinned to their vectors, the internal
  review of task 3.1 comes before task 3.2, the scheme carries a version in
  its label so a new one arrives as a change of the key, no interface can
  create a key in stage 1, and the outside review is a condition of general
  availability.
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

- [An entry for the recovery key is written once and nobody can open it
  before a recovery] → The server is asked to accept it only from the user
  its maker's id names and to record the write (open question 10); the
  holder of the secret verifies coverage in a later stage of the plan; the
  key of a file does not change when a new version of the file is saved
  (`private-rooms-editor-contract`, "no new key wraps"), so an entry
  written once stays the right one.
- [The same words give the same key on any portal] → No function creates a
  key from supplied words (decision 4); one secret belongs to one portal;
  the server is asked later to refuse a public key it has seen as a former
  recovery key (open question 11).
- [Erasing key material in a browser is best effort] → The requirement asks
  for what can be done and tested: no reference kept, the module's buffers
  zeroed, nothing stored, nothing in errors or logs.
- [One long-lived public key receives the key of every covered file] → Known
  and accepted for this design; a change of the key replaces it for new
  wraps only.

## Internal review of 2026-12-11

Task 3.1 asks for at least two reviewers who do not see each other's
findings and one senior developer of the team. Three independent reviews
were made on 2026-12-11, each with its own brief and without sight of the
others: conformance to the standards (RFC 9180, RFC 5869, BIP-39, read in
the original), attacks and misuse, and whether the scheme can be built on
the installed libraries (the chain was run outside the repository and
agreed with the published vectors of BIP-39, RFC 5869 and RFC 9180 A.1.1).
None found a departure from a standard or a way to derive a weak key.
What they asked for, and what was done:

| Finding | Asked by | Done |
|---|---|---|
| Parameters not stated to the byte (HKDF form, lengths, byte orders, AAD, mode) | standards | Decisions 2 and 3 state them |
| Bind the maker's id into the info; keep the info within 64 bytes | all three | Decision 2; label shortened to `docspace-dek-wrap-v3` |
| Keep the HKDF step before `DeriveKeyPair` | standards, attacks | Kept, reason recorded in decision 3 |
| No key from words a caller supplies | attacks | Decision 4, requirement and scenario |
| Erasing as written cannot be done or tested | attacks, build | Requirement rewritten; decision 4 |
| `deriveKeyPair` fails on the object the code uses today | build | Decision 3, task 3.2 |
| Words back to entropy is new code | attacks, build | Decision 3, task 3.2 |
| A size table by version changes shipped library code | build | Decision 2: version 3 has its own functions |
| New error classes would reach the Document Server library | build | Decision 4, task 2.3 compares the whole export list |
| The format is reviewed before it is coded | build | Task 3.1 comes before tasks 2.1 and 3.2 |
| The check of a secret proves less than it seems | attacks | Decision 5, requirement; control wrap as open question 9 |
| "Usable" could be read as "trusted" | attacks | The settings requirement says active, and that no wrap is made on its strength |
| The entry is written once and cannot be verified before a recovery | attacks | Risk recorded; open question 10 to the server team |
| Public keys of low order | standards, attacks | The library refuses them when sealing; a scenario belongs to the stage that writes wraps |

Senior developer's review, 2026-12-11, by the owner of the plan, on the
four decisions as amended above and their consequences:

| Decision | Verdict | Consequence accepted |
|---|---|---|
| 2, version 3 without a sender | accepted | A recovery returns a file and does not confirm who made it |
| 3, derivation, scheme version 1 | accepted | A flaw found later is cured by changing the key on every portal, not by an update |
| 4, creation takes no words | accepted | The same key cannot be set up on another portal; each portal has a secret of its own |
| 5, the check compares public keys | accepted as enough for this stage | No control wrap in this stage; the check proves the words and no wrap |

Task 3.1 is done with this record. Still open: the outside review of
`private-rooms-release-gate` task 1.8. Not verified by the reviews: real
browsers, the build of the Document Server library, the server.

## Migration Plan

Nothing is migrated. No stored file, key or wrap changes, and a portal has
no recovery key until a later stage offers the creation. Rolling back is
removing the code: no data depends on it.

## Other producers of file-key wraps

Result of task 1.3, looked at on 2026-12-11 in the public repositories of
ONLYOFFICE (shallow clones, searched for `files/{fileId}/access`,
`privacyroom`, `HPKE`, `docspace-dek-wrap`, `OnlyofficeCrypto`,
`wrapDEK`, `setEncryptionInfo` and `getsharingkeys`) and in this
repository. A wrap for the recovery key is made by this client only, so a
producer needs work only if it writes file-key entries at all.

- Desktop application: writes no file-key entry. Looked at in
  `desktop-apps` (master `332c190`, develop `9383be1`) and `desktop-sdk`
  (master `ae6cf2a`, develop `fafc5d6`): no hit. Its private-room bridge
  is the older one: it makes a key pair of its own and hands it to the
  page, which stores it as a user key (`setEncryptionKeys`,
  `PUT privacyroom/keys`); for sharing it asks the page for
  `getsharingkeys`, answered with `getEncryptionAccess`
  (`GET privacyroom/access/{fileId}`), and keeps the document password
  inside the document. That route has no action in
  `PrivacyRoomControllerCommon` (`../server` at `fb6cd90664`). No work for
  the recovery key; whether the bridge stays supported is the desktop
  team's question, outside this change.
- Mobile applications: write no file-key entry. Their current code is not
  public (`documents-app-ios` and `documents-app-android` are not public
  repositories; `documents-ios` `56f51e6` and `mobile-projects` `9596260`
  have no hit). Answered on 2026-12-11 by the developer: the mobile
  applications do not support private rooms. No work.
- Document Server and its crypto library: writes no file-key entry. No hit
  in `sdkjs` (master `9d21388`, develop `75a9683`, `feature/crypto`
  `1692eba`), `web-apps`, `server` and `DocumentServer` (master and
  develop); `sdkjs` carries only the older desktop `cryptoMode`. In this
  repository the editor reads its entry and never writes one
  (`useFileEncryptionKeys.ts`), and saving keeps the file key
  (`private-rooms-editor-contract`, contract-v1.md, 5.1). The library of
  `lib-entry.ts` gains nothing of version 3 (task 2.3). No work.
- Other callers of the public API: none known. No hit in
  `docspace-plugins` (`7140941`), `docspace-plugin-sdk` (`2526b5d`),
  `docspace-mcp` (`79900ef`) and `docspace-sdk-js` (`1f722e1`). The write
  is documented for third parties (`set-encryption-info.md` in
  `api.onlyoffice.com`, develop `73e35795d`) and generated into
  `docspace-api-sdk-typescript` (`setEncryptionInfo`), without the wrap
  format. The SDK of this repository writes entries through the shared
  services of `packages/shared/services/private-room`, so it follows this
  change. No work in this stage; whether the documentation names the
  recovery-key entry is for the stage that first writes one.

## Comparison with the main spec and server hardening (task 5.3)

Made on 2026-12-11. In `private-rooms/server-contract`, the main
requirements "File access entries write", "No administrative recovery
endpoints" and "Audit log scope for private rooms" are word for word the
MODIFIED deltas of `private-rooms-server-hardening`; that change adds
nothing to them any more. This change differs from both:

- "File access entries write": the answer also names the ids whose stored
  entry was kept; two scenarios are added ("Write that names members and
  links only", "Write that names the recovery key"); the five scenarios of
  the main spec are unchanged.
- "No administrative recovery endpoints": the text no longer forbids every
  recovery endpoint but one that gives an administrator a user's private
  key, a file key or another recipient's wrap, and the registration of a
  recovery public key is named as no such endpoint; the scenario "Recovery
  key registered" is added.
- "Audit log scope for private rooms": the recovery key is left out of the
  recipients of a file-key write event and gets two events of its own; the
  scenario "Access entries written" is narrowed to users and links, and two
  scenarios are added.

So `private-rooms-server-hardening` is archived first, as decided, and
this change after it; archived in the other order, its MODIFIED text would
put the old wording back. Its RENAMED section names `No recovery or
offboarding endpoints` as the old name, which the main spec no longer
holds; whoever archives it drops that section first.

## Checks before the archive

- Task 5.1, 2026-12-11, branch at `69d58d2940a` plus OpenSpec edits: the
  private-room E2E suites under Docker, images built from that tree, the
  files settings mock without a recovery key. Client
  (`private-room*`, `private-rooms*`, `keys-management*`,
  `encrypted-file-ui`): 263 passed. SDK (`__tests__/e2e/private`): 54
  passed, 7 skipped, the seven `test.fixme` cases of its specs. No spec was
  edited and no screenshot regenerated.
- Task 5.4, 2026-12-11, branch at `adf3f772085`: `pnpm test:pre-push:no-cache`
  green (common, openspec, and tsc, lint and unit tests of the six packages
  with the Nx cache skipped), and `openspec validate --all --strict` 65 of
  65 valid.
- Task 5.2, 2026-12-11: the client of `release/v4.1.0` at `cc88316a963`,
  without this change, against `../server` built from its working tree at
  23:48, when the branch stood at `c6fb771901` and the fixes of
  `33150ac112` (committed at 23:53) may already have been in the tree, run
  as the CE
  `frontend-dev` profile with `files:docservice:encryption-assume-supported`
  set, since the Document Server of the stand (10.0.0.169) has no crypto
  library and no private room could be created otherwise; encrypted editing
  was therefore not checked. The portal owner created the personal key in
  that client; a second user was given a key through the API. In one room
  before the recovery key existed and in another after the owner created it
  through `POST privacyroom/recoveryKey`: two files uploaded (session,
  chunk, finalisation, file-key writes answered 200) with their names
  decrypted in the list; the image opened in the viewer from its decrypted
  bytes; the invited user got entries on both files from the re-wrap, and
  the missing-keys report was empty after it; a link with a password got
  entries on both files. With the key present, the files settings carried
  it, the page loaded as before, every file-key write named the uploader,
  the member and the link only, and its answer carried an empty
  `alreadyWrittenUserIds`, which that client ignores. Nothing differed from
  the room made before the key.

## Open Questions

Each is settled with the backend team or the owner of the plan before the
task that depends on it; none changes the tasks that can start today.

1. Answered on 2026-12-11 from the code: `recoveryKey`,
   `alreadyWrittenUserIds` and `s:change-recovery-key` as drafted; the
   route is `privacyroom/recoveryKey`, camelCase as the server's routes are.
2. Answered on 2026-12-11 by the server's decision 8: an entry for the
   recovery key that is not a version 3 wrap of 102 bytes, or whose maker's
   id is not the caller's, refuses the whole request with 400; in a batch,
   the file's item gets `error` 400. Logic not landed yet.
3. Answered on 2026-12-11 from the code: `state` only, no date field, in
   stage 1.
4. Answered on 2026-12-11 from the code: 200 files; the refusal of an item
   is `error` with `statusCode` and `message`; an empty list answers an
   empty list; a file named twice refuses a write and gives one item in a
   read.
5. Answered on 2026-12-11 by the server's decision 4 and the documentation
   of `FilesSettingsDto.RecoveryKey`: a visitor of an external link who has
   not signed in gets no field. Logic not landed yet.
6. Answered on 2026-12-11 by the server's decision 9: the creation of the
   key records `RecoveryKeyCreated`, and a request that stores the entry of
   the recovery key for at least one file records one
   `RecoveryKeyWrapsStored` with the number of files, outside the history of
   the file; the recovery key is left out of the recipients of
   `FileKeysSet`, which a request that stores nothing else does not send.
   Not in code yet. The `server-contract` delta modifies "Audit log scope for
   private rooms" accordingly.
7. Answered on 2026-12-11 from the code: the announcement goes to the room
   `{tenant}-quota`, the room of the links setting.
8. Answered by the internal review of 2026-12-11: the maker's id of a
   version 3 wrap is bound into the key schedule (decision 2). The outside
   review is asked to confirm it.
9. Answered on 2026-12-11 by the senior developer's review: no control wrap
   in this stage. Whether a later stage keeps one with the key record (a
   version 3 wrap of a random key, made at creation, that the check of a
   secret opens) is decided with the stage that verifies wraps.
10. Whether the server refuses an entry for the recovery key whose maker's
    id, bytes 38 to 53 of the blob, is not the id of the caller, and
    whether it records the write in the audit trail in this stage. The
    review asks for both: the entry is written once and nobody can open it
    before a recovery, so who wrote it must be on record.
11. Whether the server refuses a public key equal to a former recovery key
    of the portal; it belongs to the stage that changes the key.
12. Answered on 2026-12-11 by the owner (task 1.2): in the release gate,
    stage 3 of the recovery key, the recovery itself, stands for the
    administrative recovery of the removed change. `private-rooms-release-gate`
    (proposal, criterion 4; task 1.7), `private-rooms-beta-release`
    (release notes) and `private-rooms-server-hardening` (proposal, design,
    tasks 8.1 and 8.2) name it so.
