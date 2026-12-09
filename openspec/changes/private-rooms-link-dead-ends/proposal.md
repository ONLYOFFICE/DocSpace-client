# Proposal

## Why

Testers of the external links of private rooms reported a white screen: a signed-in user who had opened a link to an encrypted file later opened that file again and saw an almost empty page. Testing on a stand found two dead ends behind it:

1. The editor of an encrypted file opened without the part of the link after `#` takes the path of a member. This happens from Shared with me, from a saved editor address or after a link session. A signed-in user without a key gets the dialog that offers to create a key, which would not open the file, and after it closes, a one-line page. A user with a key gets the one line `Common:EncryptedFileNoAccessYet`. A visitor without an account gets `Common:SomethingWentWrong`.
2. The owner of a private room who opens an external link of the room, of a folder or of a file in it is treated as a visitor, not as a member. A link to a file ends on `Common:PrivateLinkFileNotReady`, and a link to a folder asks for the password of the link. The validation of a link names the owner as no member of the room, while the file keys route counts the owner as one.

## What Changes

- The editor of an encrypted file whose address carries the key of an external link (`share`) but not its secret shows a page of its own, unless the caller is a member of the room. The page says that the file opens only through the whole address of the link, including the part after `#`. It replaces the key dialog, `Common:EncryptedFileNoAccessYet` and `Common:SomethingWentWrong` on that path.
- The page offers a signed-in user who is not a guest a button to the Documents section of the portal. A guest and a visitor without an account get no button.
- A member of the room, the owner included, who opens such an editor address keeps the member path with their own key. The editor takes membership from the file keys route of the server, which already names the owner a member, so it does not wait for the backend change below.
- Backend: the validation of an external link names the owner of the room as a member, by the rule the file keys route already applies. The visitor's page then sends the owner to the room, as it sends every member.
- Every page the editor shows in place of an encrypted file takes the look of the visitor's page of a link (`/share/private`) and of the design canvas (artboards `MixEd*` and `MixVisPassword`): a full page with the illustration, a header, a hint where one is given and the button of the state. A loader replaces the loading text, and the password form of a link gets the portal logo and a frame. The single-line texts of the locked, no-key, load-failed and key-replaced states are split into a header and a hint.
- New i18n keys in `Common`: three for the page of point 1 and its button, seven for the headers and hints of the states.

Out of scope:
- The encrypted files of private rooms that a link puts into Shared with me: the placeholder title and the Copy entry shown there.
- The members list that shows an active user under the pending users, and the `No key` mark that stays until a reload.
- The secrets of item links, which reach a room manager added later only after a holder opens the links of that item.
- An editor address without `share`: it keeps the member states of the main spec.

Decided by the owner on 2026-12-09:
- The text of the new page, as written in design.md, decision 2.
- A button to Documents for signed-in users (design.md, decision 4).
- The look of every page the editor shows in place of an encrypted file, with the texts of the design canvas: a header and a hint per state (design.md, decision 5). The unlock button keeps `Common:UnlockKey` ("Unlock").
- The client part goes ahead without waiting for the backend change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/editor-integration`: two new requirements for the editor of a linked file opened without the secret, its page and its button. A third new requirement gives every page in place of an encrypted file one look. "Editor not mounted until keys are ready" and "Key setup from the editor leads back to the key flow" are modified to name the new headers and hints. Found through the states of `KEY_FLOW_ENDS` in the editor page, the artboards `MixEd*` of the design canvas, and `Common:EncryptionKeysNotConfigured`, `Common:EncryptionKeysLoadFailed`, `Common:EncryptedFileKeyReplaced` and `Common:EncryptedFileUnlockToOpen`. Found through the editor route `/doceditor?fileId=&share=`, the key flow states `no-key`, `no-access` and `error` of `useFileEncryptionKeys`, and `Common:EncryptedFileNoKeyTitle`, `Common:EncryptedFileNoAccessYet` and `Common:SomethingWentWrong`.
- `private-rooms/file-operations`: the requirement "A visitor opens an external link without an account" gains the scenario of the room owner. Found through the route `/share/private`, the `isRoomMember` field of `GET files/share/{key}` and `Common:PrivateLinkFileNotReady`.

## Breaks current behaviour

- `private-rooms/editor-integration`, "Editor not mounted until keys are ready" and "Key setup from the editor leads back to the key flow": for an editor address with `share` and no secret, a user who is not a member of the room no longer sees the no-key dialog, `Common:EncryptionKeysNotConfigured`, `Common:EncryptedFileNoAccessYet` or `Common:SomethingWentWrong`. They see the new page instead. This affects signed-in users of every type who opened a link and later open its file from Shared with me or from a saved address, and visitors without an account with a link session. Members of the room are not affected.
- `private-rooms/file-operations`, "A visitor opens an external link without an account": the owner of the room who opens one of its links is taken to the room instead of the visitor's page. Room managers and other members already are.
- `private-rooms/editor-integration`, "Editor not mounted until keys are ready" and "Key setup from the editor leads back to the key flow": every user of an encrypted file in the editor sees its states as full pages with a header and a hint instead of one line, and a loader instead of "Loading...". The words of the locked, no-key, load-failed and key-replaced states are split. The combined keys stay in `Common`, since the client, the SDK and shared use them elsewhere.
- No row of `openspec/deviations.md` is touched.

## Impact

- Doceditor: `packages/doceditor/src/hooks/useFileEncryptionKeys.ts`, which gains a key flow state. `packages/doceditor/src/components/Editor.tsx`, which renders it.
- Locales: ten new `Common` keys in `public/locales/en/Common.json` with their `.meta`, translated through the translation skills. The button to Documents has the new `Common:GoToDocuments`; the others use the existing `Common:UnlockKey`, `Common:TryAgain` and `Common:ContinueButton`.
- Doceditor unit tests: the cases of `packages/doceditor/src/components/__tests__/Editor.test.tsx` that name the keys of the states.
- Tests: a doceditor unit test of the key flow, and an E2E case in `packages/doceditor/__tests__/private-room-editor.spec.ts`. The MSW handler of the link validation reports `isRoomMember` for the owner once the server does.
- Server (`../server`, done by the backend team on its own branch): `ExternalLinkHelper.GetEntryAndProcessAsync`, which sets `ValidationInfo.IsRoomMember`, with a server test. The client part of point 2 is only the mock and the spec; the page already sends a member to the room.
