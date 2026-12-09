# Tasks

The Backend task is done in `../server` by the backend team, on its own branch. Nothing of it is committed from this repository. A Client task that depends on it starts only after it has merged into the branch this repository follows and has been read through CodeGraph. One task is one commit with its tick (the "Commits" paragraph of `openspec/config.yaml`).

## 1. Backend: the owner is a member for the validation of a link

- [ ] 1.1 Backend: make `isRoomMember` of `GET files/share/{key}` follow the membership rule of `GET files/file/{fileId}/publickeys`. The owner of the room is a member. A user whose own access record in the room grants access (neither `Restrict` nor `None`) is a member. Nobody else is. Verify: server tests in `products/ASC.Files/Tests/Tests/08_Private` for the owner of a private room reading a link of the room, of a folder and of a file in it, all answering `isRoomMember` true; for a room manager, answering true; for a signed-in user without an access record, answering false. On the stand, the owner opens a link to a file and lands in the folder that holds it.

## 2. Doceditor: a linked file opened without its secret

- [ ] 2.1 Add `Common:PrivateLinkOpenWholeHeader` and `Common:PrivateLinkOpenWholeHint` to `public/locales/en/Common.json` with the English text of design.md decision 2, as confirmed by the owner. Write their `.meta` comments with the `translate-comments` skill and translate them with the `translate-key` skill. Verify: `cd common/tests && npx vitest run test/locales.test.js` passes, and `pnpm biome-plugins:generate` reports no change.
- [ ] 2.2 In `packages/doceditor/src/hooks/useFileEncryptionKeys.ts`, end the key flow in a new state `link-incomplete` when the address has `share` and no valid secret, and the validation of that key answers a working link of a private item with `isRoomMember` false (design.md decision 1). Otherwise keep the member flow. Verify: new cases in `packages/doceditor/src/hooks/__tests__/useFileEncryptionKeys.test.tsx` (`cd packages/doceditor && pnpm exec vitest run src/hooks/__tests__/useFileEncryptionKeys.test.tsx`) named after the scenarios of the `editor-integration` delta. They cover a non-member without a key, where no key envelope is requested before the state; a non-member with a key; a visitor without a user; a member and the owner, who keep the member flow; an expired and an invalid answer, which keep the member flow; and a whole address, which keeps the flow of a visitor.
- [ ] 2.3 In `packages/doceditor/src/components/Editor.tsx`, render `link-incomplete` with `ErrorContainer` holding the two keys of 2.1, with no button, no `NoKeyDialog` and no editor component. Verify: a case "Signed-in user without a key opens the file from Shared with me" in `packages/doceditor/__tests__/private-room-editor.spec.ts`. The editor address has `share` and no part after `#`, the link mock answers a non-member, and the test asserts the header text, the absence of the no-key dialog and the absence of an editor configuration. A second case, "Member opens the file without the secret", sets the mock's room member flag and reaches the member key flow. Run under Docker `tests-dev` of the doceditor package. `cd packages/doceditor && pnpm exec tsc --noEmit` passes.

## 3. Client, after the backend

- [ ] 3.1 Client, after 1.1 has merged: read the merged rule through CodeGraph and record the commit and the symbol in a note under 1.1. Check the link validation mock (`packages/shared/__mocks__/handlers/privacyroom/privateLinkVisitor.ts`) against it, and change it only if the answer for a member differs. Verify: `cd packages/shared && pnpm exec vitest run __mocks__/handlers` passes. On the stand, the owner of a room opens a link to a file and a link to a folder of the room and is taken to the room without a password, and opens the editor of a linked file from an address with `share` and no secret with their own key.

## 4. Integration

- [ ] 4.1 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` (with `OPENSPEC_TELEMETRY=0`) and fix what it reports in this change. Verify: the command exits with 0.

## Workflow follow-up

- Archive the change with `/openspec-archive-change` once every task is ticked, which merges both deltas into the main specs.
