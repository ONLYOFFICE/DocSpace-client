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
  become requirements.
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
3.2); texts shown on a portal without a recovery key.

Decisions that need a human. The plan is built on the recommended answer, and
another answer changes only the tasks named:

1. **Does the merge into `release/v4.1.0` wait for the cryptographer?** Recommended:
   yes, for the derivation of the key pair and the version 3 wrap. Both are fixed
   the day the first portal creates a key. `private-rooms-release-gate` 1.8 asks
   for this review only before general availability, which may come after the
   release that carries the key. Otherwise 4.2 leaves this change and stays with
   1.8.
2. **Where is the guide published?** Recommended: the source in
   `docs/private-rooms/organization-key.md`, published in the Help Center, with
   the link of the tab leading there. Without a public address 3.4 falls away,
   together with its requirement.
3. **Who approves?** The lawyers for the texts, the cryptographer, and the person
   of support who accepts the guide are to be named by the owner of the plan
   before 2.3, 3.3 and 4.2.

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

## Breaks current behaviour

None. All requirements are added, none is modified or removed. Everything new is
shown on self-hosted portals with a recovery key, or in the tab where it is
created, and no released client offers one. SaaS portals, portals without a key,
hosts of the SDK and plugins see no difference. Wording that the lawyers change
keeps its key and its place. No row of `openspec/deviations.md` is touched.

## Impact

- `packages/client`: the block of Keys management, the tab of the organization key
  and its dialog of disabling.
- `packages/shared`: one address of the guide in the settings store, its type and
  the settings mock.
- `public/locales`: two new keys, the wording after the approval, and the missing
  translations in 31 languages.
- `docs/private-rooms/organization-key.md`: new.
- `../buildtools`: one entry of the external resources.
