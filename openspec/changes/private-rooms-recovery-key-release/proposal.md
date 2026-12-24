# Proposal

## Why

The recovery key of a self-hosted portal is complete in code: stages 1 to 4b are
archived, the last one on 2026-12-23. What is left before it can be released is
not a function: texts approved by lawyers and translated, a guide for the people
who will hold the 24 words, a look at the cryptography from outside, and the
merge. This is stage 5, the last one.

## What Changes

- Keys management tells a user what the recovery key means for them: who can
  open their files, that a recovery is recorded and not prevented, and that
  disabling the key takes nothing back. The dialog that disables the key says
  the last of these too.
- The tab of the organization key links to the administrator guide, as the other
  tabs of the Security category link to theirs.
- The accepted limits of the recovery key that the main specs do not state yet
  become requirements, and two that they state are made complete: a new device, and
  copies of the database after a change of the key.
- While the key is disabled and not deleted yet, the texts about who can open the
  files go on naming it: it still opens the files prepared before.
- Twelve texts say more exactly what the product does (the list is in `texts.md`).
- The texts that say who can read the files of encrypted rooms name the people who
  have a link to them, in both wordings: seven of these are shown on every portal,
  with a recovery key or without one.
- The texts about consent, the audit trail, the deletion of stored keys, the check
  and the statements of an administrator say what they cover and what they do not
  (design decision 11).
- Every text about the recovery key is approved by lawyers, then translated. About
  120 keys of `Common.json` have no translation in any language today.
- An administrator guide in `docs/private-rooms/`, each section tried by hand on
  a stand.
- A brief for an outside cryptographer, and their answers settled.
- The time of the pass over existing files measured in Safari on macOS.

Out of scope: any new function of the recovery key; a change of the wrap
formats, unless the outside review asks for one (that would be a change of its
own); the penetration test, the general-availability release notes and the rest
of the compliance pack, which stay in `private-rooms-release-gate` (1.8, 3.1,
3.2); any other text shown on a portal without a recovery key.

Decided by the owner on 2026-12-23:

1. The merge into `release/v4.1.0` comes at the very end, after everything else in
   this change, the answer of the cryptographer included. The derivation of the key
   pair and the version 3 wrap are fixed the day the first portal creates a key.
2. The guide is published in the Help Center from the source in
   `docs/private-rooms/organization-key.md`. The address is given later: the link of
   the tab is built without it and stays hidden until it is configured.
3. The session prepares the texts, the guide and the review as far as the code, the
   specs and published standards settle them. People are asked only about what is
   left. The approvals stay theirs.

Decided on 2026-12-24, after a preliminary legal review of the texts: design
decision 11.

The texts and the cryptography were approved on 2026-12-24 (design decisions 12 and
6). Still open: who accepts the guide. The owner names them before 3.3.

Depends on:

- `../server`, branch `feature/private-rooms-organization-key`, by the backend
  team: the translations of its own texts about the recovery key (audit trail and
  notifications), and the merge of the paired branch. No new route or field is
  asked for.
- `../buildtools`, `config/externalresources.json`: the address of the guide,
  committed in that repository.
- The Help Center team: the published page.
- Document Server: nothing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: Keys management (`Common:RecoveryKeyBlockTitle`,
  `Common:RecoveryKeyBlockText`), the tab of the organization key
  (`Common:OrganizationKeyDescription`) and its dialog of disabling
  (`Common:OrganizationKeyDisableText`).
- `private-rooms/encryption-core`: the limits of the recovery key, next to "No
  protection against a recovery key substituted at first sight".
- `private-rooms/sdk-surface`: the SDK follows a key that is replaced, disabled or
  enabled while a room is open; the text of the private block of its room dialog.
- `private-rooms/sidebar-section`, `private-rooms/room-membership`: the texts that
  say who can read the files.
- `private-rooms/editor-integration`: the text for a file issued with a key this
  device did not confirm.

## Breaks current behaviour

No function of a released client. The one difference on SaaS portals, on portals
without a key and for hosts of the SDK is the wording of seven texts of encrypted
rooms, which name the people who have a link to the files. Their keys, places and
conditions stay, and until they are translated again the other languages show the
former sentences. Everything else new is shown on self-hosted portals with a
recovery key, or in the tab where it is created, and no released client offers
one. Plugins see no difference. Wording that the lawyers change
keeps its key and its place. No row of `openspec/deviations.md` is touched.

## Impact

- `packages/client`, `packages/sdk`: the condition of the texts about who can open
  the files.
- `packages/client`: the block of Keys management, the tab of the organization key
  and its dialog of disabling.
- `packages/shared`: the flag of a disabled key beside the flag of an active one;
  one address of the guide in the settings store, its type and
  the settings mock.
- `public/locales`: two new keys, the wordings of design decision 11 and those after
  the approval, and the missing
  translations in 31 languages.
- `docs/private-rooms/organization-key.md`: new.
- `../buildtools`: one entry of the external resources.
