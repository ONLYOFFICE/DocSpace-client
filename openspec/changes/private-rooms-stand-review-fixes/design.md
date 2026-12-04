# Design

## Context

See proposal.md for the motivation. None of the decisions below comes from a stashed design document; they follow the stand review of 2026-12-03 and 2026-12-04 and the code on `release/v4.1.0`.

### Server read at `a720cac6b7`

`../server`, branch `release/v4.1.0`. Commits after `00de2b074b`, read through CodeGraph and in the source:

| Commit | What the server does after it | Client consequence |
|--------|-------------------------------|--------------------|
| `3839c04cba` | The editor configuration of the embedded editor carries a share key only when the record that gives access is a link (`ConfigurationDto`). | None. |
| `3eeb759efe` | The id inside a share key is read only as an external link, primary or additional (`ISecurityDao.GetShareKeyLinksAsync`, `ExternalShare.GetShareKeyLinkIdAsync`, `ExternalLinkHelper.ValidateAsync`). | None; the visitor mock already resolves link ids only. |
| `14610b6af4` | Review of the links of private rooms: the stream and diff routes answer 404 while the E2E rooms app is off; a request on a private room that the write loop would refuse is refused before any key is revoked; the key material of the links of a list is read in one batch. | None found; the routes are not mocked. |
| `f0b508fca8` | The check pass of `FileSharingAceHelper.ValidatePrivateRoomMembersAsync` runs the role checks of the write loop for every entry; a leave (`FileShare.None` of an existing share) asks for no key. | Task 6.1: the leave requirement. |
| `915851ebc8` | `FileStorageService.SetExternalLinkAsync`: a past `expirationDate` on an existing link keeps the stored date; a new link gets none. `ExternalLinkHelper.ValidateAsync`: while a link of a private item is `RequiredPassword` and the caller is no member of the room, `Id`, `Title`, `Type`, `IsRoom`, `EntityId`, `EntityTitle`, `EntityType` are null. `isRoomMember` of a file link is looked up from the folder of the file. | Tasks 5.1 to 5.3 and the two requirements of `private-rooms/server-contract`. |
| `a720cac6b7` | API documents and SDKs regenerated. | None. |

Other server facts this change rests on:

- `FileUtilityConfiguration` (`products/ASC.Files/Core/Helpers/FileUtility.cs`) fills `ExtsWebEncrypt` with every format of the `FileFormats` section whose actions hold `encrypt`, and `ExtsMustConvert` with those that hold `auto-convert`; `FilesSettingsDtoConverter.Get` (`FilesSettingsDto.cs`) sends both. The formats come from `buildtools/config/document-formats/onlyoffice-docs-formats.json`: 22 carry `encrypt`, six of them (odt, ott, ods, ots, odp, otp) also `auto-convert`, which leaves 16.
- `SettingsController` serves `GET files/settings` with `[AllowAnonymous]`, so the visitor's page reads the two lists.
- `SecurityController.ApplyExternalSharePassword` counts wrong proofs with `BruteForceLoginManager.IncrementAsync`, which throws `BruteForceCredentialException` with a message and no time.
- "Room member public keys" of the main spec already states that members without keys are absent from `GET privacyroom/{roomId}/access`.

The meaning of the Document Server's error `-606` (the format is not opened in the encryption mode) is taken from the stand run on Document Server 10.0.5.16; its source was not read.

## Goals / Non-Goals

**Goals:**
- One rule of what opens in the editor, in one place, used by the client, the visitor's page and the SDK.
- Mocks that mirror the server at `a720cac6b7`.

**Non-Goals:**
- No change of ui-kit, of `../server` or of buildtools.
- No new store, context or request: every fix reads data the page already loads, except the members list, which reads the room's key list it does not read today.

## Decisions

1. **The open rule is a function of the shared menu rules.** `private-menu-rules.ts` gains a predicate "opens encrypted" (`extension in extsWebEncrypt && !mustConvert`), and `getEncryptedFileWithheld` takes its negation in place of `mustConvert`. The client calls it from `contextOptions.helpers.ts`, `navigation.helpers.ts` and `openDocEditorImpl` (`filesStore/actions.helpers.ts`), which is the point every other entry (media viewer, link of a file, after a conversion) passes; the SDK from `private-context-options.ts` (the extension enters its cache key) and `open-encrypted.ts`; the visitor's page in place of its fixed list of extensions. Alternative: a check per call site against `viewAccessibility` only. Rejected: the server does not report the encrypt action per file.
2. **An empty list opens nothing.** When the settings are not loaded the list is empty and no encrypted file is offered the editor. This is fail closed and matches the visitor's page requirement. The mocks and fixtures that build files settings must therefore carry the list.
3. **Two messages.** `Common:PrivateRoomConvertNotSupported` stays for a format that needs conversion; `Common:PrivateRoomFormatNotSupported` is new for the rest and for `-606`.
4. **`-606` replaces the description only.** The error page of an encrypted file keeps its layout and its button; one mapping from the code to the text. Alternative: a page without `Common:TryAgain`. Rejected: it would modify "Editor error of an encrypted file offers a reload" for one code, and the button does no harm.
5. **Member without a key.** The Members view of a private room reads `GET privacyroom/{roomId}/access` once per load of the list and marks the user rows whose id is absent. The route answers 403 for a caller who holds no key in the room; then nothing is marked. Alternative: `publicKey` of the member records. Rejected: the members list of the server does not send it.
6. **Recovery removes the remembered record by a direct call** of `forgetDeviceUnlock` after the key is stored, not by `lockAfterReseal`: recovery leaves the key unlocked, and the record lives in storage every tab of the device shares.
7. **SDK folder download.** The entry is taken out of the SDK's own menus (row and header) only; the shared set of entries withheld for a folder is not touched, because the client downloads such a folder decrypted.
8. **SDK edit entry.** Proposed: written down as a limit, no code change (proposal, decision 1).
9. **The visitor's dates** pass the browser's time zone to the date helper; the page does not change `window.timezone`, which the rest of the client reads.
10. **A copy is told from an upload** by the copy context the encrypted copy already puts on its files; the report is chosen when every file of the batch has one. The report is the count text of a copy (`Common:FileCopiedCount`) or, when every file carries the source of a move, of a move (`Common:FileMovedCount`), also for a duplicate. Alternative: the texts of an ordinary copy and duplicate (`Common:CopyItem`, `Common:DuplicateItem`). Rejected on 2026-12-04: they name the destination folder, which the encrypted copy does not know, and reading it would add a request for a toast.
11. **The editor page for a visitor** takes the system theme when the request has neither a user, a host theme nor a theme cookie (`layout.tsx`). This also reaches an anonymous visitor of an ordinary public link, who gets the page in the theme of the system instead of the light one.
12. **The media viewer of the visitor's page** hides the logo of the page while it is open, rather than changing the backdrop of the viewer, which is ui-kit's.

### Texts

Proposed English values, for the owner to confirm (proposal, decision 3):

| Key | Value |
|-----|-------|
| `Common:PrivateRoomFormatNotSupported` | This file format cannot be opened in an encrypted room. Download the file to open it. |
| `Common:PrivateLinkWrongPasswordOrAddress` | The password is wrong or the link was copied incompletely. Check the password and the whole address, including the part after #. |
| `Files:SearchInOpenFolder` | Search in this folder |
| `Settings:PrivateRoomLinksTitle` | External links of encrypted rooms |
| `Common:ResetEncryptionKeysWarning` | This removes every encryption key registered to your account. You will lose access to all existing encrypted files. Room owners can share files with your new key again, but anything that is not shared again cannot be recovered. This action affects every device you are signed in on, not just this one. |
| `Common:ResetEncryptionKeysSuccess` | Your encryption keys were reset. Generate a new key to set encryption up again. |
| `Common:ResetEncryptionKeysFailed` | Failed to reset your encryption keys. Try again later. |
| `Common:GhostStateDetected` | Your encryption key on this device cannot open some files. Other members may have changed their keys, or your key may be out of sync. <0>Open key management</0> to re-verify or reset. |

## Risks / Trade-offs

- [Fixtures without `extsWebEncrypt` stop opening encrypted files in unit and E2E tests] → task 1.1 adds the list to the shared settings mock and the test harnesses before the rule is switched on.
- [The formats file of buildtools changes, for example the six ODF formats lose `encrypt`] → nothing to do: the client reads the list from the server.
- [An edit under `packages/shared/__mocks__` breaks `login` and `management`] → `pnpm exec tsc` there in every mock task; `Array.from` instead of spreading a `Set`.
- [Reworded English texts leave the translations at the old wording] → the translation skills run in the same task as each text.
- [The visual group is one commit over several packages] → asked for by the owner; its three requirements have their tests in that commit.

## Open Questions

- Does the Document Server report `-606` as a number or as a string in `errorCode`? The mapping compares both; the E2E of the editor page uses what the stand sent.
