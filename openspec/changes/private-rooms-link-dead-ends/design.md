# Design

## Context

See proposal.md, "Why", for the two dead ends. The stand check of 2026-12-09 covered a signed-in user without a key, a user with a key, a guest, a DocSpace admin outside the room, a room manager, the owner and a visitor without an account.

What the code does today:

- The editor of an encrypted file opens the key of a link only when the address has both the `share` parameter and a valid secret after `#`. Without the secret it runs the key flow of a member (`useFileEncryptionKeys`), which ends in `no-key`, `no-access` or `error`. `Editor.tsx` renders each of these as one line under the bar, and `no-key` also opens `NoKeyDialog`.
- The server serves the editor configuration of such a file to a caller who is not a member. It allows this when the caller opened the link earlier: by the link session cookie, and for a signed-in caller also by the remembered link (`FileSecurity` adds the link ids of the `RecentByLink` tags to the subjects of the caller). Shared with me opens the editor with `share` and without the secret.
- `GET files/share/{key}` answers `isRoomMember` (`ExternalLinkHelper.GetEntryAndProcessAsync`, `../server/products/ASC.Files/Core/Helpers/ExternalLinkHelper.cs`). The flag is true only when `GetSharesAsync(room, [user])` finds an access record. A room has no access record for its owner: `FileStorageService.CreateRoomAsync` writes none, and the owner's rights come from `CreateBy`.
- The file keys route takes the opposite view. `GET files/file/{fileId}/publickeys` (`SecurityController.GetEncryptionAccess` → `EncryptionKeyPairDtoHelper.ReadsThroughLinkOnlyAsync`, `../server/products/ASC.Files/Core/Core/Entries/EncryptionKeyPairDto.cs`) treats as a member the owner (`room.CreateBy`) and any holder of a pure share other than `Restrict` or `None`. A member who sends a link token gets the answer of a member. So the owner on the visitor's page gets the member key set with no entry of the link, and the page shows `Common:PrivateLinkFileNotReady`.

No stashed design document covers these paths.

## Goals / Non-Goals

**Goals:**
- One page with a clear message, instead of the key dialog or a one-line page, for every non-member who reaches the editor of a linked file without the secret.
- The owner of a room treated as a member by the validation of a link, by the same rule as the file keys route.

**Non-Goals:**
- No change to the member states of the key flow, or to an editor address without `share`.
- No change to what Shared with me lists, or to how it labels an encrypted file.
- No attempt to recover the secret. It is never stored on the server or in the browser beyond the address.

## Decisions

### 1. The editor asks the link whether the caller is a member, before the member flow

When the address has `share` and no valid secret, the key flow first calls `validatePublicRoomKey(share)`, the same `GET files/share/{key}` it already calls for a visitor. If the answer names a working link of a private item (`isPrivate`, status `Ok` or `RequiredPassword`) and `isRoomMember` is false, the flow ends in a new state, `link-incomplete`. In every other case it goes on with the member flow as today. The status matters because `ExternalLinkHelper.ValidateAsync` returns before it computes `isRoomMember` for any other status: an expired link keeps its record and answers `isPrivate` with `isRoomMember` false even for a member.

- Rule chosen: membership decides, not the type of the caller. A member keeps a working editor with their own key, and every non-member gets the new page. That includes a visitor without an account, who has no member flow at all and today reaches `Common:SomethingWentWrong`.
- An invalid or expired link goes to the member flow. Such a link gives a non-member no editor configuration: the page of the server render already sends that case to `/share/private`. So only a member can reach the editor with it, and the member flow stays.
- Alternative rejected: running the member flow first and replacing its end states when `share` is present. The `no-key` dialog would open first, and the check would come too late.
- Alternative rejected: deciding from `share` alone. A member whose saved address carries a link key would lose the editor.

### 2. The page reuses the look of the visitor's page

The state renders `ErrorContainer` from `@onlyoffice/apps-ui-kit`, the component of the `/share/private` messages, with a header and a hint. It has no button. Proposed English text, to be confirmed:

- `Common:PrivateLinkOpenWholeHeader`: "Open this file through its link"
- `Common:PrivateLinkOpenWholeHint`: "This file was shared with you through a link. Open the whole address of the link you received, including the part after #."

The existing `Common:PrivateLinkIncompleteHeader` ("The link was copied incompletely") is not reused: the user who comes from Shared with me copied nothing. A button is left out, since the page has neither the address of the link nor a place that would help. Brand and product names are not in the text.

### 3. Backend: one membership rule for both routes

`ValidationInfo.IsRoomMember` shall follow the rule of `ReadsThroughLinkOnlyAsync`: the owner of the room (`CreateBy`), or a holder of a pure share other than `Restrict` or `None`. This also stops counting a record that grants no access. The client needs no code for it: the visitor's page already calls `goToRoom` when the flag is set, and the mock already has `setRoomMember`.

Alternative rejected: the client treating a 200 answer of a member route as membership. That would mean a second request on a page that must stay anonymous-safe, and it would leave two server rules in place.

## Risks / Trade-offs

- [A member reaches the editor through an address whose link is revoked or expired] → Only a working link can end in the new state (decision 1), so the member flow runs. Unit cases cover an expired and an invalid answer.
- [Until the backend change lands, the owner's editor address with `share` would show the new page] → With the backend task not done, the editor treats the owner as a non-member. Order: the client task that adds the state waits for the backend task, or is accepted with this known gap for the owner.
- [One more request on the editor page] → Only on the path with `share` and no secret, which is rare. The answer is not cached between attempts.

## Migration Plan

No data change. The client change ships with the next client build. The backend change ships with the server. If either is rolled back, the old one-line states come back for that path.
