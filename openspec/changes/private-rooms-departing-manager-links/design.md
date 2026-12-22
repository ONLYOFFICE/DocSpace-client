# Design

## Context

See proposal.md, "Why". The decisions this change carries out are
decisions 14 and 15 of `private-rooms-external-links` (the secret of a link
is wrapped for the owner and every room manager; a member who knew the
addresses leaves, the links stay and the interface warns), both taken by the
owner on 2026-11-16.

What the server answers today, read in `../server` at `00de2b074b` and on
the branch `feature/private-rooms-external-links` of 2026-11-30, which adds
only merges of `release/v4.1.0` since:

- `GET api/2.0/privacyroom/{roomId}/access`
  (`products/ASC.Files/Server/Api/PrivacyRoomController.cs`,
  `GetUserKeysForRoom`) answers `EncryptionKeyDto`
  (`products/ASC.Files/Core/ApiModels/ResponseDto/EncryptionKeyDto.cs`): for
  a link, `UserId` is the id of the link and `IsLink` is true. The entry has
  no field for the room, folder or file the link belongs to.
- A link is revoked through its item: the client sends the link id with the
  access `None` to the links of the file, the folder or the room
  (`revokePrivateItemLink` of `private-links.ts`). Without the item the
  client cannot revoke a link it only knows by id.

What the client has today, read on the client branch at `a1aac1a1507`:

- Removing a member of a private room opens `RemoveUserConfirmationDialog`
  with the kind `encryptedRoom` (`User.tsx`, `onOptionClick`).
- A role change calls `updateRoomMemberRole` at once, with no confirmation
  (`User.tsx`, `onOptionClick` and `updateRole`).
- Leaving a room opens `LeaveRoomDialog`.

## Goals / Non-Goals

**Goals:**
- Name the links of the room, each with its item, in the confirmation of a
  removal, of leaving and of a lowered role, and revoke the ones chosen.
- Keep the action going whatever is chosen, and whether the links could be
  read or not.

**Non-Goals:**
- Any change to who can copy an address, to the wraps of a secret, or to
  the deletion of the wraps of a user who stops managing links, which the
  server does already (`private-rooms-external-links`, design.md, the read of
  `FileSharingHelper.GetLinkManagersAsync`).
- A notice for a member who could not copy the addresses (a member with a
  lower role); they never had them.

## Decisions

1. **The notice lives in the confirmations the client has.** The removal
   uses `RemoveUserConfirmationDialog`, leaving uses `LeaveRoomDialog`; both
   get a block with the list of links (title and item name) and one choice,
   "revoke these links", off by default. Alternative: a dialog of its own
   after the action. Rejected: a new step for every removal, against the
   owner's rule of 2026-11-30 (no new screens or steps).
2. **A lowered role is confirmed only while the room holds links (decided
   by the owner on 2026-11-30).** It opens the removal confirmation with the
   wording of a role change; a room without links changes the role at once,
   as today. Alternatives: a toast after the change with "revoke links" (can
   be missed, and the list opens apart from the action), or no notice for a
   role change (leaves the case the decision names uncovered). Both
   rejected by the owner.
3. **The links are read when the confirmation opens, with the request of
   the server-contract delta.** One request answers every link of the room
   with its item; the client does not walk the room. While it is pending the
   confirmation shows the kit's loader in the block; a failed read shows the
   text of the scenario "Links cannot be listed" and lets the action go on.
4. **The revocation goes first, the action second.** The chosen links are
   revoked one by one with `revokePrivateItemLink`; a link that fails to be
   revoked is named in a toast, and the action still goes on, as the
   requirement says it goes on whatever is chosen. Revoking after the action
   would need the rights the departing member is losing when that member is
   the one leaving.
5. **The request asked of the backend team.** Either form serves the
   client: the item (id and whether it is a file) on each link entry of
   `GET privacyroom/{roomId}/access`, or a request of its own answering
   every working link of the room with its item. The server-contract delta
   states the behaviour, not the route; the route and the DTO are recorded
   here once the backend team answers, and the MSW handler follows the
   server as read through CodeGraph, never ahead of it.

## Risks / Trade-offs

- [A manager leaving the room is asked about links they may want to keep
  working] → The choice is off by default and the action goes on; the
  requirement makes it a choice, never an automatic revocation.
- [The list of a large room is long] → The block lists the links in a
  scrolling area of the dialog with their count in the heading; the number
  is bounded by the link limits of each item.
- [The backend answer comes after the release] → The change stays open with
  task 1.1 first; nothing on the client changes before the request exists.

## Open Questions

- The texts of the block, the choice and the failed read: written with the
  keys, in the dialogs the client has, when task 2.2 starts.
