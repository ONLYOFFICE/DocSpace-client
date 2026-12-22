# Proposal

## Why

Stages 1 to 3b of the recovery key of a self-hosted portal gave the portal a
key, the people who run it, the return of access, a successor for a room and
a check of the stored entries (the last one is
`private-rooms-recovery-key-succession`, archived on 2026-12-22). The life of
a key has no end yet: it cannot be disabled or deleted, and the people who
run it do not see how much of the portal it covers. Until it can be disabled,
the key is created on test stands only. This is stage 4a. The change has the
same name in `../server`.

The first task group settles what the review of stage 3b and the owner's
decisions of 2026-12-22 ask of the client. Changing a key that already has
entries is stage 4b (`private-rooms-recovery-key-rotation`), proposed after
this stage is accepted.

## What Changes

- The tab of the organization key shows a disabled key: who disabled it, the
  date its entries are deleted, and for the portal owner the actions to enable
  it or to delete it at once.
- The tab shows how many files of the portal and of each room are prepared for
  recovery and how many were not checked since the last check, and starts the
  pass over the rooms of the caller.
- The tab reminds to check the 24 words and says what a restored backup keeps.
- While a key is disabled the client prepares no file for it and goes on opening
  the files issued with it.
- **BREAKING** (this branch only) the client no longer removes a user's own
  entry that does not open. The user asks for access again in a dialog, in the
  client and in the SDK.
- Every pinned recovery key keeps an id and an origin of trust of its own.
- A recovery and the hand-out of keys compare an entry with its file before
  they write; the pass does so for entries somebody else wrote.
- A pin record that does not open is replaced only by an answer of the user,
  and an answer counts for the key it was asked about.
- The end of a recovery names what happened: no key, nothing to return, not
  prepared, bad entries, rooms left, broken off.
- A recovery administrator may return access to themselves, assign an owner to
  a room whose owner is active, and work with archived rooms.
- The replacement of a key says that it is impossible before new words are
  shown.
- Texts that said an administrator will return access say that one may be able
  to.

Out of scope: changing a key that has entries, a dialog with two fingerprints,
the conveniences of the check and of the tab (stage 4b); legal
texts, the administrator guide, the outside review and the merge into
`release/v4.1.0` (stage 5).

Decisions that need a human: none open. Decided by the owner of the plan on
2026-12-22 and built in: the owner and the recovery administrators disable the
key, only the owner enables or deletes it, at once if they wish; an unopenable
entry is removed by its user only; archived rooms are served but take no new
member; an acting owner can be replaced and gets a letter; an administrator may
return their own access; a backup gets a warning now.

Depends on `../server`, change `private-rooms-recovery-key-lifecycle`, branch
`feature/private-rooms-organization-key`, by the backend team: the state of the
key and its three routes, the deletion at once and on its date, the time of the words, the
counts of files not checked, archived rooms, the owner assignment, the address
of the content in the batch read of own keys.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: pins, issued entries, the pass, the recovery
  (found by `Common:RestoreAccess`, `GET privacyroom/recoveryKey/pin`,
  `POST files/access/own`).
- `private-rooms/key-management`: the tab of the organization key in the
  Security category of the portal settings (`Common:OrganizationKeyTab`), the
  accounts list (`Common:RestoreAccess`), the notice about a replaced key in a
  private room.
- `private-rooms/server-contract`: the routes under `privacyroom/recoveryKey`,
  `getFilesSettings`, `POST files/access/own`.
- `private-rooms/sdk-surface`: the private pages of the SDK.

## Breaks current behaviour

Everything here concerns self-hosted portals with a recovery key; no released
client offers one. SaaS portals, portals without a key, plugins and hosts of the
SDK see no difference, except that the SDK shows the action
Common:RequestAccessAgain on a portal with an active key.

- encryption-core, "An own entry for the current key that does not open is
  removed" (removed): the entry stays until the user asks.
- encryption-core, "The device remembers how its pin of the recovery key came to
  be trusted", "A file key issued by the organization opens only with the pinned
  recovery key", "An issued file key waits for a confirmed pin of the recovery
  key": a user who confirmed a key that is not the last one pinned on the device
  is asked again for its files.
- encryption-core, "The pin of the recovery key is recorded for the user's other
  devices", "The dialog for an issued file accepts no changed recovery key": no
  record is written over one that does not open until the user answers.
- encryption-core, "Trust in the recovery key ends with its conditions", "The
  recovery key of the portal is read from the files settings": issued files open
  while the key is disabled.
- encryption-core, "Existing files are covered by a pass in the background",
  "Access is returned to a user from the organization's entries", "File keys are
  handed to a member the organization added": files with a bad entry are left out
  and counted; more requests for headers.
- encryption-core, "The time of the check is written only after a full pass":
  archived rooms are part of a check.
- key-management, "Portal settings hold a tab…", "The organization key is created
  in three steps…", "The secret can be checked in the tab", "A recovery
  administrator starts a recovery from the accounts list", "The recovery dialog
  shows the fingerprint…", "A running recovery…", "The tab lists the private
  rooms…", "A recovery administrator adds a member…", "The files prepared for
  recovery are checked from the tab", "Texts that say access cannot be
  restored…": recovery administrators see new states, numbers and texts.
- key-management, "A recovery administrator assigns an owner to a room whose
  owner is gone" (renamed): the action is on every room.
- server-contract: the requirements follow the paired server change, two of them
  renamed.
- sdk-surface, "SDK shows nothing about the recovery key": the one action above.

No row of `openspec/deviations.md` is touched.

## Impact

- `packages/shared`: the pin store, the trust of the recovery key, the sender of
  issued entries, the pass, the recovery, the check, the API of the privacy room
  and its types, mocks and contract tests.
- `packages/client`: the tab of the organization key, the recovery dialog, the
  accounts menu, the notice in a private room, the files settings store.
- `packages/sdk`: the action and dialog of a file whose entry does not open.
- `public/locales`: new keys in `Common.json` in all languages, with comments.
- The library built for the Document Server takes nothing new; its composition
  test shows it.
