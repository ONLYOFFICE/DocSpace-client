# Design

## Context

See proposal.md, "Why", for the two dead ends. The stand check of 2026-12-09 covered a signed-in user without a key, a user with a key, a guest, a DocSpace admin outside the room, a room manager, the owner and a visitor without an account.

What the code does today:

- The editor of an encrypted file opens the key of a link only when the address has both the `share` parameter and a valid secret after `#`. Without the secret it runs the key flow of a member (`useFileEncryptionKeys`), which ends in `no-key`, `no-access` or `error`. `Editor.tsx` renders each of these as one line under the bar, and `no-key` also opens `NoKeyDialog`.
- The server serves the editor configuration of such a file to a caller who is not a member. It allows this when the caller opened the link earlier: by the link session cookie, and for a signed-in caller also by the remembered link (`FileSecurity` adds the link ids of the `RecentByLink` tags to the subjects of the caller). Shared with me opens the editor with `share` and without the secret.
- `GET files/share/{key}` answers `isRoomMember` (`ExternalLinkHelper.GetEntryAndProcessAsync`, `../server/products/ASC.Files/Core/Helpers/ExternalLinkHelper.cs`). The flag is true only when `GetSharesAsync(room, [user])` finds an access record. A room has no access record for its owner: `FileStorageService.CreateRoomAsync` writes none, and the owner's rights come from `CreateBy`.
- The file keys route takes the opposite view. `GET files/file/{fileId}/publickeys` (`SecurityController.GetEncryptionAccess` → `EncryptionKeyPairDtoHelper.ReadsThroughLinkOnlyAsync`, `../server/products/ASC.Files/Core/Core/Entries/EncryptionKeyPairDto.cs`) treats as a member the owner (`room.CreateBy`) and any holder of a pure share other than `Restrict` or `None`. A member who sends a link token gets the answer of a member. So the owner on the visitor's page gets the member key set with no entry of the link, and the page shows `Common:PrivateLinkFileNotReady`.

No stashed design document covers these paths.

The server facts above were read on `release/v4.1.0` of `../server` at `5dc47a7d78` (2026-12-09).

## Goals / Non-Goals

**Goals:**
- One page with a clear message, instead of the key dialog or a one-line page, for every non-member who reaches the editor of a linked file without the secret.
- The owner of a room treated as a member by the validation of a link, by the same rule as the file keys route.

**Non-Goals:**
- No change to the member states of the key flow, or to an editor address without `share`.
- No change to what Shared with me lists, or to how it labels an encrypted file.
- No attempt to recover the secret. It is never stored on the server or in the browser beyond the address.

## Decisions

The owner decided decisions 2 and 4 on 2026-12-09 and confirmed the text of decision 2. They also chose that the client does not wait for the backend; decision 1 meets that without a membership rule of its own.

### 1. The editor asks the file keys route whether the caller is a member

When the address has `share` and no valid secret, the key flow first reads `GET files/file/{fileId}/publickeys` (`getFilePublicKeys`, the call of the visitor path). The request carries the link key in `Request-Token`, which the request client takes from the `share` parameter of the address. If the answer holds an entry with `isLink` true, the caller reads the file only through the link: the flow ends in a new state, `link-incomplete`. Otherwise the flow goes on with the member flow as today.

The server decides the answer (`SecurityController.GetEncryptionAccess` → `EncryptionKeyPairDtoHelper`, `../server/products/ASC.Files/Core/Core/Entries/EncryptionKeyPairDto.cs`). A caller without an account, or one for whom `ReadsThroughLinkOnlyAsync` is true, gets `GetLinkSessionKeysAsync`: one entry of the link (`IsLink` mapped to true) and the members' public keys. The owner of the room (`CreateBy`) and a holder of a pure share other than `Restrict` or `None` get the member key set, which has no link entry.

- Rule chosen: the server's own membership rule of the file keys route, which already names the owner a member. The editor works for the owner before the backend task of decision 3. The client adds no rule of its own.
- A visitor without an account has no member flow. If the request fails for them, the flow also ends in `link-incomplete`, instead of `Common:SomethingWentWrong`. For a signed-in caller a failed request goes on to the member flow, which ends in its own states.
- Alternative rejected: `GET files/share/{key}` and its `isRoomMember`. That flag names the owner no member until the backend task lands. It is also not computed for an expired link, so a member with an expired link would be taken for a visitor.
- Alternative rejected: running the member flow first and replacing its end states when `share` is present. The `no-key` dialog would open first, and the check would come too late.
- Alternative rejected: deciding from `share` alone. A member whose saved address carries a link key would lose the editor.

### 2. The page reuses the look of the visitor's page

The state renders `ErrorContainer` from `@onlyoffice/apps-ui-kit`, the component of the `/share/private` messages, with a header and a hint:

- `Common:PrivateLinkOpenWholeHeader`: "Open this file through its link"
- `Common:PrivateLinkOpenWholeHint`: "This file was shared with you through a link. Open the whole address of the link you received, including the part after #."

The existing `Common:PrivateLinkIncompleteHeader` ("The link was copied incompletely") is not reused: the user who comes from Shared with me copied nothing. Brand and product names are not in the text.

### 3. Backend: one membership rule for both routes

`ValidationInfo.IsRoomMember` (`ExternalLinkHelper.GetEntryAndProcessAsync`) shall follow the rule of `ReadsThroughLinkOnlyAsync`: the owner of the room (`CreateBy`), or a holder of a pure share other than `Restrict` or `None`. This also stops counting a record that grants no access. The visitor's page needs no code for it: it already calls `goToRoom` when the flag is set, and the mock already has `setRoomMember`.

### 4. A button to Documents for signed-in users who are not guests

The page offers `Common:GoToSection` with `sectionName` set to `Common:Documents`, as the other "go to a section" buttons of the client do (decided by the owner on 2026-12-09, over the rule of `.claude/rules/i18n.md` on nouns passed as variables), which opens the Documents section of the portal: the personal folder route of the client. It is not shown to a visitor without an account, who has no portal to go to. It is also not shown to a guest. The server gives a guest a personal folder id (`GlobalFolder`, `IsGuestAsync` branch), but whether a guest sees a Documents section in the client is not settled here, so the page does not offer one. The editor reads the user's type from the user it already loads.

### 5. One look for every page in place of an encrypted file

Decided by the owner on 2026-12-09, from the design canvas (artboards `MixEd*` and `MixVisPassword`). No new component is built:

- `KEY_FLOW_ENDS` in `Editor.tsx` gives each state a header key, an optional hint key and the action it already has.
- Its one render branch shows `ErrorContainer` (`hideLogo`) inside `EditorMessage`, in place of the plain `<div>`. `EditorMessage` keeps the quota bar on top.
- Loading shows the ui-kit `Loader` (`track`, 48px) instead of `Common:LoadingProcessing`.
- `LinkPasswordForm` is wrapped in `FormWrapper` under `PortalLogo`, as on `/share/private`.

| State | Header | Hint | Button |
|---|---|---|---|
| unlock-cancelled | `PrivateRoomLockedBarTitle` ("Your key is locked", the title of the locked bar of a private room) | `EncryptedFileUnlockToOpen` | `UnlockKey` |
| no-key | `EncryptionKeyMissingHeader` (new) | `EncryptionKeyMissingHint` (new) | none; the key dialog stays |
| load-failed | `EncryptionKeysLoadFailedHeader` (new) | `EncryptionKeysLoadFailedHint` (new) | `TryAgain` |
| key-replaced | `EncryptedFileCannotOpenHeader` (new) | `EncryptedFileKeyReplacedHint` (new) | none |
| no-access | `EncryptedFileNoAccessYet` | none | none |
| error | `SomethingWentWrong` | none | none |
| link-incomplete | `PrivateLinkOpenWholeHeader` (new) | `PrivateLinkOpenWholeHint` (new) | `GoToSection` with `Documents`, decision 4 |

The English text of the new keys is that of the artboards. The design's header of the locked state reads "Your encryption key is locked"; the owner chose on 2026-12-09 to reuse the title of the locked bar instead of a new key. The design's button reads "Unlock key", while the shared `Common:UnlockKey` reads "Unlock" and stays so. The combined keys the states use today stay in `Common`, since other places use them.

No screenshots are added for the states: `ErrorContainer` brings the theme and the narrow layout itself. The unit cases check the keys, and the E2E cases check the test ids.

## Risks / Trade-offs

- [`ErrorContainer` inside the padded `EditorMessage` may not fit a phone screen] → It is checked by hand on the stand at phone width during task 2.5. `isEditor` is the fallback if it does not fit.

- [A member reaches the editor through an address whose link is revoked or expired] → The file keys route answers a member with the member key set whatever the state of the link, so the member flow runs. A unit case covers it.
- [One more request on the editor page] → Only on the path with `share` and no secret, which is rare. The member flow that follows reads its own route, so the answer is not reused.
- [The visitor's page still treats the owner as a visitor until the backend task lands] → Decision 3. The editor is not affected (decision 1).

## Migration Plan

No data change. The client change ships with the next client build. The backend change ships with the server. If either is rolled back, the old one-line states come back for that path.
