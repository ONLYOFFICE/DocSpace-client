# Proposal

## Why

The owner and the room managers of a private room can copy the address of
every external link of the room, and the address carries the key to the
files (`private-rooms-external-links`, design decisions 14 and 15). When one
of them is removed, leaves or stops being a manager, the links stay and keep
working, and nothing tells the room that this person still knows their
addresses. The owner decided on 2026-11-16 that the interface names those
links at that moment and offers to revoke them. This part of task 3.4 of
`private-rooms-external-links` waits for the server, and is moved here on
2026-11-30 so that change can be archived with the release.

## What Changes

- Removing a member who could copy the addresses of the room's links, taking
  the manager role from them, and their leaving the room show, in the
  confirmation the action already has, the links of the room with the item
  each belongs to, say that the member still knows their addresses, and
  offer to revoke them in the same step. The action goes on whatever is
  chosen; nothing is revoked without that choice.
- A room with no link shows the confirmation as it is today.
- The requirement "Links are named when a member who knew them leaves" moves
  here from the `room-membership` delta of `private-rooms-external-links`,
  unchanged in substance.
- The server lists the external links of a private room with the item each
  belongs to, for the owner and the room managers.

Out of scope:
- Revoking the links without asking (rejected by the owner on 2026-11-16:
  the holders of a link would lose access for a change they have nothing to
  do with).
- Walking the tree of the room on the client to find the items with links
  (`externalLinksCount`): it reads every folder of the room for one
  confirmation, and duplicates what the server knows in one query.
- Links of a private room of another type than Custom, which has none
  (`private-rooms-external-links`, design decision 31).

Needs a human:
- The backend team: which form the listing takes (below), and when it
  lands on the server branch.
- The wording of the notice, written in the confirmation dialogs the
  client has, with no new screen or step (the owner's rule of 2026-11-30).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/room-membership`: adds "Links are named when a member who
  knew them leaves", moved from `private-rooms-external-links`.
- `private-rooms/server-contract`: adds the listing of the external links
  of a private room with the item each belongs to.

## Impact

- `../server`, by the backend team: today `GET
  api/2.0/privacyroom/{roomId}/access` (`PrivacyRoomController.
  GetUserKeysForRoom`, `EncryptionKeyDto`) answers a link with its id and
  `isLink` and no item, so the client can neither name a link nor revoke it
  (a revocation goes through its file, folder or room). Asked: either the
  item (id and whether it is a file) on each link entry of that answer, or
  one request that lists every link of the room with its item.
- Client: the confirmations of a removal (`RemoveUserConfirmationDialog`),
  of a role change (`updateRoomMemberRole` in the Members view,
  `User.tsx`) and of leaving a room (`LeaveRoomDialog`);
  `packages/shared/services/private-room/private-links.ts` for the listing
  and the revocation; the API module and its MSW handler; Common locale
  keys.
- Depends on `private-rooms-external-links` being archived first, so that
  the requirements of external links are in the main specs.
