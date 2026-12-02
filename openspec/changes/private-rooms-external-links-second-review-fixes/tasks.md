# Tasks

## 1. Link panel and the list of links

- [x] 1.1 The save of the link panel does not start while one runs, for the button and for Enter alike. Verify: a case "Enter pressed again while the link is created" in `packages/shared/dialogs/EditLinkPanel/EditLinkPanel.test.tsx` that presses Enter twice on a new private link and expects one `createPrivateItemLink` call, and a case that a failed creation can be confirmed again (`cd packages/shared && pnpm exec vitest run dialogs/EditLinkPanel`).
- [x] 1.2 `useShare` applies only the latest read of the links, reads the links of a new selection while an earlier read runs, and reads again after a failed read. Verify: cases "Selection changed while the links are read" and "Read of the links failed" in `packages/shared/components/share/hooks/__tests__/useShare.privateLinks.test.tsx` (`cd packages/shared && pnpm exec vitest run components/share`).

## 2. Address of a link

- [x] 2.1 `readPrivateLinkAddress` asks for the unlock before it gives an address the page read before, and gives null when the unlock is dismissed. Verify: cases in `packages/shared/services/private-room/__tests__/private-links.test.ts` for a known address with a locked key (unlock asked, then the address), a dismissed unlock (null), and a listing with a locked key (no unlock asked) (`cd packages/shared && pnpm exec vitest run services/private-room/__tests__/private-links.test.ts`).

## 3. Visitor page

- [x] 3.1 A download from the media viewer that cannot be decrypted shows Common:PrivateLinkDecryptFailed and saves nothing. Verify: a case "Download from the viewer cannot be decrypted" in `packages/client/src/pages/PrivateLink/__tests__/PrivateLink.test.tsx` (`cd packages/client && pnpm exec vitest run src/pages/PrivateLink`).
- [x] 3.2 A folder that cannot be read shows Common:LinkNoLongerAvailable under the header, with Common:Back when a folder is above. Verify: cases "Subfolder cannot be read" and "Item of the link cannot be read" in the same test file, the first one going back to the folder above.
- [x] 3.3 `isPrivateLinkPage` in `packages/shared/utils/privateLinkPage.ts` names the visitor page with and without a closing slash, and `isPublicPreview` uses it. Verify: `packages/shared/utils/privateLinkPage.test.ts` for the predicate, and one table of paths in `packages/client/config/plugins/private-link-policy.test.ts` on which the script of `index.html` and the predicate agree (`cd packages/shared && pnpm exec vitest run utils/privateLinkPage.test.ts`, `cd packages/client && pnpm exec vitest run config/plugins`).

## 4. Mark of links in the archive

- [x] 4.1 A file or a folder under the Archive root carries no mark of links; an archived room keeps its mark. Verify: a test next to `packages/client/src/HOCs/__tests__/withQuickButtons.useInChat.test.tsx` with cases "File with a link in an archived room" and "Archived room with a link" (`cd packages/client && pnpm exec vitest run src/HOCs`).

## 5. One derivation per opening

- [x] 5.1 `deriveLinkOpening` in `packages/shared/services/encryption/link-key.ts` gives the proof and opens the sealed key from one derivation, and `openVisitorLink` uses it. Verify: a case in `packages/shared/services/encryption/__tests__/link-key.test.ts` that the proof and the opened key equal those of `deriveLinkProof` and `openLinkKey`, and a case in `packages/shared/services/private-room/__tests__/private-link-visitor.test.ts` that an opening of a link with a password calls argon2id once (`cd packages/shared && pnpm exec vitest run services/encryption/__tests__/link-key.test.ts services/private-room/__tests__/private-link-visitor.test.ts`).

## 6. Integration

- [x] 6.1 Type-check shared, client and doceditor (`pnpm exec tsc --noEmit` in each), run `pnpm exec biome check` on the changed files, and run `private-room-external-links.spec.ts` in Docker with a new case "Enter pressed again while the link is created". Verify: all green, and `npx -y @fission-ai/openspec@1.17.0 validate --all --strict` passes.

## 7. Mobile app on the page of a visitor

- [x] 7.1 `useDeepLink` shows no page of the mobile app and hands nothing to the app for a visitor of an external link of a private item, also when the portal opens documents in the app only; a member is offered the app as before. `getDeepLink` hands over the address without the part after `#`. Verify: `packages/doceditor/src/hooks/__tests__/useDeepLink.test.tsx` with cases "Visitor on a phone", "Portal opens documents in the app only" and "Member of the room on a phone", and `packages/doceditor/src/components/deep-link/DeepLink.helper.test.ts` with a case "Document handed to the app" (`cd packages/doceditor && pnpm exec vitest run src/hooks/__tests__/useDeepLink.test.tsx src/components/deep-link`), plus `pnpm exec tsc --noEmit` in doceditor.
- [x] 7.2 The E2E group "Private room editor: a visitor of an external link" runs on the tablet and the phone projects as well. Verify: `private-room-editor.spec.ts` in Docker, green on the three projects.

## 8. Reasons in the invite form

- [x] 8.1 The reasons of an invitation that invited nobody stand in the footer of the client invite panel, above the two buttons, and are still announced. Verify: a case "Only invitee has no key" in `packages/client/src/components/panels/InvitePanel/__tests__/InvitePanel.privateInvite.test.tsx` that finds the region next to the send button and not in the body (`cd packages/client && pnpm exec vitest run src/components/panels/InvitePanel`), and `private-room-invite.spec.ts` in Docker, green.
- [ ] 8.2 The same in the SDK invite panel. Verify: the same case in `packages/sdk/src/app/(rooms)/_components/invite-panel/index.private.test.tsx` (`cd packages/sdk && pnpm exec vitest run "src/app/(rooms)/_components/invite-panel"`), plus `pnpm exec tsc --noEmit` in sdk.

## Workflow follow-up

- Archive the change once the branch review accepts it.
