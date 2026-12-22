# Proposal

## Why

The review of `feature/private-rooms-external-links` asks for client
changes before the branch is merged and released with v4.1.0. The secret of a
link must reach no report the page sends. Every link must still have its
address readable by the creator after the creation ends. The secret must be
passed on to managers without touching the settings of the link. The visitor
page and the editor must handle their failures quietly.

## What Changes

- An error report (`getCrashReport`), sent on its own by the error page or by
  hand from the report dialog, names the page address without the part after
  `#`.
- Creating a link ends either with the secret wrapped for its creator on the
  server or with the link revoked and the creation reported as failed. No
  link is left that nobody can copy again.
- Wraps of the secret that are sent beside what the user does, for managers
  who have none yet, carry the settings of the link as the server holds them
  just before the request. A link gone from the server gets none.
- A manager whose address of a link was already read on the page passes the
  secret on to managers without a wrap, as one who reads it the first time
  does.
- The visitor page reports a failed decryption with its message and no
  unhandled rejection. A folder listing that arrives after the visitor moved
  on is not shown.
- The editor's log of a failed key request of a link names the failure and
  leaves the request out.
- The route of the visitor page matches its path only in its own letter
  case, as the routes next to it do.
- The question asked when the link panel, or a key dialog other than key
  setup, is closed with unsaved input is confirmed with Common:CloseButton
  ("Close") instead of Common:CloseMenu ("Close menu"): neither is a menu.
  The shared default and Common:CloseMenu stay, since other panels use them.
- In a header too narrow for its label, as with the Info panel open, the key
  state indicator of a private room shows its padlock alone instead of being
  cut by the edge of the header. The padlock opens and closes with the state,
  so the state is not told by colour alone, and the label stays its tooltip.
- Creating a file in a private room with a locked key asks for the
  passphrase in the same page before the name dialog. No empty editor tab
  waits for an unlock asked in another tab, and the tab still opens on the
  user's Create, so no popup blocker stops it.
- An image, a video or a sound file reached through a link opens in the
  media viewer of the portal, decrypted in the page with the key of the
  link, instead of being drawn inside the list, and the list shows the
  icon of its format.

Out of scope, server side (`../server`, paired branch
`feature/private-rooms-external-links`), raised to the server owner in the
review:
- the keys of a link session handed to a visitor;
- reassignment of private rooms to the portal owner;
- the link type the checks of a link change rely on;
- an update of the wraps alone that leaves the settings of a link as they are.

The client re-read here narrows a concurrent change of the settings to the
time of one request. Only that server update closes it.

Needs a human decision, not planned here:
- a restricted content policy for the editor opened through a link, which
  needs nginx (`../buildtools`) and server work;
- whether the full policy that the visitor page falls back to when no private
  policy is configured is kept and written down;
- the proxies outside `../buildtools` (SaaS, helm).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: the visitor page requirement gains the
  error report and the letter case of its address. Two new requirements
  cover a new link whose creator wrap is not stored and the settings that
  wraps passed on carry.
- `private-rooms/file-operations`: the visitor requirement gains a failed
  decryption.
- `private-rooms/key-management`: the key dialogs other than key setup
  confirm their close question with Common:CloseButton.

## Impact

- `packages/shared/utils/crashReport.ts`
- `packages/shared/services/private-room/private-links.ts` and its tests
- `packages/shared/api/privacy` (reading the links of an item)
- the callers of `createPrivateItemLink`: `useShare`, `EditLinkPanel`,
  `contextOptionsStore/actions.helpers`, for the new failure message
- `packages/client/src/pages/PrivateLink/PrivateLinkContent.tsx`
- `packages/client/src/routes/client.js`
- `packages/doceditor/src/hooks/useFileEncryptionKeys.ts`
- locales: one new `Common` key with its `.meta` comment, in every language
- the close question of `EditLinkPanel` and of `PassphraseModal`,
  `RecoveryPhraseDisplayModal`, `RecoveryPhraseInputModal` and
  `KeyRotationDialog`, and their unit tests
- MSW handlers: the GET of the links of an item is already mocked
- No change in `../buildtools`.
