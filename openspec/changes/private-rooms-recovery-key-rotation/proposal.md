# Proposal

## Why

The recovery key of a self-hosted portal can be created, disabled and deleted,
but once a file is prepared for recovery with it the key can no longer be
changed. An organization that lost the 24 words, or thinks that somebody else
knows them, has to give up every prepared file first. This is stage 4b, after
`private-rooms-recovery-key-lifecycle` (stage 4a, archived on 2026-12-22). The
change has the same name in `../server`.

## What Changes

- The portal owner and recovery administrators change the key at any time. The
  entries of the former key stay until the portal owner deletes them, so no file
  loses its preparation on the way.
- While entries of the former key are stored the change is unfinished: the tab
  shows how many files rest on the former key only, and the key can be neither
  disabled nor changed again.
- A recovery administrator carries the files over with the former and the new
  words, room by room, archived rooms included, without being a member. An entry
  that does not fit its file is not carried over and is named.
- When the former words are lost, the members' browsers prepare the files for the
  new key, as they do for a new key today.
- The dialog of the change asks whether the former words may be known to others.
  If so, files issued with the former key stop opening until an administrator
  issues them again. Otherwise they open as before.
- The tab names the people whose returned files still rest on a former key and
  starts the known recovery for each, with the comparison of the fingerprint.
- The date of the key is shown next to its fingerprint, for the comparison on a
  new device.
- The conveniences left from stage 4a: a check older than a day starts anew, a
  dialog with something to lose asks before it closes, the dialog of disabling
  names the date by the delay of the server.
- **BREAKING** (this branch only) a change of a key with entries is no longer
  refused.

Out of scope: new keys for the files themselves; more than two keys at once; a
mark of known words given after the change; a list of users who have not
confirmed the new key, which the server cannot know; legal texts, the
administrator guide, the outside review and the merge into `release/v4.1.0`
(stage 5).

Decisions that need a human: none open. Decided by the owner of the plan on
2026-12-22 and built in:

1. No disabling and no second change until the change has ended. The portal
   owner can end it at once by deleting the entries of the former key.
2. A new device cannot prove that the key it is shown is the latest. This is a
   stated limit; the user compares the fingerprint and the date. The outside
   review of stage 5 looks at it.
3. Known words are a separate choice in the dialog of the change.

Depends on `../server`, change `private-rooms-recovery-key-rotation`, branch
`feature/private-rooms-organization-key`, by the backend team. Nothing of it
exists yet: the change of a key with entries, the entries of the former key and
their deletion, the write of an administrator who is no member, the counts of
files resting on the former key, the people with issued entries, the date and
the former keys in the files settings. The list is in design.md, "Server as
asked".

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: the change of the key, issued entries, the
  recovery session, carrying over, the check (found by
  `PUT privacyroom/recoveryKey`, `GET privacyroom/recoveryKey/rooms/{roomId}/wraps`).
- `private-rooms/key-management`: the tab of the organization key
  (`Common:OrganizationKeyTab`, `Common:OrganizationKeyReplace`), the change
  dialog (`Common:RecoveryKeyChangedTitle`), Keys management
  (`Common:RecoveryKeyBlockTitle`), the recovery dialog (`Common:RestoreAccess`),
  the dialog `Common:RequestAccessAgain`.
- `private-rooms/server-contract`: the routes under `privacyroom/recoveryKey` and
  `getFilesSettings`.
- `private-rooms/sdk-surface`: issued files in the private pages of the SDK.
- `private-rooms/editor-integration`: the page of the editor for a file issued with a
  former key (`Common:EncryptedFileIssuedClosedHint`).

## Breaks current behaviour

Everything here concerns self-hosted portals with a recovery key; no released
client offers one. SaaS portals, portals without a key and plugins see no
difference. Hosts of the SDK see one: a file issued with a former key whose
words may be known stops opening there too, as in the editor.

- key-management, "A key without wraps is replaced from the tab" and
  encryption-core, "A recovery key without wraps is replaced through the same
  steps" (both renamed): the owner and recovery administrators can change a key
  that has entries.
- key-management, "The organization key is created in three steps with the
  caller's password": the panel no longer refuses a change because files are
  prepared.
- key-management, "A recovery administrator disables the organization key": the
  action is absent while a change is unfinished.
- key-management, "A user asks for access to a file again": also offered for a
  file issued with a former key that this device cannot open.
- encryption-core, "A file key issued by the organization opens only with the
  pinned recovery key", "Trust in the recovery key ends with its conditions":
  users of issued files, when the former words may be known.
- encryption-core, "The private half of the recovery key is held by one recovery
  session", "The recovery private key lives for one operation": carrying over is
  one more operation.
- encryption-core, "An interrupted check goes on from where it stopped": recovery
  administrators start anew after a day.
- server-contract, "A recovery key that has no wraps is replaced by the owner or
  a recovery administrator" (renamed), "The entry of the recovery key is written
  once per file", "A recovery administrator reads what a user needs returned", "A
  recovery administrator stores file keys for a user", "The recovery key is
  disabled, enabled and deleted": follow the paired server change.
- sdk-surface, "SDK shows nothing about the recovery key": the difference above.

No row of `openspec/deviations.md` is touched.

## Impact

- `packages/shared`: the change of the key, the sender of issued entries and the
  pin store, the recovery session, a new module that carries files over, the
  check, the API of the privacy room with its types, mocks and contract tests.
- `packages/client`: the tab of the organization key, the change dialog, Keys
  management, the recovery dialog, the files settings store.
- `packages/sdk`, `packages/doceditor`: the former keys of the files settings reach
  the sender check.
- `public/locales`: new and changed keys in `Common.json` in all languages, with
  comments.
- The library built for the Document Server takes nothing new; its composition
  test shows it.
