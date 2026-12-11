# Proposal

## Why

A review of private rooms on the stand (portal 4.1.0.12665, Document Server 10.0.5.16) on 2026-12-03 and 2026-12-04 found places where the client offers what cannot work, says the wrong thing, or lags behind the server: files of formats the editor does not open encrypted are offered for opening, a member without a key looks like any other member, a recovery by the recovery phrase leaves the device remembered, and the mocks still describe the server as it was before `915851ebc8`. The beta is offered to every user, so these are fixed before the release.

## What Changes

- **Formats.** An encrypted file is opened in the editor only when its extension is in the list of formats the editor opens encrypted (`extsWebEncrypt` of the files settings) and it needs no conversion; today 16 formats (OOXML with templates and macro variants, and PDF). This holds for the menus and the double click in the client, the visitor's page of an external link and the SDK. A file of any other format is not opened: its open entries are absent, an open action shows a message, and the downloads stay. The editor page names the format when the Document Server refuses it (error `-606`); saving such a file as docx or xlsx is not offered.
- **Member without a key** is marked with `Common:NoKey` in the members list of a private room.
- **Recovery by the recovery phrase** removes the remembered record of the device, as a passphrase change does.
- **The header button of a private room** that copies its link follows the portal setting of external links of private rooms.
- **The visitor's page** shows dates in the time zone of the browser.
- **Messages.** A refused proof on a link with a password names both causes (the password and the address); the search field of a private room says that it searches the open folder.
- **SDK.** The download entry of a folder of a private room is not offered in its menu and in the header menu; that the SDK offers no editing entry for an encrypted file becomes a written limit.
- **Mocks and tests** follow the server at `a720cac6b7`: the visitor's read before the proof, the end date of an existing link, the member update `PUT people/{userId}`, and the E2E case of the app turned off on a portal that is not standalone.
- **Specs.** Two server rules enter `private-rooms/server-contract`; the requirement about a refused leave, which no code implements since `173fc77d3ee`, is replaced.
- **Visual fixes**, one commit: the password switch of a link that must have a password is shown disabled; `Common:NoKey` in the search list of the invite panel; the report of a copy and a duplicate of an encrypted file does not speak of an upload; a title for the setting of links on the Security page; the logo of the visitor's page under the media viewer; the theme of the editor page for a visitor; the wording of the key reset texts.

### Out of scope

- Handed to other teams, no client work here: the room owner reported as no member through a link (`isRoomMember: false`); the pair of keys in `encryptionKeys` of the editor configuration (beta condition 0.7); `document.url` of the stable version (`private-rooms-editor-contract` 6.2); the `encrypt` action of six ODF formats in the formats file of buildtools; the desktop bridge; the CSP of `share/private` in the nginx configuration of buildtools.
- Two visual findings that live in `@onlyoffice/apps-ui-kit` and are fixed in `docspace-ui-kit-react`: the frame of the new-folder row of the selector, and the explanation of the `Common:NoKey` mark that opens on the active row without a hover.
- The wait of a visitor blocked after repeated wrong proofs: the server's 403 carries no time (`SecurityController.ApplyExternalSharePassword`, `BruteForceLoginManager.IncrementAsync`), so the page keeps `Common:TooManyAttempts` with `Common:TryAgainLater`.
- The sentence a member removed during an editing session sees in the editor: it is the Document Server's own text, not a string of this repository.
- Saving a file of an unsupported format as docx or xlsx (decided by the owner: the message is enough).

### Decisions that need a human

1. SDK: keep "no editing entry for an encrypted file" as a limit (proposed, no code change), or offer Edit as the client does.
2. The wait after repeated wrong proofs: ask the server for the time in its answer, or leave the text as it is (proposed for this change).
3. The wording of the three new texts and of the four key reset texts (design.md, "Texts").

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/file-operations`: the rule of what opens in the editor (double click, `Common:PrivateRoomConvertNotSupported`, `extsWebEncrypt`), the visitor's page (`/share/private`: preview, dates, refused proof), the search field of a private room, the report of a copy and a duplicate (`Common:ItemsSuccessfullyUploaded`).
- `private-rooms/editor-integration`: the editor page of an encrypted file on error `-606`.
- `private-rooms/sdk-surface`: the open rule and the menus of the SDK (`Common:PrivateRoomFolderDownloadNotSupported`, the entries `download`, `edit`).
- `private-rooms/room-membership`: the members list (`Common:NoKey`), the header button `Files:ShareRoom` and the setting `privateRoomLinks`, the leave dialog, the password switch of the link panel, the search list of the invite panel.
- `private-rooms/key-management`: recovery by the recovery phrase (`Common:RecoveryPhraseRestored`) and the remembered record.
- `private-rooms/server-contract`: `PUT` of a link with a past `expirationDate` (`setRoomLink`, `setFolderPrimaryExternalLink`, `setFileExternalLink`); `GET files/share/{key}` before the proof.

## Breaks current behaviour

- `private-rooms/file-operations`, "Files that need conversion cannot be opened" (renamed and widened): a member of a private room, in the client and in the SDK, no longer gets the editor for an encrypted file whose format is outside the list, for example a `.docxf` or a text file that needs no conversion; the view, preview and edit entries are gone for it and a double click shows a message. A visitor of a link no longer gets a preview entry for `.doc`, `.odt`, `.rtf`, `.txt`, `.csv` and the like, which the editor refused anyway. Download is unchanged for everybody.
- `private-rooms/sdk-surface`, "Mixed and folder downloads refused": an embedding host's users no longer see a download entry on a folder of a private room; before, the entry answered with a refusal. Download without decryption stays.
- `private-rooms/key-management`, "Recover with the recovery phrase": a user who recovers on a remembered device is asked for the new passphrase at the next unlock on that device.
- `private-rooms/room-membership`, "Leave dialog closes after a refused leave of a private room" (removed): nothing changes for users; the client stopped closing the dialog on a 403 in `173fc77d3ee`, and the server no longer refuses a leave on account of keys.
- New requirements that change what is seen: the header button of a private room disappears for the owner and the room managers while the portal forbids the links; the password switch of a room or folder link is disabled instead of ignoring the click.
- `openspec/deviations.md`: no row is touched.

## Impact

- Code: `packages/shared/services/private-room` (menu rules), `packages/client/src/store` (filesStore, filesActionsStore, uploadDataStore, FilesSettingsStore), `packages/client/src/pages/PrivateLink`, `pages/Home/Section/Header`, `pages/Home/Section/Filter`, `pages/Home/InfoPanel` (Members), `pages/PortalSettings/categories/security`, `components/panels/InvitePanel`, `packages/shared/dialogs/key-recovery`, `packages/shared/dialogs/EditLinkPanel`, `packages/shared/components/share`, `packages/sdk/src/app/(personal-files)` and `(docspace)`, `packages/doceditor/src` (Editor, root layout).
- Locales: new keys in `public/locales/en/Common.json` and reworded reset texts, translated to every language.
- Mocks: `packages/shared/__mocks__/handlers` (`files/filesSettings.ts`, `privacyroom/privateLinkVisitor.ts`, `privacyroom/privateLinks.ts`, `people`), which `login` and `management` compile too.
- Server: nothing is asked of `../server`; its state is read at `a720cac6b7`. Document Server: the meaning of `-606` is taken from the stand run, not from its source.
- Closes `private-rooms-server-followups` 3.13 and `private-rooms-release-gate` 5.5.
