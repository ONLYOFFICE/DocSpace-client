# Design

## Context

See proposal.md for the motivation. The client parts touched:

- `getCrashReport` (`packages/shared/utils/crashReport.ts`) builds every error
  report: the one the error page sends on its own and the one the report
  dialog sends by hand. Its `errorUrl` is the whole `location.href`.
- `createPrivateItemLink` (`private-links.ts`) stores the link, then makes
  the wraps of its secret in a second request through `storeSecretWraps`.
  That function turns any failure into "the link as it was", so the creation
  goes on without the creator's wrap.
- `storeSecretWraps` repeats the settings of the link in its request,
  because the server writes the options of the record from the request
  whatever it held. `FileSharing.SetAceObjectAsync` and `SetPrivateLinkAsync`
  in `products/ASC.Files/Core/Utils/FileSharing.cs` call
  `fileSecurity.ShareAsync(..., w.FileShareOptions, ...)`. When it runs
  beside what the user does, the settings come from the listing the page
  holds.
- `readPrivateLinkAddress` returns an address already read on the page
  before it looks at `managersWithoutLinkSecretWrap`.
- The links of an item are read with `GET files/file/{id}/links`,
  `GET files/folder/{id}/links` and `GET files/rooms/{id}/links?type=1`
  (external links). The room route is `VirtualRoomsController.GetRoomLinks`
  in `products/ASC.Files/Server/Api/VirtualRoomsController.cs`: at most 100
  links, filtered by `LinkType`. The MSW handlers mock the same three GETs
  (`__mocks__/handlers/privacyroom/privateLinks.ts`).

No stashed design document covers these points.

## Goals / Non-Goals

**Goals:** the behaviour in the delta specs, without new server contract.

**Non-Goals:** a wraps-only update on the server, the editor's content
policy, any change in `../buildtools` (see proposal).

## Decisions

1. **Strip the fragment in `getCrashReport`, not at each sender.** Every
   report is built there, so one place covers the error page, the report
   dialog and the toast report: `origin + pathname + search`. The fragment is
   dropped for every page, not only private links. It carries no diagnosis
   worth a secret.
   - Alternative: drop the report on `/share/private` and in the editor.
     Rejected, because the report still has value there.

2. **A failed creator wrap revokes the link** instead of keeping the
   leave-page guard and showing the address, as the review suggested.
   - Kept guard: it protects nothing once the page stays open but the
     request has already failed, and the link would still be lost after any
     later reload.
   - Revoking: no half-made link can be shared at all. The creation fails
     with the new key `Common:PrivateLinkNotSaved` and can simply be
     repeated.
   - How it works: in the creation path `storeSecretWraps` throws. A missing
     wrap for the caller in the answer counts as a failure too.
     `createPrivateItemLink` then revokes the link (best effort), forgets its
     address, and throws `PrivateLinkNotSavedError`.
   - The three callers map that error to the key. Every other error keeps
     the message it shows today.

3. **Re-read the link before a background wrap request.** In the
   background path `storeSecretWraps` first reads the links of the item
   (the GETs above) and takes the settings of the link from there. When the
   link is gone, nothing is sent. The creation path sends the settings it
   has just stored and reads nothing.
   - Alternative: wait for a server update of the wraps alone. Out of reach
     for this change and recorded in the proposal. The re-read leaves a
     window of one request.

4. **An address already read still passes the secret on**, only while the
   key is unlocked (`SecretStorage.getCached`), so a listing never asks for
   an unlock. The secret is the part of the known address after `#`.

5. **Visitor page.** `decrypt` catches and shows
   `Common:PrivateLinkDecryptFailed`. The folder listing runs in an effect
   with a `cancelled` flag, as the name lookup next to it does.

6. **Editor log.** It logs the HTTP status or the error message, not the
   error object, which holds the request with the proof.

7. **Route.** `caseSensitive: true` on `/share/private`. nginx and the
   pattern of `index.html` already match the path exactly.

## Risks / Trade-offs

- [The revocation after a failed wrap fails as well (no network)] → The
  link stays listed without a wrap, and its address cannot be copied by
  anyone. A manager revokes it from the list. Nobody was ever given that
  address.
- [The re-read adds one GET per background wrap request] → It runs only
  when a link lists managers without a wrap, which is rare.
- [Another manager changes the link between the GET and the PUT] → The
  server work in the proposal closes this window.
