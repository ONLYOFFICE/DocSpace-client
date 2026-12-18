# Design

## Context

Server facts, read through CodeGraph on `release/v4.1.0` of `../server` at `5dc47a7d78` after `codegraph sync` (2026-12-09):

- An encrypted file gets the tag that puts it into Shared with me only from `ExternalLinkHelper.MarkAsync` (`products/ASC.Files/Core/Helpers/ExternalLinkHelper.cs`), which `ValidateAsync` calls for a signed-in caller whose link opened (status `Ok`). It calls `FileMarker.MarkAsRecentByLink` (tag `RecentByLink` for the user) and `SocketManager.AddToSharedAsync`; for a room it also announces the room to the user (`CreateFolderAsync`).
- `EntryManager.MarkAsRecent` returns at once for an encrypted file (`if (file.Encrypted) return;`), so opening it in the editor adds no tag.
- `Tag.Recent` is otherwise used by `FileSharing.RemoveAceAsync`, which removes tags.
- Recent never lists an encrypted file. `EntryManager.GetEntriesAsync` builds Recent from the `Recent` tag only (`GetFilesByTagAsync` with `TagType.Recent`), while `MarkAsRecentByLink` saves `RecentByLink` and removes the user's `Recent` tag of the entry; Recent also keeps only the files under a room type or `USER` (`DocSpaceHelper.RoomTypes`), and a private room has no room type of its own.
- Shared with me reads the `RecentByLink` tags: `FileSecurity.GetUserOrderedSubjectsAsync` adds their links to the user's subjects when `GetSharesForMeAsync` asks for them, and the entry passes the `RootFolderType` filter (`VirtualRooms`).
- The `RecentByLink` tag also adds the link to the subjects of the user in `FileSecurity`. The pages of a link do not rely on it: the visitor's page and the editor send the key of the link in `Request-Token` on every request, and a visitor without an account, who has no tags, opens the same files.

So an encrypted file in Shared with me is always one the user reached through a link, and none is in Recent.

Checked on the stand (2026-12-09): a signed-in user of type User who is not a member opened the whole link of a file of a private room and found it in Shared with me, not in Recent. A user of type Guest got `shared: true` from the link validation but found it in neither; CodeGraph shows no Guest rule in `GetSharesForMeAsync` that explains it, so task 1.1 asks the backend team.

## Goals / Non-Goals

**Goals:** no Copy or Duplicate that cannot work; no such entries at all once the backend task lands.

**Non-Goals:** a readable title for such entries; the header menu and drag and drop.

## Decisions

### 1. The client reads the section, not the file

The menu withholds `copy-to` and `duplicate` for an encrypted file while the open section is Shared with me (`treeFoldersStore.isSharedWithMeFolder`). The item's own `rootFolderType` names the rooms section, not the list it is shown in, so it cannot tell. No request is added.

Alternative rejected: reading the file keys to see whether the user holds one. One request per menu, for a fact the section already gives.

### 2. Backend: no tag for an item of a private room

`ExternalLinkHelper.MarkAsync` shall not mark an item that is a private room or lies in one, and the Shared with me listing shall leave out the items of private rooms already marked, or the backend team removes those tags once. The choice between the two is theirs.

## Risks / Trade-offs

- [Until the backend task lands, entries stay in the lists] → They open the page that names the whole link (`private-rooms-link-dead-ends`) and offer no copy.
