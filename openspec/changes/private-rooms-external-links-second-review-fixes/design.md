# Design

## Context

See proposal.md for the motivation. The eight items are local: each lives in
one module and none depends on another. No stashed design document covers
external links; the decisions of the feature are in the archived
`2026-11-30-private-rooms-external-links/design.md` and in
`private-rooms-external-links-review-fixes/design.md`, and the code matches
both except where this change says otherwise (decision 6).

What the code does today, read on the branch:
- `EditLinkPanel`: `onSave` sets `isLoading`, which disables the button; the
  `keydown` listener calls `onSave` for Enter without reading it.
- `useShare.fetchLinks`: one `requestRunning` ref lets a single request run.
  A call made for another selection while it runs returns at once, and the
  running one applies its answer. Nothing clears the ref when the request
  throws. This branch added an awaited `refreshPrivateLinksReadiness` inside.
- `VisitorMediaViewer.onClickDownload` ends in `.catch(() => undefined)`;
  `VisitorFile.onDownload` shows the toast.
- `readPrivateLinkAddress`: an address the page read before is returned from
  the module map before `requireUnlock`.
- `VisitorFolder`: `if (failed) return <Text>` stands before the header that
  holds Common:Back.
- `index.html` adds the page policy for `/\/share\/private\/?$/`;
  `isPublicPreview` compares the path with `"/share/private"`. The route
  matches both spellings.
- `withQuickButtons.getPrivateLinksCount` returns `externalLinksCount` when
  it is a number; a click on the mark of a file or a folder asks for the
  Share tab, which `canManagePrivateLinks` hides in the archive.
- `openVisitorLink` calls `deriveLinkProof` and then `openLinkKey`; each
  runs `deriveSealAndProof`, which stretches the password with argon2id.

## Goals / Non-Goals

**Goals:**
- Each item fixed in the module that owns it, with a unit test next to it.
- No new locale key, no new dependency, no change of a request.

**Non-Goals:**
- A shared helper for the three places that copy an address (`useShare`,
  `Members/LinkRow`, `contextOptionsStore/actions.helpers`). They differ in
  what they refresh first; merging them is a change of its own.
- A retry control or paging on the visitor page.
- Clearing the addresses the page holds when the key locks. Decision 4 makes
  the read ask for the unlock instead, which needs no subscription.

## Decisions

1. **A ref guards the save of the link panel, not the `isLoading` state.**
   `onSave` returns at once while a ref says a save runs, and clears it in
   its `finally`. A state read inside the `useCallback` would be the value of
   the render that made the callback, so two Enter presses in one render
   would both pass.
   - Alternative: read `isLoading` in the `keydown` listener only. Rejected:
     the guard belongs to the action, whoever calls it.

2. **Every read of the links carries a number; only the latest is applied.**
   `fetchLinks` takes the next number from a ref, and after each `await`
   returns when a later call took another one. The `requestRunning` ref goes
   away, so a failed read blocks nothing. The loading state is cleared in a
   `finally` of the latest call only.
   - Alternative: keep `requestRunning`, add `try/finally` and compare the id
     of the selection after the await. Rejected: the links of the new
     selection would still not be read, since its call returned early.
   - Cost: two effects that fire in one render send two requests. They did
     not before. The second answer wins; the list is small.

3. **The viewer's download shows the toast of the list.** The same
   `toastr.error(t("Common:PrivateLinkDecryptFailed"))` in the `catch`.

4. **`readPrivateLinkAddress` asks for the unlock before the known
   address.** The known branch takes the key the page holds
   (`SecretStorage.getCached`) and otherwise awaits `requireUnlock(userId)`,
   returns null when that is dismissed, then passes the secret on and
   returns the address. Right after a creation the key is unlocked and
   nothing is asked.
   `shareLinkSecretsWithManagers` already calls it only while
   `SecretStorage.hasUnlocked(userId)`, so a listing still asks for nothing
   (review-fixes decision 4 holds). `canReadPrivateLinkAddress` stays as it
   is: the address can be read, after the unlock.

5. **A failed folder renders its header.** `VisitorFolder` draws the header
   with Common:Back (shown while `path.length > 1`) and puts
   Common:LinkNoLongerAvailable where the list would be. The title is empty
   while no listing was read.

6. **One predicate names the visitor page.** `privateLinkPage.ts` exports
   `isPrivateLinkPage(pathname)`, the pattern of `index.html`
   (`/\/share\/private\/?$/`). `isPublicPreview` calls it. `index.html`
   cannot import, so `private-link-policy.test.ts` runs the script of the
   page and the predicate over one table of paths and expects the same
   answer for each. This corrects decision 7 of the review-fixes design,
   which says the pattern of `index.html` matches the path exactly: it also
   takes a closing slash and any prefix.
   - Alternative: make `index.html` exact. Rejected: the route answers the
     path with the slash, and a page without its policy is the worse side to
     err on.

7. **No mark for a file or a folder under the Archive root.**
   `getPrivateLinksCount` returns 0 for an item that is not a room and whose
   `rootFolderType` is `FolderType.Archive`. The room keeps its count and
   opens Members, where `managesArchivedLinks` lists the links as not
   working. Server fact behind it: `FileEntryDto` answers `externalLinksCount`
   under the Archive root as well
   (`products/ASC.Files/Core/ApiModels/ResponseDto/FileEntryDto.cs`:
   `GetPrivateLinksCountAsync` takes the room for
   `RootFolderType is FolderType.VirtualRooms or FolderType.Archive`, line
   712; the doc comment of `ExternalLinksCount`, line 115, says a link that
   a gate keeps closed, an archived room among them, still counts).

8. **One derivation per opening.** `link-key.ts` gains
   `deriveLinkOpening(secret, password)`, which runs `deriveSealAndProof`
   once and returns the proof (base64) and `open(material)`, the body of
   `openLinkKey` with the seal passphrase it already holds. `deriveLinkProof`
   and `openLinkKey` stay as callers of the same internals for the sides that
   need one value. `openVisitorLink` uses the new function; the editor opens
   a link through `openVisitorLink` too. The proof buffer is zeroed as today;
   the seal passphrase lives until `open` ran or the opening is dropped.
   - Alternative: an optional precomputed passphrase as a fourth argument of
     `openLinkKey`. Rejected: it puts the passphrase in the hands of every
     caller.

9. **The editor decides the mobile app as it decides the key.**
   `useDeepLink` treats the page as a visitor's when the address has `share`
   and either the file is encrypted or `readLinkSecret` reads a secret after
   `#`, the test `useFileEncryptionKeys` applies before it opens a link. For
   such a page it neither shows the page of the app nor calls `getDeepLink`,
   also under `DeepLinkType.App`. `getDeepLink` cuts its `originalUrl` at
   `#` for every caller, in the one place both callers pass through, as
   `getCrashReport` does for the address of a report.
   - Alternative: decide by the encryption of the file alone. Rejected: a
     member of the room is offered the app today, and the helper sends the
     display name of an encrypted file for that case.

10. **The reasons of an invitation that invited nobody live in the footer.**
    The live region `invite_panel_not_invited` moves from the top of
    `ModalDialog.Body` into `ModalDialog.Footer`, in a column with the row
    of the two buttons under it, in the client panel and in the SDK panel.
    The body gives the height up by itself and the list of invitees, which
    measures the body, follows it. The region stays mounted while empty, so
    assistive technology hears the reasons arrive.
    - Alternative: the end of the body, under the list. Rejected: the list
      is positioned absolutely over the rest of the body and sizes itself
      from it, in two modes; a block under it needs that arithmetic changed.
    - Cost: the divider of the footer runs above the reasons, not between
      them and the buttons.

## Risks / Trade-offs

- [Decision 2 lets two reads of the links run at once] -> Only the latest is
  applied; the unit test of the changed selection pins the order.
- [Decision 4 asks for the unlock where a copy worked without it] -> That is
  the behaviour the main spec states; the E2E case of a copied address runs
  with an unlocked key and stays green.
- [Decision 8 keeps the seal passphrase for the time of the server's answer]
  -> The secret it comes from is in the address for the life of the page
  already.
- [Decision 7 hides a count the server answers] -> The count is right; it has
  no place to lead to. Decided by the owner on 2026-12-02, see proposal.md.
