# Proposal

## Why

Stages 1, 2 and 3a of the recovery key of a self-hosted portal
(`private-rooms-recovery-key-recipient`, archived on 2026-12-12,
`private-rooms-recovery-key-coverage`, archived on 2026-12-14, and
`private-rooms-recovery-key-restore`, archived on 2026-12-17) delivered the
key, the trust of a user's browser in it, the entries written for it, the
settings page and the recovery of one user. Three things are still missing:
a room keeps no way forward when the person who owned it or knew it is
gone, nobody can check that the entries stored for the key really open the
files, and the page of the key is run by the portal owner alone, who in
many organizations is a manager and not an administrator. This is stage
3b, succession: a member added to a private room by the organization, an
owner for a room that lost its owner, the check of the stored entries by
the holders of the words, and the management of the key and of its list by
a small group the owner appoints. The change has the same name in
`../server`.

The first task group settles what the review of stage 3a and the owner's
decisions of 2026-12-17 asked of the client.

## What Changes

- An issued file key opens only by a pin of the recovery key whose trust
  the user confirmed with the fingerprint shown, on this device or through
  the user's own record. A key that a device only saw for the first time
  goes on receiving entries for new files, as today, and does not open an
  issued file before the dialog with the fingerprint. The device already
  remembers the origin of its pin; a pin without one is read as seen for
  the first time.
- The dialog for an issued file accepts no changed key and is not offered
  after a refused change: only the change dialog accepts a change. A key
  that dialog pins is recorded with no decision about existing files.
- A recovery wraps the file keys for the user's active key pair, chosen as
  the user's own client chooses it, and shows the fingerprint of that pair
  only. The step of the words is unavailable until the administrator ticks
  that the fingerprint was compared with the user.
- The user's own entry of a file is wrapped for the public half of the
  unlocked personal key, at an upload and when an issued entry is replaced.
  An own entry for the current pair that opens with no key of its sender is
  removed by the user's client, after which the file counts as missing a
  key again. The words typed for the check of the secret leave the page
  with the check.
- **BREAKING for stage 3a**: the portal owner and every recovery
  administrator create and replace the key and change the list of recovery
  administrators, each with the password of the own account. The list
  holds four people besides the owner, who cannot be removed, and can be
  filled before a key exists. On a portal without a key the tab is shown to
  the owner and to the recovery administrators the list names.
- A section "Encrypted rooms" of the tab for recovery administrators: the
  private rooms of the portal with their owners, marks and counts, "Add a
  member" on any room that is not archived, and "Assign an owner" where the
  owner is disabled or removed. The file keys are handed to the added
  member by the run of a recovery, with the compared fingerprint and the
  words. The texts say that the owner of the room gets an email and that
  the history of the room gets an entry.
- "Check the files prepared for recovery" on the tab: with the words, a run
  over the rooms that opens every stored entry and decrypts the name in
  the header of its file with the key from it; a result with the good, the
  bad and who wrote the bad ones; a deletion of the bad ones by a separate
  confirmation that takes the password of the administrator's own account;
  the time of the check recorded only after a full pass; a
  run that goes on after an interruption.
- The client side of the server contract of this stage. Blocked until the
  shapes are on the server branch.
- Draft English texts for everything new are in design.md, "Draft texts".
- A portal without a recovery key and without appointed recovery
  administrators behaves as it does today: no new request, dialog or text
  for anybody but the portal owner, who sees the tab as in stage 3a.

Out of scope, each owned by a later stage or by another repository:

- Switching the key off, the screen of the coverage summary, the
  replacement of a key that has entries, the rewriting of every issued
  entry by a pass and the reminder to check the secret (stage 4).
- A letter to the user whose access was returned, a confirmation by a
  second administrator and a limit of the added member to rooms without an
  owner: decided against by the owner of the plan.
- Who receives the rooms of a removed user on the server.
- A check of a file whose header holds no name: such a file is counted
  apart and not checked (design decision 14).
- The items of the server's first task group that change no shape the
  client reads. They are specified in the server's change of the same name.
- Legal review and translations of the new texts: a condition of release,
  owned by the stage of texts. This change adds English drafts only.
- The recovery key on SaaS, and any change in the desktop and mobile
  applications.
- The merge of the feature branch into `release/v4.1.0`.

Decisions that need a human:

1. The exact names, statuses and limits of the server's shapes: answered
   in words (design.md, "Server as asked"), read from the code in task
   2.1.
2. `Common:OrganizationKeyAdminsText`, `Common:OrganizationKeyAdminsOwner`,
   `Common:RestoreAccessKeysText` and `Common:RecoveryKeyIssuedFileText`
   are replaced by keys with a new name, since their meaning changes and
   none was translated yet (design.md, "Draft texts").
3. A recovery key is still created on test stands and in beta only, until
   the outside review of `private-rooms-release-gate` (its task 1.8).

Decided by the owner of the plan on 2026-12-17 and built in: an issued file
on a device that only saw the key opens after the dialog with the
fingerprint; the words of a recovery wait for the tick that the fingerprint
was compared, and the user gets no letter; a member can be added to any
private room, by any recovery administrator; the room sees an entry in its
history and its owner gets an email; any recovery administrator runs the
check; the list holds four people besides the owner; the owner appoints and
the group runs the key and the list; an issued file is opened by the
user's own record only when that record names a confirmed key (design
decision 1); a file whose header holds no name is counted apart and not
checked (design decision 14); the position of an interrupted check is kept
in the storage of the browser as ids and counts (design decision 15); the
deletion of stored entries takes the password of the administrator's own
account; the routes of the recovery key and of recovery accept a browser
session only, which changes no request of the client.

Depends on `../server`, change `private-rooms-recovery-key-succession`,
branch `feature/private-rooms-organization-key`, by the backend team: the
missing file keys of a room by current key pairs, the removal of the own
entry, the list and its mark without a key with the limit of four and the
caller's password, the routes of the rooms, of the added member and of the
assigned owner, and the four routes of the check. None of it is on that
branch at `acee12ff3a` (design.md, "Server as it is"). Every task that
needs one of these shapes is blocked until the shape is on the branch and
has been read through CodeGraph. Both teams first merge a fresh
`release/v4.1.0` into the feature branch. No Document Server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: the confirmed pin and the opening of an
  issued file, the own entry, the session and its operations, the hand-out
  to an added member and the check of the stored entries. Led here by the
  requirements "A file key issued by the organization opens only with the
  pinned recovery key", "A device without a pin takes an issued file key by
  the user's record or a confirmation", "An opened issued entry is replaced
  by the user's own entry", "Access is returned to a user from the
  organization's entries", "The private half of the recovery key is held by
  one recovery session", "The recovery private key lives for one
  operation", "The editor and the link visitor page take no part in
  recovery-key trust" and "Nothing changes on a portal without a recovery
  key", which this change modifies.
- `private-rooms/key-management`: the tab of the portal settings, the
  recovery dialog and the dialog for an issued file. UI areas: the Security
  category of the portal settings and the accounts list; i18n keys
  `Common:OrganizationKey*`, `Common:RestoreAccess*` and
  `Common:RecoveryKeyIssuedFile*`.
- `private-rooms/sdk-surface`: the SDK opens an issued file by a confirmed
  pin only and shows nothing new. Led here by "SDK shows nothing about the
  recovery key".
- `private-rooms/server-contract`: the behaviour asked of the server.
  Routes: `GET api/2.0/files/settings`,
  `GET api/2.0/privacyroom/{roomId}/access/missing`, `POST` and
  `PUT api/2.0/privacyroom/recoveryKey`,
  `api/2.0/privacyroom/recoveryKey/admins`,
  `api/2.0/privacyroom/recoveryKey/users/{userId}/keys`, and the planned
  routes under `api/2.0/privacyroom/recoveryKey/rooms`, the planned
  `recoveryKey/verified` and the planned removal of the own entry. Led here
  by "No administrative recovery endpoints", "Private rooms of others are
  not listed to administrators" and "Missing file keys of a room".

## Breaks current behaviour

On a portal without a recovery key and without appointed recovery
administrators: nothing. The portal owner sees the tab as in stage 3a, now
with the list of recovery administrators in it. Nobody else sees anything,
no request is added, and the existing private-room E2E suites of the client
and the SDK have to pass with no change to a spec or a screenshot
("Nothing changes on a portal without a recovery key"). The specs of the
recovery key written in stage 3a are edited where this change reverses
their rule; each task names the file.

On a portal with a recovery key or with appointed recovery administrators:

- `encryption-core`, "A file key issued by the organization opens only
  with the pinned recovery key" (modified) and "An issued file key waits
  for a confirmed pin of the recovery key" (renamed and modified): a user
  whose device only saw the recovery key gets the dialog with the
  fingerprint at the first issued file, once per device.
  Every user type that can enter a private room. In the editor, on the
  page of a link visitor and in the SDK such a file does not open until
  the user confirmed the key in the client.
- `encryption-core`, "The editor and the link visitor page take no part in
  recovery-key trust" (modified): as above; neither removes an entry.
- `encryption-core`, "An opened issued entry is replaced by the user's own
  entry" (modified): an entry that is already the user's own is not written
  or counted again; nothing a user sees but the number in the notice.
- `encryption-core`, "Access is returned to a user from the organization's
  entries" (modified): a user who holds several key pairs gets the entries
  for the pair the own client unlocks.
- `encryption-core`, "The private half of the recovery key is held by one
  recovery session" and "The recovery private key lives for one operation"
  (modified): a hand-out and a check are operations of their own; a
  recovery administrator types the words once for each.
- `encryption-core`, "Nothing changes on a portal without a recovery key"
  (modified): an appointed recovery administrator sees the tab without a
  key.
- `key-management`, "Portal settings hold a tab for the organization key on
  a self-hosted portal" (modified): as above.
- `key-management`, "The organization key is created in three steps with
  the caller's password" (renamed and modified) and "A key without wraps is
  replaced from the tab" (modified): a recovery administrator who is not
  the owner sees and uses the creation and the replacement.
- `key-management`, "The tab shows the fingerprint and the recovery
  administrators" (modified): a recovery administrator changes the list;
  the owner and the listed type a password for each change; the list is
  shown before a key exists.
- `key-management`, "The secret can be checked in the tab" (modified):
  nothing a user sees.
- `key-management`, "The tab offers no way to switch the key off"
  (modified): the tab gains the section of the rooms and the check.
- `key-management`, "The recovery dialog shows the fingerprint of the
  user's active key before the words" (renamed and modified): a recovery
  administrator sees one fingerprint and has to tick a box before the
  words.
- `key-management`, "An issued file on a device without a confirmed pin is
  settled in one dialog" (renamed and modified): the dialog is also shown
  on a device that saw the key before, and never for a changed key.
- `sdk-surface`, "SDK shows nothing about the recovery key" (modified): an
  embedding host sees no new element; an issued file opens in the SDK only
  on a device whose pin is confirmed.
- `server-contract`, the eight requirements modified: a recovery
  administrator creates and replaces the key and changes the list; the list
  exists without a key and holds four people; the mark of the caller is
  given without a key; a recovery administrator reads a list of the private
  rooms of the portal and the header bytes of files that have an entry.
  The portal owner and DocSpace administrators the list names; plugins and
  SaaS portals are not affected.
- `server-contract`, new, on every portal: the missing file keys of a room
  count an entry for a key pair the member no longer holds. A room manager
  sees the mark of a missing key on such a member. The released client reads
  the same shape; its background re-wrap writes the entries on a device that
  has not pinned the member's former key or has accepted the new one, and
  leaves the member for the dialog of a changed key elsewhere.
- New for the portal owner and the recovery administrators: the section of
  the rooms with its two actions and the check. New for the owner and the
  members of a private room: an entry in the history of the room when the
  organization adds a member or assigns an owner, and an email to the
  owner. New for a user: an own entry that does not open is removed and the
  file is offered for access again.

No row of `openspec/deviations.md` is touched.

## Impact

- `../server`, by the backend team, on the branch named above.
- `packages/shared/services/encryption`: `recovery-key-sender.ts`, the
  trust module, `room-file-access.ts`, the recovery session, and the unit
  tests next to them. The library built for the Document Server keeps its
  exports.
- `packages/shared/services/private-room`: the recovery of one user, the
  rewriter of issued entries, the upload orchestrator, and new modules for
  the removal of an own entry and for the check of the stored entries.
- `packages/shared/api/privacy` and `packages/shared/api/files` with their
  types; the MSW handlers under `packages/shared/__mocks__/handlers` with
  their contract tests. The new routes wait for the server.
- `packages/shared/dialogs`: the dialog for an issued file and the input
  of the recovery phrase.
- `packages/client`: the trust component, the helper and the hook of the
  tab, the tab with its list, its panel, a new section of the rooms and a
  new dialog of the check, the recovery dialog. `packages/sdk` and
  `packages/doceditor`: unit cases only.
- `public/locales/en/Common.json` with its `.meta` comments: the new keys
  of design.md; four keys of stage 3a are replaced by keys of another name.
- Two new E2E specs, for the rooms and for the check; the three specs of
  the recovery key of stage 3a are edited where a rule is reversed; no edit
  of any other spec or screenshot.
- `packages/login` and `packages/management`: nothing beyond the shared
  types and mocks they compile.
