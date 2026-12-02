# Spec Delta

## ADDED Requirements

### Requirement: Key setup names its introduction and its steps
The system SHALL title the introduction of key setup Common:KeySetupTitle, open it with the sentence Common:KeySetupIntro and label its action Common:KeySetupStart. It SHALL title the passphrase step Common:CreatePassphrase with the action Common:ContinueButton, and the recovery phrase step Common:KeySetupRecoveryStepTitle with the confirming action Common:GenerateNewKey.

#### Scenario: Introduction
- **WHEN** key setup opens
- **THEN** the dialog is titled Common:KeySetupTitle, shows Common:KeySetupIntro above the three terms and offers Common:KeySetupStart

#### Scenario: Last step
- **WHEN** the recovery phrase step is open
- **THEN** the dialog is titled Common:KeySetupRecoveryStepTitle and its confirming action reads Common:GenerateNewKey

### Requirement: The passphrase step warns that the passphrase cannot be restored
The system SHALL show on the passphrase step of key setup the sentence Common:CreatePassphraseHint and, under it, a warning block with a warning icon, the title Common:KeySetupPassphraseWarningTitle and the text Common:KeySetupPassphraseWarningText. The warning SHALL NOT be told by colour alone.

#### Scenario: Passphrase step opened
- **WHEN** the passphrase step is open
- **THEN** the warning block stands above the passphrase field with its icon, title and text

### Requirement: The length rule of a new passphrase stands under its field
The system SHALL show under the field of a new passphrase the rule Common:PassphraseMinLengthRule, which names the 12 characters, from the moment the field is shown and before anything is typed. Once the user has typed, the rule SHALL be shown as not met while the passphrase is shorter and as met when it is long enough, by a text or an icon assistive technology reads and not by colour alone.

#### Scenario: Before typing
- **WHEN** the passphrase step of key setup opens with an empty field
- **THEN** Common:PassphraseMinLengthRule is shown under the field

#### Scenario: Too short
- **WHEN** the user has typed five characters
- **THEN** the rule is shown as not met and the field is marked invalid

#### Scenario: Long enough
- **WHEN** the user has typed sixteen characters that match no common pattern
- **THEN** the rule is shown as met

### Requirement: The recovery phrase step warns in a block of its own
The system SHALL show on the recovery phrase step, between the sentence Common:RecoveryPhraseHint and the words, a warning block with a warning icon, the title Common:RecoveryPhraseWarningTitle and the text Common:RecoveryPhraseWarningText. The recovery kit SHALL keep its own warning, Common:RecoveryPhraseWarning.

#### Scenario: Recovery phrase step opened
- **WHEN** the recovery phrase step is open
- **THEN** the warning block stands above the 24 words with its icon, title and text

### Requirement: Keys management invites a user without a key to create one
The system SHALL show to a user whose key list is known to hold no key, under the heading Common:EncryptionKeys with the Common:NoKey badge, a block with an illustration, the title Common:KeysNoKeyTitle, the sentence Common:NoEncryptionKey, the primary action Common:GenerateNewKey and the link Common:ImportKey, and under the block the note Common:KeysNoKeyInviteNote. The illustration SHALL be decoration, hidden from assistive technology.

#### Scenario: User without a key
- **WHEN** a user who holds no key opens Keys management
- **THEN** the block shows the title, the sentence and both actions, and the note under it says that nobody can invite the user until they have a key

#### Scenario: Create from the block
- **WHEN** the user presses Common:GenerateNewKey in the block
- **THEN** key setup opens on its introduction

#### Scenario: Narrow screen
- **WHEN** the block is shown on a phone
- **THEN** the illustration stands above the texts and nothing is cut

### Requirement: Key actions stand in the row of the creation date
The system SHALL show the actions of a key in Keys management, change passphrase, export and delete, as icon buttons at the end of the row that shows when the key was created. The export action SHALL explain in its tooltip that it saves a copy of the key protected by the passphrase (Common:ExportKeyHint), while its name for assistive technology stays Common:ExportKey.

#### Scenario: Row of the creation date
- **WHEN** a user with a key opens Keys management
- **THEN** the row of the creation date ends with the three actions, in the order change passphrase, export, delete

#### Scenario: Export explained
- **WHEN** the export action is hovered or takes the keyboard focus
- **THEN** Common:ExportKeyHint is shown, and assistive technology reads the action as Common:ExportKey

### Requirement: Key lock settings are grouped and explained
The system SHALL show the settings that lock and unlock the key in Keys management under the heading Common:KeyLock with the note Common:KeyLockBrowserNote, which says that they apply to this browser only. The auto-lock selector SHALL carry the sentence Common:AutoLockHint, the passkey toggle Common:PasskeyUnlockHint and Common:LockNow the sentence Common:LockNowHint. The system SHALL NOT offer a way to switch the auto-lock off.

#### Scenario: Settings of a user with a key
- **WHEN** a user who holds a key opens Keys management
- **THEN** the heading, the note and the three sentences are shown with their settings

#### Scenario: Auto-lock cannot be switched off
- **WHEN** the user opens the auto-lock selector
- **THEN** it lists the presets of "Auto-lock timeout presets" and no entry that keeps the key unlocked without a limit

### Requirement: Key lock settings wait for the unlock
While the user's key is locked, the system SHALL show the auto-lock selector and the passkey toggle of Keys management disabled.

#### Scenario: Locked key
- **WHEN** a user whose key is locked opens Keys management
- **THEN** the auto-lock selector and the passkey toggle are disabled, and they answer again once the key is unlocked

#### Scenario: Unlocked key
- **WHEN** a user whose key is unlocked opens Keys management
- **THEN** the auto-lock selector and the passkey toggle answer

## MODIFIED Requirements

### Requirement: Key setup is one dialog with an introduction and two steps
The system SHALL run key generation in one dialog that opens with an introduction and goes on with two numbered steps in this order: the passphrase, the recovery phrase. The introduction SHALL carry no step number; each of the two steps SHALL show its number and that there are two (Common:KeySetupStep). The rules of passphrase creation and of the recovery phrase display SHALL apply to their steps unchanged. No key SHALL be registered before the recovery phrase step is confirmed.

#### Scenario: Steps in order
- **WHEN** a user without a key starts key generation
- **THEN** one dialog opens on the introduction, its action leads to the passphrase step, and a valid passphrase leads to the recovery phrase step

#### Scenario: Step shown
- **WHEN** the passphrase step or the recovery phrase step is open
- **THEN** the dialog shows the number of the step, 1 or 2, and that there are two steps

#### Scenario: Introduction carries no number
- **WHEN** the introduction is open
- **THEN** no step number is shown

#### Scenario: Nothing registered before the last step
- **WHEN** the user leaves the dialog on the introduction or on the passphrase step
- **THEN** no key is registered

### Requirement: Recovery phrase is shown once and must be acknowledged
The system SHALL display the 24-word recovery phrase after key generation as a numbered list in the order of the phrase, with download (HTML recovery kit) as a button and print and copy as links beside it, and SHALL require the user to tick the acknowledgement (Common:RecoveryPhraseAcknowledge) before the dialog can be closed. The acknowledgement SHALL be available whether or not a save action was used, and a save action SHALL NOT tick it.

#### Scenario: Acknowledge before close
- **WHEN** the recovery phrase dialog is open and the checkbox is not ticked
- **THEN** the confirm action is unavailable

#### Scenario: Copy to clipboard
- **WHEN** the user clicks copy
- **THEN** the phrase is copied and Common:Copied is shown

#### Scenario: Words written down by hand
- **WHEN** the recovery phrase dialog opens and the user has used none of the save actions
- **THEN** the acknowledgement can be ticked, and ticking it makes the confirm action available

#### Scenario: Save action does not acknowledge
- **WHEN** the user prints, downloads or copies the phrase and does not tick the acknowledgement
- **THEN** the confirm action stays unavailable and no key is registered

#### Scenario: Numbered words
- **WHEN** the recovery phrase dialog is open
- **THEN** each of the 24 words is shown with its position from 1 to 24, read left to right whatever the direction of the interface language

#### Scenario: Numbers stay out of the copy
- **WHEN** the user clicks copy, or selects the words by hand and copies them
- **THEN** the clipboard holds the 24 words separated by spaces and no position number

#### Scenario: Recovery kit
- **WHEN** the user prints or downloads the recovery kit
- **THEN** the kit lists the same 24 words with the same position numbers

### Requirement: Recovery phrase save actions carry icons
The system SHALL show the download action of the recovery phrase as a button with an icon before its label (Common:Download), and the print and copy actions (Common:RecoveryKitPrint, Common:CopyToClipboard) as links without an icon. The label of the download action SHALL NOT name a file format. The three actions SHALL stand in one row where their labels fit and wrap to further rows where they do not. The icon SHALL have the colour of its label, in the light and the dark theme and while the action is disabled, and SHALL NOT be the name of the action for assistive technology.

#### Scenario: Icons shown
- **WHEN** the recovery phrase is shown
- **THEN** the download button shows an icon and Common:Download, and the print and copy links show their labels alone

#### Scenario: Long labels
- **WHEN** the labels of the three actions do not fit in one row
- **THEN** the actions wrap and no label is cut

#### Scenario: Name of an action
- **WHEN** assistive technology reads the download action
- **THEN** it reads the label and nothing for the icon

#### Scenario: Dark theme
- **WHEN** the recovery phrase is shown in the dark theme
- **THEN** the icon has the colour of the label next to it and is as readable as the label

### Requirement: Keys management shows whether the key is locked
The system SHALL show beside the heading of the key in Keys management the state of the user's key with a text, Common:KeyLocked or Common:KeyUnlocked, the words of the room header. The state SHALL NOT be told by colour alone and SHALL follow a lock or an unlock without a page reload. It SHALL NOT be shown to a user without a key or while the key list is not known. The page SHALL NOT show a status of the key itself, such as Common:Active.

#### Scenario: Locked key
- **WHEN** a user whose key is locked opens Keys management
- **THEN** the heading of the key shows Common:KeyLocked

#### Scenario: Key locks while the page is open
- **WHEN** the key is locked by the idle timeout or by Common:LockNow while the page is open
- **THEN** the heading shows Common:KeyLocked without a page reload

#### Scenario: User without a key
- **WHEN** a user who holds no key opens Keys management
- **THEN** no state is shown beside the heading

### Requirement: Key status badges are readable
The system SHALL show the Common:NoKey badge and the badge of the key state (Common:KeyLocked, Common:KeyUnlocked) of the keys management page with a contrast of at least 4.5:1 between the badge text and the badge background, in the light and in the dark theme.

#### Scenario: Active key in the light theme
- **WHEN** a user with a key opens the keys management page in the light theme
- **THEN** the text of the badge of the key state has a contrast of at least 4.5:1 against the badge

#### Scenario: No key in the dark theme
- **WHEN** a user without a key opens the keys management page in the dark theme
- **THEN** the text of the Common:NoKey badge has a contrast of at least 4.5:1 against the badge

### Requirement: Technical key details are folded
The system SHALL show the key id and the algorithm of a key in Keys management under a control named Common:Details that is closed when the page opens, and SHALL keep the creation date and the fingerprint in view. While it is open the control SHALL read Common:HideDetails. The control SHALL be operable from the keyboard and SHALL expose whether it is open.

#### Scenario: Page opens
- **WHEN** a user with a key opens Keys management
- **THEN** the creation date and the fingerprint are shown, and the key id and the algorithm are not

#### Scenario: Details opened
- **WHEN** the user activates Common:Details with a pointer, Enter or Space
- **THEN** the key id and the algorithm are shown, the control reads Common:HideDetails and is exposed as expanded

### Requirement: Keys management offers to unlock a locked key
While the user's key is locked, the system SHALL show under the key a primary action labelled Common:UnlockKey, which raises the unlock dialog, with the sentence Common:KeyUnlockNote beside it. Neither SHALL be shown while the key is unlocked.

#### Scenario: Unlock from the page
- **WHEN** the user presses Common:UnlockKey in Keys management and enters the passphrase
- **THEN** the key is unlocked, the heading shows Common:KeyUnlocked, and the sentence and the action are gone

#### Scenario: Unlock cancelled
- **WHEN** the user presses Common:UnlockKey and dismisses the dialog
- **THEN** the page stays as it was, with the action offered

#### Scenario: Unlocked key
- **WHEN** a user whose key is unlocked opens Keys management
- **THEN** no unlock action is shown

### Requirement: Reset all keys with a typed token
The system SHALL offer the action Common:ResetKey, in a block of its own at the end of Keys management headed Common:ResetEncryptionKeysTitle with the warning Common:ResetEncryptionKeysHint, to a user who lost both passphrase and recovery phrase; it SHALL require typing the localized token (Common:ResetEncryptionKeysConfirmationToken, compared trimmed and case-insensitively), then read the user's key list from the server, delete every envelope it lists, unused ones included, lock the identity and refresh the list.

#### Scenario: Token mismatch
- **WHEN** the typed text does not match the token
- **THEN** the confirm button stays disabled

#### Scenario: Partial failure
- **WHEN** some key deletions fail
- **THEN** Common:ResetEncryptionKeysPartialFailure reports the count and the identity is still locked

#### Scenario: Key registered after the page opened
- **WHEN** a key was registered for the user on another device after Keys management was opened, and the user confirms a reset
- **THEN** that key is deleted together with the keys the page showed

#### Scenario: List cannot be read at confirmation
- **WHEN** the read of the key list at the confirmation of a reset fails
- **THEN** Common:ResetEncryptionKeysFailed is shown and no key is deleted

### Requirement: A locked key is reported by a block in a private room
The system SHALL show a block (Common:PrivateRoomLockedBarTitle, Common:PrivateRoomLockedBarText) with a lock icon and a primary unlock action (Common:UnlockKey), and without an illustration or a link of its own, above the file list of a private room, or of a folder inside one, while the user's key is configured and locked. The block SHALL NOT be shown while the room's own unlock request is pending, to a user without a key, or while the key list is not known.

#### Scenario: Prompt cancelled on entry
- **WHEN** a user with a locked key opens a private room and cancels the unlock dialog
- **THEN** the block is shown above the file list with the unlock action

#### Scenario: Unlock from the block
- **WHEN** the user presses Common:UnlockKey and enters the passphrase
- **THEN** the block is removed and the file names are decrypted, without a page reload

#### Scenario: Unlock from the block cancelled
- **WHEN** the user presses Common:UnlockKey and cancels the dialog
- **THEN** the block stays

#### Scenario: Key locks while the room is open
- **WHEN** the key is locked by the idle timeout or by Common:LockNow while a private room is open
- **THEN** the block is shown without a new prompt

#### Scenario: Remembered device
- **WHEN** a user opens a private room on a remembered device
- **THEN** the key is unlocked without a prompt and the block is not shown at any moment

#### Scenario: Entry prompt open
- **WHEN** the unlock dialog raised on entering the room is open
- **THEN** the block is not shown under it

#### Scenario: User without a key
- **WHEN** a user whose key list is known to hold no key, or is not known, opens a private room
- **THEN** the block is not shown

#### Scenario: Forgot passphrase from the block
- **WHEN** the user presses Common:UnlockKey in the block
- **THEN** the unlock dialog offers Common:ForgotPassphrase, which opens the recovery-phrase flow

#### Scenario: Room without files
- **WHEN** a user with a locked key opens a private room that holds no file and cancels the unlock dialog
- **THEN** the block is shown and the empty view of the room is not

### Requirement: Keys management controls are reachable with Tab
The system SHALL make every enabled control of the keys management page a tab stop, in the order the page displays them: the key card's change-passphrase, export and delete actions, the unlock, delete-unused, generate, import and recovery-phrase actions, the device section's auto-lock selector, passkey toggle, forget-device and lock-now actions, and the reset action. A disabled control SHALL NOT be a tab stop.

#### Scenario: Tab across the key card
- **WHEN** a user with a key moves the focus with Tab across the key card
- **THEN** it visits the Common:ChangePassphrase, Common:ExportKey and Common:DeleteKeyAction actions in that order

#### Scenario: No key yet
- **WHEN** a user without a key moves the focus with Tab from Common:GenerateNewKey
- **THEN** the next stop is Common:ImportKey

#### Scenario: Device section
- **WHEN** the device is remembered, the identity is unlocked and the user tabs through the device section
- **THEN** the focus visits the auto-lock selector, the passkey toggle when it is offered and Common:LockNow in their displayed order

#### Scenario: Device section while locked
- **WHEN** the device is remembered, the identity is locked and the user tabs through the device section
- **THEN** the focus visits the auto-lock selector, the passkey toggle when it is offered and Common:ForgetDeviceButton in their displayed order

#### Scenario: Action disabled during a deletion
- **WHEN** a key is being deleted
- **THEN** Tab skips that key card's actions

### Requirement: Keys management actions answer Enter and Space
The system SHALL run a keys management action when Enter or Space is pressed while it has the focus, exactly as a click on it does.

#### Scenario: Export from the keyboard
- **WHEN** the Common:ExportKey action has the focus and the user presses Enter
- **THEN** the passphrase prompt of the export opens with the focus in its passphrase field

#### Scenario: Lock with Space
- **WHEN** Common:LockNow has the focus and the user presses Space
- **THEN** the identity is locked, Common:EncryptionLocked is shown and the page does not scroll

#### Scenario: Delete from the keyboard
- **WHEN** the Common:DeleteKeyAction action has the focus and the user presses Space
- **THEN** the delete warning opens, and nothing is deleted before it is confirmed

### Requirement: Keys management actions are announced as named buttons
The system SHALL expose each keys management action to assistive technology as a button with a name: the key card actions as Common:ChangePassphrase, Common:ExportKey and Common:DeleteKeyAction, and the import, recovery-phrase, forget-device and lock-now actions by their visible text.

#### Scenario: Key card actions announced
- **WHEN** a screen reader reaches the key card's actions
- **THEN** it announces three buttons named Common:ChangePassphrase, Common:ExportKey and Common:DeleteKeyAction

#### Scenario: Text actions announced
- **WHEN** a screen reader reaches Common:LockNow
- **THEN** it announces a button named by that text

## RENAMED Requirements

- FROM: `### Requirement: Key setup is one dialog of three steps`
- TO: `### Requirement: Key setup is one dialog with an introduction and two steps`
