# Proposal

## Why

A second pass over `feature/private-rooms-external-links`, made before the
branch review, read the code of the links again and checked it against
`../server`. It left eight places where the page shall behave more plainly
than it does: a link made once per confirmation, a list of links that is
always the one of the selected item, failures a visitor can see and get out
of, and one opening of a link that costs one stretch of its password.

## What Changes

- A new link is created once per confirmation of the link panel. Enter
  pressed again while the creation runs starts nothing.
- The links shown for an item are the links of that item. An answer that
  arrives after the selection moved on is not shown, the links of the new
  selection are read, and a failed read does not stop the next one.
- A download from the media viewer of the visitor page that cannot be
  decrypted shows Common:PrivateLinkDecryptFailed, as a download from the
  list does.
- The address of a link is given to a manager after the unlock in every
  case, also when the page has read that address before. The main spec asks
  this already (room-membership, "Address of an existing link is copied by
  the owner and the managers", scenario "Key locked"); no requirement
  changes.
- A folder of a link that cannot be read keeps the header of the list with
  Common:Back, so a visitor returns to the folder above.
- The page of a visitor is the same page with and without a closing slash in
  its path: the page policy and the layout of a public page both apply to
  both spellings.
- A file or a folder of an archived private room carries no mark of links.
  The room keeps its mark, which opens the list of the links it held.
- Opening a link with a password stretches the password once. The proof and
  the key that opens the sealed key come from one derivation. No requirement
  changes: the outcome of an opening is the same.
- Added on the reviewer's note after the first eight: a visitor of an
  external link opens a document in the browser on a phone and on a tablet
  as on a desktop, and is not offered the mobile app, which does not open a
  file with the key of a link. The address handed to the app carries no part
  after `#`, for every document.
- Added on the reviewer's note as well: the reasons an invitation into a
  private room invited nobody are shown above the buttons of the invite
  form, where the inviter looks next, and no longer above the list. The
  client panel and the SDK panel both move them.

Out of scope:
- The server (`../server`, paired branch
  `feature/private-rooms-external-links`). Nothing here needs server work.
- What the first review settled and the second pass found again: the trust
  in the keys the server lists (encryption-core, "No protection against an
  active server"), the revocation after a failed creator wrap, the settings
  of a link sent again with a wrap, and the invite panel that closes before
  the keys are wrapped.
- Paging of a folder of more than 100 entries on the visitor page.
- The text shown in the data reassignment dialog for a refused change of
  type. The second pass first took its branch for unreachable; the dialog
  also serves the change of type, which the server does refuse
  (`UserController.StartUserTypeUpdate`), so it stays.

Decisions that needed a human, taken on 2026-12-02:
- A file or a folder of an archived private room carries no mark of links.
  A mark that leads to a list of links shown as not working, as the room has
  in its Members tab, was the alternative; no place lists the links of such
  an item today.
- A folder that cannot be read on the visitor page gets the way back and no
  retry control.

No decision is open.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/room-membership`: a link is created once per confirmation;
  the links shown belong to the selected item; a file or a folder of an
  archived private room carries no mark of links; the reasons kept in the
  invite form stand above its buttons.
- `private-rooms/file-operations`: a failed download from the media viewer of
  a visitor is reported; a folder of a link that cannot be read keeps the way
  back.
- `private-rooms/encryption-core`: the page of a visitor is one page with and
  without a closing slash.
- `private-rooms/editor-integration`: a visitor of an external link is not
  offered the mobile app; the address handed to the app carries no part after
  `#`.

## Impact

- `packages/shared/dialogs/EditLinkPanel/index.tsx` and its test.
- `packages/shared/components/share/hooks/useShare.tsx` and
  `hooks/__tests__/useShare.privateLinks.test.tsx`.
- `packages/client/src/pages/PrivateLink/VisitorMediaViewer.tsx`,
  `PrivateLinkContent.tsx` and `__tests__/PrivateLink.test.tsx`.
- `packages/shared/services/private-room/private-links.ts`,
  `private-link-visitor.ts` and their tests.
- `packages/shared/services/encryption/link-key.ts` and
  `__tests__/link-key.test.ts`.
- `packages/shared/utils/privateLinkPage.ts`, `utils/common.tsx`,
  `packages/client/config/plugins/private-link-policy.test.ts`.
- `packages/client/src/HOCs/withQuickButtons.js` and a test next to it.
- `packages/doceditor/src/hooks/useDeepLink.ts`,
  `src/components/deep-link/DeepLink.helper.ts` and tests next to them.
- `packages/client/src/components/panels/InvitePanel/index.js`,
  `packages/sdk/src/app/(rooms)/_components/invite-panel/index.tsx`, their
  `InvitePanel.module.scss` and their tests.
- E2E: `packages/client/__tests__/private-room-external-links.spec.ts`.
  `packages/doceditor/__tests__/private-room-editor.spec.ts`.
- No new locale key, no API change, no dependency.
