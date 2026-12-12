# Proposal

## Why

Stage 1 of the recovery key of a self-hosted portal
(`private-rooms-recovery-key-recipient`, archived on 2026-12-12) delivered
the wrap format for that recipient, the key itself and the client side of
the server contract. No file carries an entry for the recovery key yet, and
no user is told that the portal has one. This is stage 2, coverage: a
user's browser learns the recovery key, decides whether it trusts it, tells
the user, adds an entry for it to new files and goes through the files that
exist already. The change has the same name in `../server`.

The first task group settles what the hand-over check of stage 1 and the
owner's decisions of 2026-12-12 asked of the client before any file is
wrapped for the key.

## What Changes

- The creation of the recovery key becomes three steps at the service
  level: generate the words and the public key, show the words and have
  some of them typed back, and only then register the public key. A
  registration whose answer does not arrive is settled by reading the files
  settings again. A recovery key that no file is wrapped for yet can be
  replaced by the portal owner through the same three steps.
- The key the files settings carry stays available while the settings are
  read again with the same key, and an announced key the settings do not
  show yet is read again with pauses for up to five minutes.
- Trust: the browser pins the recovery key per user under a constant name,
  so that another key on the same portal is a change and never a first
  sight. At first sight the user gets one notice with the fingerprint and
  work goes on. The pin is also kept for the user's other devices as a
  record sealed to the user's own key and stored on the server, so that the
  user is asked once and not once per device.
- A changed recovery key is used only after the user confirms it in a
  dialog; until then no entry is written for it, and a block in private
  rooms says so. Keys management shows the fingerprint of the recovery key
  at all times.
- New files: upload, creation and copy add one version 3 entry for the
  trusted recovery key. Invitation, link creation and the re-wrap for
  members add none.
- Existing files: after one confirmation by the user, with the fingerprint
  and a text saying that the organization will be able to open the files
  made earlier, a background pass goes through the user's private rooms in
  batches and writes the missing entries. One tab runs it at a time, it
  takes the personal key anew for each batch and stops when the key is
  locked. The decision carries over to a changed key the user accepts.
- The embedded SDK shows nothing new. It adds the entry to new files for a
  key the user's browser trusts, pinning it silently at first sight, and
  covers the existing files of the open room only when the user allowed
  that in the client. After a change of the key it writes nothing for the
  new key until the user accepted the change in the client. The client
  shows the first-sight notice once to a user whose pin was made in the
  SDK.
- The client part of the load measurement that fixes the batch size, the
  page size of the report and the pauses, made before the pass is built.
- Draft English texts for the notice, the two dialogs, the block and the
  Keys management block (design.md, "Draft texts").
- The type of encryption is described in two ways. Every text that names
  it or says who can read the files of a private room gets a second
  wording, shown only on a portal with an active recovery key, in the
  client and in the SDK: it calls the files encrypted on the device, not
  end-to-end encrypted, and says that the recovery key of the organization
  can open them. Without a key every text stays byte for byte as it is.
- A portal without a recovery key behaves as it does today: no new request,
  dialog or text. The editor and the page of a link visitor show nothing
  new and run no pass, with or without a key.

Out of scope, each owned by a later stage or by another repository:

- Recovery itself, the routes of a recovery administrator, a successor and
  rooms without an owner; opening a wrap issued by the organization and
  re-writing such a row under the user's own name (stage 3).
- Any screen for the coverage summary, the settings page that hosts the
  creation and the replacement of the key, switching the key off, the
  change of a key that already has wraps, and the check of stored wraps
  (stages 3 and 4). The service functions of this change have no caller in
  the interface until that page exists.
- Legal review and translations (the stage of texts). They are a condition
  of release; this change adds English drafts only. The texts about the
  user's own passphrase, recovery phrase and replaced key keep their one
  wording until the stage that brings recovery.
- The items of the server's first task group that change no shape the
  client reads. They are specified in the server's change of the same name.
- The recovery key on SaaS, and any change in the desktop and mobile
  applications.

Decisions that need a human:

1. The stage-2 contract with the server is a draft both teams still have to
   agree on; its open points are listed in design.md, "Open Questions".
2. The numbers of the pass (batch size, page size, pauses, the threshold
   above which the pass is started by a button and not in the background)
   are taken from the load measurement of group 5 and recorded in
   design.md before group 6 starts.
3. A recovery key is still created on test stands and in beta only, until
   the outside review of `private-rooms-release-gate` (its task 1.8).

Decided by the owner of the plan on 2026-12-12 and built in: the
confirmation for existing files carries over to a changed key; the SDK
shows nothing new; the coverage summary carries the titles of rooms; draft
English texts are written now, while legal review and translations stay a
condition of release.

Depends on `../server`, change `private-rooms-recovery-key-coverage`,
branch `feature/private-rooms-organization-key`, by the backend team: the
replacement of a key without wraps, the report of the files of a room
without an entry for the recovery key, the coverage summary of the portal,
the read and the write of the user's pin record, and the revised rules of
the creation, of the entry for the recovery key and of the batch write.
None of it is on that branch at `3b3d359d71` (design.md, "Server as it
is"). Every task that needs one of these shapes is blocked until the shape
is on the branch and has been read through CodeGraph. Both teams first
merge a fresh `release/v4.1.0` into the feature branch. No Document Server
work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: trust in the recovery key, the pin and
  its record, the entry written on upload, creation and copy, and the pass
  over existing files. Led here by the requirements "File operations write
  no entry for the recovery key", which this change removes, "The recovery
  key of the portal is read from the files settings", "Only the public half
  of the recovery key leaves the browser", "Nothing changes on a portal
  without a recovery key" and "No cross-device pin sync and no key
  transparency", which it modifies.
- `private-rooms/key-management`: the notice, the confirmation for existing
  files, the dialog and the block of a changed recovery key, and the block
  of Keys management. UI area: the Keys management tab of the profile and
  the file list of a private room; planned i18n keys `Common:RecoveryKey*`.
- `private-rooms/room-membership` and `private-rooms/sidebar-section`: the
  requirements that name a text about who can open the files, each with a
  scenario for a portal with a recovery key. i18n keys
  `Common:PrivateRoomPanelDescription`, `Common:PrivateRoomsListEmptyDescription`,
  `Common:DashboardE2eRoomsDescription`, `Common:PrivateRoomsSectionNote`,
  `Common:EncryptedRoomsNoKeyDescription`. In `private-rooms/key-management`
  the same for `Common:KeysManagementIntro` and `Common:KeySetupIntro`.
- `private-rooms/sdk-surface`: the SDK follows the same trust without any
  interface and covers the open room only. UI area: the private route group of the SDK.
- `private-rooms/server-contract`: the behaviour asked of the server.
  Routes: `GET api/2.0/files/settings`, `POST api/2.0/privacyroom/recoveryKey`,
  `PUT api/2.0/files/{fileId}/access`, `PUT api/2.0/files/access`,
  `POST api/2.0/files/access/own`, and the planned replacement, report,
  summary and pin routes under `api/2.0/privacyroom/`.

## Breaks current behaviour

None on a portal without a recovery key, which is every portal that did
not create one through the API: the requests, dialogs and texts are the
ones of today, and the existing private-room E2E suites of the client and
the SDK have to pass with no change to a spec or a screenshot. This stays a
requirement of its own ("Nothing changes on a portal without a recovery
key"), with more scenarios.

On a portal with a recovery key, for a signed-in user who has an
encryption key (every user type that can enter a private room; plugins are
not affected). In the SDK, and so for an embedding host, nothing visible
changes: only the extra file-key write and, where the user allowed it in
the client, the requests of the pass for the open room:

- `encryption-core`, "File operations write no entry for the recovery key"
  (removed): an upload, a creation and a copy send one more file-key write,
  which carries the entry for the recovery key. Nothing in the upload panel
  or in a message changes, and a refused entry is no error of the upload.
- `encryption-core`, "The recovery key of the portal is read from the files
  settings" (modified): no visible difference; the key stays available
  while the settings are read again.
- `encryption-core`, "Only the public half of the recovery key leaves the
  browser" (modified): the scenario of the creation follows the three
  steps. Nobody sees it yet: no interface creates a key.
- `encryption-core`, "No cross-device pin sync and no key transparency"
  (modified): the pin of the recovery key, and only that pin, reaches the
  user's other devices. Pins of peers stay per device, and the key-change
  dialog of a peer appears on each device as before.
- `encryption-core`, "Nothing changes on a portal without a recovery key"
  (modified): scenarios added, behaviour kept.
- New for such a user in the client: one notice at first sight, one dialog about existing
  files, a dialog and a block when the key changes, and a block in Keys
  management.
- `server-contract`, the four modified requirements: a client that sends
  what the client of today sends gets the answers of today. The added
  refusals concern entries and public keys that client does not send.

- `room-membership`, "Private badge in permanent settings";
  `sdk-surface`, "Private room dialog explains the room";
  `sidebar-section`, "Section empty state", "Apps catalog titles the E2E
  rooms app Private", "Dashboard shows a card of private rooms", "Private
  list says that its files are encrypted" and "An empty section invites a
  user without a key to create one"; `key-management`, "Keys management
  opens with an introduction" and "Key setup names its introduction and
  its steps" (modified, a scenario pair added to each): on a portal with a recovery key every user of the client and of
  the SDK reads the second wording of the text in the same place; on a
  portal without one the text is the former one.

The editor and the page of a link visitor are not affected. No row of
`openspec/deviations.md` is touched.

## Impact

- `../server`, by the backend team, on the branch named above.
- `packages/shared/services/encryption`: the recovery-key module (three
  steps, replacement), a new module for the pin record and the trust
  decision, and the unit tests next to them. The library built for the
  Document Server keeps its exports; its version constant is settled by
  task 1.6.
- `packages/shared/services/private-room`: the upload orchestrator, and a
  new module for the pass.
- `packages/shared/api/privacy` and `packages/shared/api/files` with their
  types; the MSW handlers under
  `packages/shared/__mocks__/handlers/{files,privacyroom}` with their
  contract tests. The new routes wait for the server.
- `packages/shared/dialogs/key-change-dialog` and a new dialog for the
  confirmation; `packages/shared/context/encryption` is not given the new
  dialogs, so that the editor does not get them.
- `packages/client`: the files settings store, the encryption provider
  wrapper, the block above the file list of a private room, the Keys
  management tab. `packages/sdk`: the encryption shell of the private route
  group, with no new text.
- `public/locales/en/Common.json` with its `.meta` comments: the new keys
  of design.md, the second wordings among them. No existing key changes
  its text. The call sites of the eleven reworded texts in
  `packages/client`, `packages/sdk` and `packages/shared`.
- New E2E specs for a portal with a recovery key; no edit of an existing
  spec or screenshot.
- `packages/doceditor`, `packages/login` and `packages/management`: nothing
  beyond the shared types and mocks they compile.
