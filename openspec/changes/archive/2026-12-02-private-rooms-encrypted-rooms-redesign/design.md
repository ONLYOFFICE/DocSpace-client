# Design

## Context

See proposal.md for the motivation. The source is the page "DRAFT
TARANTOVICH" of the design canvas named there: the components
`DraftWizard` (key setup) and `DraftKeysScreen` (Keys management, the empty
section, the room, the invite panel, the editor), each drawn for 1440, 768
and 375 px in the light and the dark theme. Keys management follows its
layout "classic", which the canvas names as the chosen one. No stashed
design document covers these screens.

What the code does today, read on the branch:
- `KeySetupDialog` has the steps `explanation`, `passphrase`, `recovery`
  and shows Common:KeySetupStep for each of the three. Its titles are
  Common:GenerateNewKey, Common:CreatePassphrase, Common:RecoveryPhraseTitle;
  the primary action reads Common:ContinueButton on every step.
- `PassphraseCreationFields` serves key setup, the recovery and the change
  of the passphrase. The length rule lives in the tooltip of the field; the
  Generate link (Common:GenerateLogoButton) stands above the field.
- `RecoveryPhraseContent` shows Common:RecoveryPhraseWarning as one line and
  three buttons of one weight: print, download, copy.
- `KeysList` shows a row People:UserStatus with the badge Common:Active and
  the three icon actions, then the creation date, the fingerprint and
  Common:Details. Without a key it shows the badge Common:NoKey and
  Common:NoEncryptionKey on a grey plate.
- `KeysManagement` shows the unlock action, the recovery block, a block
  Common:ThisDevice with the passkey toggle, the remembered device and
  Common:LockNow, the auto-lock selector (`AutoLockSetting`), and the reset
  as a sentence with a button.
- The empty section is `EmptyViewContainer.utils.tsx` with the texts of
  "Section empty state"; it does not look at the key.
- `PrivateRoomLockedBlock` draws an illustration, a title, a sentence, the
  unlock button and Common:ForgotPassphrase.
- `useMissingKeyMarks` marks people in the people selector of the invite
  panel; the list of selected invitees (`Item.js`) shows nothing.
- `Editor.tsx` maps the state `no-key` to the sentence
  Common:EncryptionKeysNotConfigured without an action.
- "private room" stands in 33 values of `public/locales/en/Common.json`,
  two of `EmptyView.json` and two of `Settings.json`.

## Goals / Non-Goals

**Goals:**
- The screens match the mockups in structure, texts and the three widths.
- The flows behind them (generation, import, export, rotation, deletion,
  reset, passkey, auto-lock) keep their code and their tests.
- One update of the screenshot baselines, at the end.

**Non-Goals:**
- Renaming locale keys, routes, stores, files or OpenSpec capabilities.
- New behaviour of the key or of the invitation.
- The remembered device: its sentence and Common:ForgetDeviceButton keep
  their behaviour and move into the group of lock settings.

## Decisions

1. **Only values change for the rename.** Common:Private and the other
   values that say "private room" are reworded in English and translated
   again in the other 31 languages with the translation skills; no key is
   renamed, so no call site moves and the snapshots that freeze keys
   (source-checks.md) stay. The main specs keep naming the keys, so only the
   requirement "The section and its rooms are called encrypted" is added.
   - Alternative: rename the keys too (Common:Encrypted...). Rejected: some
     forty keys across six packages and their tests for no visible gain.
   - A check for the scenario "No text says private": a unit test in
     `common/tests` or next to the locale tests greps the English values.

2. **Key setup keeps its three states and numbers two of them.** The step
   `explanation` stays in `KeySetupStep`; the label counts the steps after
   it. Titles and the primary label come from a table per step. The
   requirement is renamed, since its name said three steps.

3. **The warnings are the kit's bar.** Both warnings of key setup, the note
   of the no-key block and the reset block use `PublicRoomBar` with the
   colours the mockup sets through its custom properties; the reset block is
   the one the page of the mockup calls "the red hint".

4. **The length rule is a line of `PassphraseCreationFields`.** The line
   stands under the field in all three dialogs that create a passphrase and
   carries an icon named Common:PassphraseRuleMet or
   Common:PassphraseRuleNotMet for assistive technology. The tooltip of the
   field stays: "The passphrase rules tooltip leaves the dialog readable"
   covers three dialogs and is not changed here.
   - Trade-off: the rule is said twice, in the line and in the tooltip.

5. **Download stays the HTML kit.** `downloadRecoveryKitHtml` is untouched;
   the button reads Common:Download. Print and copy become links
   (`Link`, type action) with the names they have.

6. **The no-key block and the empty section share one illustration and
   nothing else.** The block of Keys management is markup of `KeysList`; the
   empty section is a new branch of the empty view, chosen when the key list
   is known and empty, the user is no guest and the list is the unfiltered
   one. The key list comes from the encryption context the list already
   reads for the locked block.

7. **Lock settings are regrouped, not rewritten.** The block
   Common:ThisDevice becomes Common:KeyLock with the note; the auto-lock
   selector moves in as its first setting with its sentence, then the
   passkey toggle, the remembered device, Common:LockNow. "Forget device and
   Lock now are offered one at a time" holds as before.

8. **The locked block becomes `PublicRoomBar` with the unlock button.** The
   requirement keeps its name and its conditions; the illustration and the
   link Common:ForgotPassphrase go, the unlock dialog offers the link.

9. **The line of a selected invitee reads the keys the selector read.**
   `useMissingKeyMarks` already knows who has no key; `Item.js` asks it for
   the person of its row; a selected person the selector was not asked about
   is asked here. The rows of the list have a fixed height, so the line stands
   where the type and the e-mail of the person do and is one short line:
   Common:NoKey and the e-mail. The sentence Common:NoEncryptionKeyMarkHint
   is about 100 characters and would be cut in every language, so it is the
   description of the line.

10. **The editor mounts the shared key setup.** `Editor.tsx` shows a
    `ModalDialog` for `no-key`; Common:GenerateNewKey runs
    `useGenerateKeyFlow` under the provider `EncryptionProviderWrapper`
    already gives the page, and on success the key flow of
    `useFileEncryptionKeys` is started again. A guest gets the sentence
    alone ("Key generation is withheld from guests").
    - The usual end after a new key is Common:EncryptedFileNoAccessYet: the
      file was wrapped for the key the user no longer holds. The text of the
      dialog therefore promises the key, not the file.

11. **The screens follow the mockups in layout, too.** A comparison of
    the built screens with the mockups gave these points, none of which
    changes a flow:
    - Keys management: headings of 16 px, sections 32 px apart without a
      divider, the key as a filled card without a border, the label column
      of the details 120 px wide and above the value on a phone, the block
      of a user without a key centred on a phone. The key with a heading of
      its own, Common:EncryptionKeyTitle; the delete action is named
      Common:DeleteKeyAction; the sentence beside the unlock action is
      Common:KeyUnlockNote, since the one of the bar speaks of the room.
    - The auto-lock selector and the passkey toggle are disabled while the
      key is locked: the mockup shows them so, and neither has an effect
      before the unlock.
    - The reset action stands inside its warning, at its end, and under the
      text on a phone: `KeyWarningBar` takes an `action`.
    - Key setup: Common:GenerateLogoButton stands in the row of the label of
      the passphrase field, the strength at the end of the line of the
      length rule; the recovery words are set in the font of the interface,
      in filled cells inside a bordered box. The title takes a second line
      on a phone instead of being cut, by a style of the dialog; the kit
      header is not changed.
    - The dialog of the editor for a user without a key has no header bar:
      a key icon in a circle, the title and the sentence centred, and the
      two actions. The title stays the accessible name of the dialog.
    - The empty section shows Common:EncryptedRoomsNoKeyStart as a
      paragraph of its own in the colour of the text.

12. **The texts say that the encryption is end-to-end where the user
    decides.** With the section called "Encrypted rooms" the words
    "end-to-end" carry the difference from a room whose files the storage
    encrypts, and they stood only in the section itself. The description of
    the room type, the introduction of key setup and the introduction of
    Keys management now say it, and say what follows: the files are
    encrypted on the device and the server stores them only encrypted. The
    texts say "on your device" in place of "in your browser". They promise
    no more than the main specs do: the contents and the names of the
    files, read by the members of the room (encryption-core, "Metadata is
    visible to the server" and the limits beside it stay as they are). The
    disclosure of the SDK, Common:PrivateRoomDisclosureBody, keeps its
    wording: it names the browser on purpose.

### Texts

New keys of `Common.json` (English values):

| Key | Value |
|-----|-------|
| KeySetupTitle | Create encryption key |
| KeySetupIntro | Encrypted rooms are end-to-end encrypted: your key encrypts files on your device, and the server stores them only encrypted. Setting it up takes two steps. |
| KeySetupStart | Get started |
| KeySetupRecoveryStepTitle | Save your recovery phrase |
| KeySetupPassphraseWarningTitle | Save it somewhere safe |
| KeySetupPassphraseWarningText | We can't restore your passphrase. Without it, you'll need your recovery phrase. |
| PassphraseMinLengthRule | At least {{min}} characters |
| PassphraseRuleMet | Met |
| PassphraseRuleNotMet | Not met |
| RecoveryPhraseWarningTitle | Anyone with this phrase can decrypt your files |
| RecoveryPhraseWarningText | Never share it. We can't recover it for you. |
| KeysNoKeyTitle | Create your encryption key |
| KeysNoKeyInviteNote | Until you have a key, nobody can invite you to an encrypted room. |
| ExportKeyHint | Export key: a .json copy protected by your passphrase |
| HideDetails | Hide details |
| KeyLock | Key lock |
| KeyLockBrowserNote | These settings apply only to this browser. |
| AutoLockHint | Your key locks when you're inactive. You'll need your passphrase to unlock it. |
| PasskeyUnlockHint | Use your fingerprint, face or device PIN instead of the passphrase. |
| LockNowHint | Locks your key until you enter your passphrase again. |
| EncryptedRoomsNoKeyTitle | Encrypt your most sensitive files |
| EncryptedRoomsNoKeyDescription | Files in encrypted rooms are end-to-end encrypted. Only you and the room members can open them. Administrators outside the room cannot. |
| EncryptedRoomsNoKeyStart | To start, create your encryption key. It takes two steps. |
| EncryptedFileNoKeyTitle | You need an encryption key to open this file |
| EncryptedFileNoKeyText | This document is in an encrypted room. Create your encryption key to work with the files of encrypted rooms. |
| EncryptionKeyTitle | Encryption key |
| KeyUnlockNote | Unlock to see file names and to open, upload and download files. |
| DeleteKeyAction | Delete key |

Reworded values of existing keys:

| Key | New value |
|-----|-----------|
| Private | Encrypted rooms |
| PrivateRoomType | Encrypted |
| KeySetupKeyDescription | Encrypts the files you keep in encrypted rooms. It belongs to your account, so it works wherever you sign in. |
| KeySetupNotStored | Neither your passphrase nor your recovery phrase is stored on the server. Nobody, administrators included, can restore them for you. |
| KeySetupRecoveryDescription | 24 words that restore access to your key if you forget the passphrase. You see them only once. |
| CreatePassphraseHint | You'll enter this passphrase to unlock your key when you open encrypted files. |
| RecoveryPhraseHint | If you forget your passphrase, these 24 words are the only way to get back into your encrypted files. Write them down in order, or download them, and keep them somewhere safe and offline. |
| RecoveryPhraseAcknowledge | I've saved my recovery phrase in a safe place |
| KeysManagementIntro | Your encryption key protects files in end-to-end encrypted rooms: the server stores them only encrypted. Your passphrase unlocks the key; your recovery phrase helps restore access if you forget it. |
| NoEncryptionKey | The key protects files in encrypted rooms. You choose a passphrase and receive 24 recovery words. |
| RecoveryPhraseSectionText | Forgot your passphrase? Use your 24 words to set a new one and keep your key. |
| KeyFingerprintHint | Colleagues may ask for it to confirm that your key has changed. |
| AutoLockLabel | Lock automatically |
| PasskeyUnlockLabel | Unlock with passkey |
| ResetEncryptionKeysTitle | Reset encryption key |
| ResetEncryptionKeysHint | Use this only if you've lost both your passphrase and your recovery phrase. You'll permanently lose access to all files encrypted with this key, on all devices. |
| PrivateRoomLockedBarTitle | Your key is locked |
| RememberDeviceHint | Your key stays unlocked on this device for 30 days. Don't use this on a shared computer. |
| PassphraseHint | Enter your passphrase to open files in encrypted rooms. |
| PrivateRoomDescription | End-to-end encrypted: only room members can read the files |
| PrivateRoomEmptyBenefitE2EE | Files are encrypted on your device. |
| DashboardE2eRoomsDescription | End-to-end encrypted rooms. Files are encrypted on your device before upload and only the people you invite can read them. |
| PrivateRoomsListEmptyDescription | Encrypted rooms are end-to-end encrypted. Files are encrypted on your device before upload and only the people you invite can read them. |
| PrivateRoomPanelDescription | A room for confidential files with end-to-end encryption: files are encrypted on your device, and only room members can read them. An encrypted room cannot be turned into a regular room. |
| every other value with "private room" | the same sentence with "encrypted room" |

Common:ResetEncryptionKeysCta and Common:ThisDevice lose their last call
sites and are removed.

## Risks / Trade-offs

- [The sidebar label is on most screenshots of the client suite] -> The
  baselines are updated once, in the last task group, with
  `--update-snapshots=changed`, and the diff is read before it is committed:
  only pictures with the label may move.
- [Specs that find elements by "Private rooms"] -> About twenty spec files;
  they are edited in the task of the rename and run in Docker.
- [A value reworded in English and left behind in a translation] -> The
  task runs `translate-stale` after the translation skills.
- [Decision 4 says the length twice] -> Accepted until the tooltip gets a
  change of its own.
- [Decision 10 mounts key setup in the editor for the first time] -> The
  dialog is the shared one the client and the SDK run; the E2E case creates
  a key in the editor page and expects the state after it.
- [Common:ResetEncryptionKeysTitle also titles the confirmation dialog] ->
  Both read "Reset encryption key" after the change, which is the intent.

## Open Questions

- The address behind "How it works", once the help centre or the blog has
  the page. Adding the link is a change of one requirement.
