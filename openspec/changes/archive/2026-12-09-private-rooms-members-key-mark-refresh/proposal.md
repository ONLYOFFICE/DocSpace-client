# Proposal

## Why

On the stand, a user invited into a private room while its members list was open showed `Common:NoKey` next to their name, although they held a key, until the page was reloaded. The list reads the room's key list once per room, so a member added after that read is taken for one without a key.

## What Changes

- The members list of a private room reads the room's key list again when the number of its members changes, so a member invited or removed while the list is open is marked by the current key list.

Out of scope:
- The group "Pending users" (`InfoPanel:ExpectUsers`). It holds members whose e-mail is not confirmed (activation status Pending), as in any room. The test users of the stand were made without confirming their e-mail, so they belong there.
- A change of a member's key while the list is open, which does not change the number of members: it shows after the list is opened again, as today.

No decision needs a human.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/room-membership`: the requirement "A member without a key is marked in the members list" gains the scenario of a member invited while the list is open. Found through `Common:NoKey` and `Common:NoEncryptionKeyMarkHint` in the members list of the info panel, and the room key list route `GET privacyroom/{roomId}/access`.

## Breaks current behaviour

- `private-rooms/room-membership`, "A member without a key is marked in the members list": a member invited into a private room while the list is open no longer carries `Common:NoKey` when they hold a key. This affects the owner and the room managers who invite. Nothing else changes.
- No row of `openspec/deviations.md` is touched.

## Impact

- Client: the members view of the info panel (`packages/client/src/pages/Home/InfoPanel/Body/views/Members/index.tsx`) and its unit test `Members.pendingAccess.test.tsx`.
- No server change: `GET privacyroom/{roomId}/access` is read as before, once more when the member count changes.
