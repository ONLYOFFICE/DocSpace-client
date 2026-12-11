# Proposal

## Why

The owner decided on 2026-11-30 to take the Beta badge off private rooms
now, ahead of the other conditions of general availability that
`private-rooms-release-gate` holds. That change planned the removal as its
tasks 2.1 and 2.2, after its section 1; they move here so they can ship on
their own.

## What Changes

- The Private sidebar item, the card of private rooms on the dashboard and
  the Keys management tab no longer show the Beta badge, nor its tooltip
  with Common:PrivateRoomsBetaTitle, Common:PrivateRoomsBetaDescription and
  the feedback links.
- Common:PrivateRoomsBetaTitle and Common:PrivateRoomsBetaDescription are
  deleted from every language, since no other surface uses them.
- The three badge requirements are removed from the main specs. The
  REMOVED blocks move here from `private-rooms-release-gate`, and the ADDED
  blocks of the same requirements leave the deltas of
  `private-rooms-beta-release`, which is not archived yet, so that no later
  archive puts them back.
- `.claude/rules/private-rooms.md` stops naming the badges.

Out of scope:
- Every other condition of general availability in
  `private-rooms-release-gate` (penetration test, Document Server check,
  backup, the release notes and the compliance pack): they stay open there,
  and the feature stays a beta in the documents until they hold.
- The shared Beta badge component, which other features keep using.

Needs a human: none; the owner decided the removal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/sidebar-section`: removes "Private item carries the Beta
  badge" and "Dashboard card of private rooms carries the Beta badge".
- `private-rooms/key-management`: removes "Keys management tab carries the
  Beta badge".

## Impact

- Client: `packages/client/src/components/ClientArticleSidebar/index.tsx`,
  `packages/client/src/pages/Dashboard/hooks/useModuleItems.tsx`,
  `packages/client/src/pages/Profile/Section/Body/index.tsx` and their unit
  tests; the E2E specs `private-rooms-section.spec.ts`,
  `keys-management.spec.ts`, `dashboard-appearance.spec.ts` and the
  screenshots that show the Private item; Common locale keys in every
  language.
- No server or Document Server work.
