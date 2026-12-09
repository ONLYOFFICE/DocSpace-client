# Design

## Context

Server facts, read through CodeGraph on `release/v4.1.0` of `../server` at `5dc47a7d78` after `codegraph sync` (2026-12-09):

- An encrypted file gets the tags that put it into Shared with me and Recent only from `ExternalLinkHelper.MarkAsync` (`products/ASC.Files/Core/Helpers/ExternalLinkHelper.cs`), which `ValidateAsync` calls for a signed-in caller whose link opened (status `Ok`). It calls `FileMarker.MarkAsRecentByLink` (tag `RecentByLink` for the user) and `SocketManager.AddToSharedAsync`; for a room it also announces the room to the user (`CreateFolderAsync`).
- `EntryManager.MarkAsRecent` returns at once for an encrypted file (`if (file.Encrypted) return;`), so opening it in the editor adds no tag.
- `Tag.Recent` is otherwise used by `FileSharing.RemoveAceAsync`, which removes tags.
- The `RecentByLink` tag also adds the link to the subjects of the user in `FileSecurity`. The pages of a link do not rely on it: the visitor's page and the editor send the key of the link in `Request-Token` on every request, and a visitor without an account, who has no tags, opens the same files.

So an encrypted file in Shared with me or Recent is always one the user reached through a link.

## Goals / Non-Goals

**Goals:** no Copy or Duplicate that cannot work; no such entries at all once the backend task lands.

**Non-Goals:** a readable title for such entries; the header menu and drag and drop.

## Decisions

### 1. The client reads the section, not the file

The menu withholds `copy-to` and `duplicate` for an encrypted file while the open section is Shared with me or Recent (`treeFoldersStore.isSharedWithMeFolder`, `isRecentFolder`). The item's own `rootFolderType` names the rooms section, not the list it is shown in, so it cannot tell. No request is added.

Alternative rejected: reading the file keys to see whether the user holds one. One request per menu, for a fact the section already gives.

### 2. Backend: no tag for an item of a private room

`ExternalLinkHelper.MarkAsync` shall not mark an item that is a private room or lies in one, and the Shared with me and Recent listings shall leave out the items of private rooms already marked, or the backend team removes those tags once. The choice between the two is theirs.

## Risks / Trade-offs

- [Until the backend task lands, entries stay in the lists] → They open the page that names the whole link (`private-rooms-link-dead-ends`) and offer no copy.
