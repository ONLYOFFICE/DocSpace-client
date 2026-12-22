# Proposal

## Why

The design review of 1 December 2026 produced mockups for the screens a user
meets first: creating the key, the Keys management page, and the section
without a key. They also rename the section: "Encrypted rooms" says what the
rooms do, where "Private rooms" was read as "rooms nobody else sees". The
mockups are the page "DRAFT TARANTOVICH" of the design canvas
`claude.ai/artifact/M6DUpQ3CwuNVA1qQ2A4n6w`; this change brings the
interface to them.

## What Changes

- The section and its rooms are called "Encrypted rooms" and "encrypted
  room" in every text of the interface, in all 32 languages. Addresses,
  locale keys and names in the code stay.
- Key setup is an introduction and two numbered steps, where it was three
  numbered steps. The introduction is titled as the creation of the key, the
  passphrase step warns in a block that the passphrase cannot be restored and
  shows the length rule under the field from the start, the recovery phrase
  step warns in a block, offers the download as a button with print and copy
  as links, and ends with "Create key".
- Keys management, user without a key: a block with an illustration, a
  title, the create action and the import link replaces the grey plate, with
  a note that nobody can invite the user until they have a key.
- Keys management, user with a key: the status "Active" goes; the actions of
  the key stand in the row of the creation date; Details reads "Hide details"
  while open; the unlock action carries its sentence beside it; the settings
  of locking are one group "Key lock" with a note that they belong to this
  browser and a sentence under each; the reset is a block of its own with a
  title, the warning and an ordinary button.
- An empty section shown to a user without a key invites to create the key:
  illustration, title, two sentences and one action that opens key setup.
- In a room, the block of a locked key becomes a bar with a lock icon, the
  title, the sentence and the unlock action, without the illustration and
  without a link of its own.
- In the invite panel, a selected person without a key carries the reason
  under the name before the invitation is sent.
- In the editor, a user without a key gets a dialog with a title, a sentence
  and two actions, create the key and close, where the page showed a sentence
  alone.

Out of scope:
- The welcome dialog on the first visit to the section.
- Renaming an encrypted file, drawn in the file menu of the mockups. The
  name of an encrypted file is kept inside the encrypted file, so a rename
  rewrites the stored file; "Rename withheld for encrypted files"
  (file-operations) stays until a change of its own designs that with the
  server.
- The sentence of the mockup that a person without a key gets an e-mail and
  sees the files later. Today such a person is left out of the invitation;
  inviting them ahead of their key is server work. The line under the name
  reads Common:NoKey with the e-mail, and carries the present sentence,
  Common:NoEncryptionKeyMarkHint, as its description.
- The name of the file in the unlock dialog of the editor. The name is read
  from the encrypted file with the key the dialog asks for.
- A switch that turns the auto-lock off. The presets stay as they are.
- The create button made unavailable while the key is locked. It asks for
  the unlock, as today.
- The table variant of Keys management (the page "DRAFT · Keys management")
  and its message after a created key.
- The invite panel of the SDK, which has no mark of a missing key today.
- The server (`../server`) and the Document Server. Nothing here needs
  either.

Decisions that needed a human, taken on 2026-12-02:
- The work is done on `feature/private-rooms-external-links`.
- The auto-lock keeps its presets and gets no switch.
- The empty state of a user without a key is shown only while the list holds
  no room.
- The recovery phrase is downloaded as the HTML recovery kit, as today, and
  the label of the button names no format.
- "How it works" of the empty state waits for a page of the help centre or a
  post of the blog; the empty state carries no link until one exists.

Decisions still open, none of which holds the work back:
- Whether the rename of files and the invitation ahead of a key get changes
  of their own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: key setup is an introduction and two
  steps with new titles, warnings and save actions; Keys management has a
  create block for a user without a key, no status of the key, the actions in
  the row of the creation date, a group of lock settings and a reset block;
  the locked-key block of a room is a bar.
- `private-rooms/sidebar-section`: the section and its rooms are called
  encrypted; an empty section invites a user without a key to create one.
- `private-rooms/room-membership`: a selected invitee without a key carries
  the reason under the name.
- `private-rooms/editor-integration`: a user without a key gets a dialog
  with the create action, and key setup leads back to the key flow.

## Impact

- `packages/shared/dialogs/key-generation` (`KeySetupDialog`,
  `RecoveryPhraseContent`), `packages/shared/dialogs/passphrase-modal`
  (`PassphraseCreationFields`) and their tests. The SDK uses the same
  dialog.
- `packages/client/src/pages/Profile/Section/Body/sub-components/keys-management`
  (`KeysManagement`, `KeysList`, styles, tests),
  `packages/client/src/components/AutoLockSetting`.
- `packages/shared/components/empty-views/empty-private-rooms-list`,
  `packages/client/src/components/EmptyContainer`.
- `packages/client/src/pages/Home/Section/Body/PrivateRoomLockedBlock.tsx`.
- `packages/client/src/components/panels/InvitePanel/sub-components/Item.js`
  and `useMissingKeyMarks.ts`.
- `packages/doceditor/src/components/Editor.tsx`,
  `EncryptionProviderWrapper.tsx`.
- Locales: `public/locales/*/Common.json`,
  `packages/client/public/locales/*/EmptyView.json` and `Settings.json`,
  32 languages; `.meta` comments of the new and reworded keys.
- E2E: `keys-management*.spec.ts`, `key-flow-edge-cases.spec.ts`,
  `private-rooms-section.spec.ts`, `private-room-invite.spec.ts` in the
  client, `private-room-editor.spec.ts` in doceditor, the private specs of
  the SDK; every spec that finds an element by the text "Private rooms"; the
  screenshot baselines that show the sidebar.
- No API change, no dependency, no new image.
