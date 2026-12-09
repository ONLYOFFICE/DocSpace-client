# Tasks

The Backend task is done in `../server` by the backend team, on its own branch. Nothing of it is committed from this repository. A Client task that depends on it starts only after it has merged into the branch this repository follows and has been read through CodeGraph. One task is one commit with its tick (the "Commits" paragraph of `openspec/config.yaml`).

## 1. Backend: the owner is a member for the validation of a link

- [ ] 1.1 Backend: make `isRoomMember` of `GET files/share/{key}` follow the membership rule of `GET files/file/{fileId}/publickeys`. The owner of the room is a member. A user whose own access record in the room grants access (neither `Restrict` nor `None`) is a member. Nobody else is. Verify: server tests in `products/ASC.Files/Tests/Tests/08_Private` for the owner of a private room reading a link of the room, of a folder and of a file in it, all answering `isRoomMember` true; for a room manager, answering true; for a signed-in user without an access record, answering false. On the stand, the owner opens a link to a file and lands in the folder that holds it.

## 2. Doceditor: a linked file opened without its secret

The client part does not wait for group 1 (decided by the owner on 2026-12-09; design.md, decision 1).

- [ ] 2.1 Add `Common:PrivateLinkOpenWholeHeader` and `Common:PrivateLinkOpenWholeHint` to `public/locales/en/Common.json` with the English text of design.md decision 2. Write their `.meta` comments with the `translate-comments` skill and translate them with the `translate-key` skill. Verify: `cd common/tests && npx vitest run test/locales.test.js` passes, and `pnpm biome-plugins:generate` reports no change.
- [ ] 2.2 Make the file keys answer of the link mock follow the server: with the room member flag set, `GET files/file/{fileId}/publickeys` with the link token answers the member key set without the entry of the link (`EncryptionKeyPairDtoHelper.ReadsThroughLinkOnlyAsync`, read through CodeGraph and cited in the handler's comment). File: `packages/shared/__mocks__/handlers/privacyroom/privateLinkVisitor.ts`. Verify: a contract case for both answers, `cd packages/shared && pnpm exec vitest run __mocks__/handlers` passes, and `pnpm exec tsc --noEmit` passes in `packages/login` and `packages/management` (`.claude/rules/private-rooms.md`, item 9).
- [ ] 2.3 In `packages/doceditor/src/hooks/useFileEncryptionKeys.ts`, when the address has `share` and no valid secret, read the file keys before the member flow. End the flow in a new state `link-incomplete` when the answer holds an entry of the link, or when the request fails for a caller without a user. Otherwise keep the member flow (design.md, decision 1). Verify: new cases in `packages/doceditor/src/hooks/__tests__/useFileEncryptionKeys.test.tsx` (`cd packages/doceditor && pnpm exec vitest run src/hooks/__tests__/useFileEncryptionKeys.test.tsx`), named after the scenarios of the `editor-integration` delta. They cover a non-member without a key, where the state comes before any key dialog; a non-member with a key; a visitor without a user, with a link answer and with a failed request; a member and the owner, whose answer has no link entry and who keep the member flow; and a whole address, which keeps the flow of a visitor.
- [ ] 2.4 In `packages/doceditor/src/components/Editor.tsx`, render `link-incomplete` with `ErrorContainer` holding the two keys of 2.1, with no `NoKeyDialog` and no editor component. For a signed-in user who is not a guest, add the button `Common:GoToSection` with `sectionName` `Common:Documents`, which opens the Documents section of the portal (design.md, decision 4); for a guest and a visitor without an account, no button. Verify: cases in `packages/doceditor/__tests__/private-room-editor.spec.ts` named after the scenarios. In "Signed-in user without a key opens the file from Shared with me", the address has `share` and no part after `#`, the link mock answers a non-member, and the test asserts the header text, the button, the absence of the no-key dialog and the absence of an editor configuration. "Visitor without an account opens the file without the secret" asserts no button. "Member opens the file without the secret" sets the mock's room member flag and reaches the member key flow. Run under Docker `tests-dev` of the doceditor package. `cd packages/doceditor && pnpm exec tsc --noEmit` passes.

## 3. Client, after the backend

- [ ] 3.1 Client, after 1.1 has merged: read the merged rule through CodeGraph and record the commit and the symbol in a note under 1.1. Check the `isRoomMember` answer of the link validation mock (`packages/shared/__mocks__/handlers/privacyroom/privateLinkVisitor.ts`) against it, and change it only if the answer for a member differs. Verify: `cd packages/shared && pnpm exec vitest run __mocks__/handlers` passes. On the stand, the owner of a room opens a link to a file and a link to a folder of the room and is taken to the room without a password, and opens the editor of a linked file from an address with `share` and no secret with their own key.

## 4. Integration

- [ ] 4.1 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` (with `OPENSPEC_TELEMETRY=0`) and fix what it reports in this change. Verify: the command exits with 0.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once every task is ticked, which merges both deltas into the main specs.
