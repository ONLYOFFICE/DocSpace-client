# Tasks

## 1. Error report

- [x] 1.1 `getCrashReport` names the page address without the part after `#`. Verify: a case in `packages/shared/utils/crashReport.test.ts` that sets a hash and expects `errorUrl` without it, and no field of the report carrying it (`cd packages/shared && pnpm exec vitest run utils/crashReport.test.ts`).

## 2. Creation of a link

- [x] 2.1 Add `Common:PrivateLinkNotSaved` ("The link could not be created. Try again.") with its `.meta` comment (`translate-comments`), and translate it into every language (`translate-key`). Verify: `cd common/tests && npx vitest run test/locales.test.js`.
- [x] 2.2 A creation whose creator wrap is not stored revokes the link and throws `PrivateLinkNotSavedError`. `useShare`, `EditLinkPanel` and `contextOptionsStore/actions.helpers` show `Common:PrivateLinkNotSaved` for it. Verify: cases in `packages/shared/services/private-room/__tests__/private-links.test.ts` for a failed wrap request, an answer without the caller's wrap, and a failed revocation (`cd packages/shared && pnpm exec vitest run services/private-room/__tests__/private-links.test.ts`).

## 3. Wraps passed on

- [x] 3.1 A background wrap request reads the links of the item first and sends the settings the server holds. It sends nothing for a link that is gone. Verify: cases in `private-links.test.ts` where the listed end date differs from the served one, and where the link is missing from the GET.
- [x] 3.2 An address already read on the page passes the secret on to managers without a wrap while the key is unlocked, and asks for no unlock. Verify: a case in `private-links.test.ts` with a cached address and a manager without a wrap.

## 4. Visitor page, editor, route

- [x] 4.1 A failed decryption on the visitor page shows `Common:PrivateLinkDecryptFailed` without an unhandled rejection, and a folder listing that is no longer current is not applied. Verify: cases in `packages/client/src/pages/PrivateLink/__tests__/PrivateLink.test.tsx` (`cd packages/client && pnpm exec vitest run src/pages/PrivateLink`).
- [x] 4.2 The editor's log of a failed key request of a link names the status or message only. Verify: `cd packages/doceditor && pnpm exec tsc --noEmit` and a read of the log line.
- [x] 4.3 `/share/private` is matched case-sensitively. Verify: `cd packages/client && pnpm exec tsc --noEmit` and the route entry next to `/Products/Files/`.

## 5. Integration

- [x] 5.1 Type-check shared, client and doceditor (`pnpm exec tsc --noEmit` in each), and run `pnpm exec playwright` for `private-room-external-links.spec.ts` in Docker. Verify: both are green.

## 6. Close question of the link panel and the key dialogs

- [x] 6.1 The passphrase, recovery phrase (display and input) and key rotation dialogs confirm their close question with `Common:CloseButton`. Verify: their unit tests expect the button by that name (`cd packages/shared && pnpm exec vitest run dialogs`, `cd packages/client && pnpm exec vitest run src/pages/Profile/Section/Body/sub-components/keys-management`).
- [x] 6.2 The link panel confirms its close question with `Common:CloseButton`. Verify: a case in `packages/shared/dialogs/EditLinkPanel/EditLinkPanel.test.tsx` that closes the panel with a change and finds the button by that name.

## 7. Key state indicator in a narrow header

- [x] 7.1 Below 700px of header width the indicator shows its padlock only, open while the key is unlocked and closed while it is locked, with the label as its tooltip, and the navigation button truncates instead of pushing the indicator out of the row. Verify: `KeyStateIndicator.test.tsx` cases "Same icon" and "Narrow header" (`cd packages/client && pnpm exec vitest run src/pages/Home/Section/Header`), and the header of a private room at 1100px with the Info panel open on the dev stand.
- [x] 7.2 In a narrow header the button row keeps its whole content, as on a phone, and the navigation button gives way to a width that leaves room for the rest of the row and a room name. Verify: the E2E cases "Shown whole on a phone" and "Narrow header" of `private-rooms-section.spec.ts` in Docker, and on the dev stand the header of a private room at 1100px with the Info panel open and the Russian label of the share button.

## 8. Creating a file with a locked key

- [x] 8.1 A create action in a private room asks for the unlock before the name dialog when the key is locked, so Create opens the editor tab within its own click; a declined unlock creates nothing. Verify: `CreateEvent.test.tsx` cases "Key locked" and "Unlock declined" (`cd packages/client && pnpm exec vitest run src/components/GlobalEvents`), and on the dev stand: the quick-action tile, "+ New", Shift+D, a wrong passphrase, a cancelled unlock, "Don't ask for the file name again" on, the editor in the same tab, and a folder, which asks for no unlock.
- [x] 8.2 The name dialog of a new file in a private room offers the default name, as for any other file, and the SDK creates a file without a name dialog under the default name: neither picks a free name from the names in the folder any more. Verify: `useDocsActions.private.test.tsx` case "names a new file with the default name, as outside a private room" (`cd packages/sdk && pnpm exec vitest run "src/app/(personal-files)"`), and on the dev stand the name dialog offers "New spreadsheet" in a room that already holds one.

## 9. Media viewer on the page of a visitor

- [x] 9.1 An image, a video or a sound file of a link opens in the portal's media viewer, decrypted with the key of the link, instead of inside the list; the page reads the files settings with the key of the link, so the icons of images and the viewer know the formats. Verify: `PrivateLink.test.tsx` case "Image opened through a link" (`cd packages/client && pnpm exec vitest run src/pages/PrivateLink`), and on the dev stand a visitor of a room link opens an image, downloads it from the viewer byte for byte and closes the viewer.

## 10. Refused passphrase at key creation

- [x] 10.1 The passphrase field of key setup, and of a new passphrase after a recovery, is marked invalid with Common:PassphraseCommonPattern as its error when the passphrase holds a common pattern, as in the passphrase change dialog, instead of a line in the colour of plain text. Verify: `KeySetupDialog.passphrase.test.tsx` case "Common pattern at key creation" (`cd packages/shared && pnpm exec vitest run dialogs`).

## 11. End-to-end coverage of the fixes

- [x] 11.1 Every fix of this change has an E2E case run in Docker: "Narrow header", "Key locked", "Unlock declined" and "Default name of a new file" in `private-rooms-section.spec.ts`; "Image opened through a link" and "Link panel closed with a change" in `private-room-external-links.spec.ts`; "Common pattern at key creation" and "Passphrase change dialog" in `keys-management-advanced.spec.ts`. Verify: `docker-compose run --rm -T -e WORKERS=3 tests-dev pnpm exec playwright test` on the three specs, all green.

## Workflow follow-up

- Archive the change once the branch review accepts it.
