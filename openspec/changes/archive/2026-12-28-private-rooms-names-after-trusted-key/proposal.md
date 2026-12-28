# Proposal

## Why

The run on the stand of 2026-12-28 showed a list that stays behind the user's answer. Files the organization returned with a changed recovery key open only after the user trusts that key, as designed. But the names of the open list are read once, before the answer, so after **Trust new key** the list goes on showing the names as stored until the room is opened again.

## What Changes

- When a changed recovery key becomes trusted while the page is open, the client reads the names of the open list again. It makes no difference whether the user answered on this page or elsewhere.

No new text, no new route, no server work. The check of trust itself does not change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: "Recovery-key change dialog". Found through `Common:RecoveryKeyChangedTitle`.

## Breaks current behaviour

- "Recovery-key change dialog": a user who trusts a changed key sees the names of the returned files at once, no longer after opening the room again. Embedding hosts and plugins are not affected: the SDK raises no dialog about the key.
- No row of `openspec/deviations.md` is touched.

## Impact

- `packages/client/src/components/RecoveryKeyTrust.tsx`, its unit tests and `packages/client/__tests__/private-room-organization-files.spec.ts`.
