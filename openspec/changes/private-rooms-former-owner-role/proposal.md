# Proposal

## Why

The server settled two details of the organization key after the client part was closed (`../server` at `4b1f1e1a55`):

1. When a recovery administrator assigns an owner to a private room, a former owner who has been made a user stays in the room as a content creator. A former owner who is a room admin or a DocSpace admin stays as a room manager, as before.
2. A finished check reported with a time that is not later than the stored one answers 200 and is not recorded again.

The confirmation of the client names one role for every former owner, and the mock of the second route records every report.

## What Changes

- `Common:OrganizationKeyRoomAssignOwnerActingText` says that the present owner stays in the room and gets an email. It names no role, as the email of the server names none.
- The administrator guide names both roles.
- The mocks of the two routes follow the server.

Out of scope: `Common:OrganizationKeyRoomAssignOwnerActingSelfText`. The caller is a recovery administrator, so never of the user type, and becomes a room manager.

Decided by the owner of the plan on 2026-12-25: the text names no role instead of a role for each type.

No server work is needed: both behaviours are on the server branch of the same name.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: "A recovery administrator assigns an owner to a private room from the tab". Found through `Common:OrganizationKeyRoomAssignOwnerActingText`.
- `private-rooms/server-contract`: "A recovery administrator assigns an owner to a private room" and "The time of a finished check is stored for the portal". Found through `PUT privacyroom/recoveryKey/rooms/{roomId}/owner` and `PUT privacyroom/recoveryKey/verified`.

## Breaks current behaviour

- "A recovery administrator assigns an owner to a private room from the tab": a recovery administrator who replaces an active owner reads that the owner stays in the room, no longer that they become a room manager. Nobody else sees the text. Embedding hosts and plugins are not affected.
- The two requirements of `private-rooms/server-contract` describe the server; the client shows nothing different.
- No row of `openspec/deviations.md` is touched.

## Impact

- `public/locales/*/Common.json` (one key, every language) and its `.meta`.
- `docs/private-rooms/organization-key.md`.
- `packages/shared/__mocks__/handlers/privacyroom/index.ts` and its contract tests.
- `packages/client/__tests__/portal-settings-organization-key-rooms.spec.ts` and the screenshot `rooms-assign-owner-acting.png`.
