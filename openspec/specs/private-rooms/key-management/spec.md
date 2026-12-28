# Private Rooms Key Management Specification

## Purpose
Describes the identity lifecycle as the user experiences it: creating encryption keys, unlocking them on a device, keeping a device unlocked, locking, recovering a lost passphrase, moving keys between devices, resetting all keys or deleting unused ones, and the prompts that guide a user who enters a private room without a usable key. The Keys management tab in the profile is the home of these flows; the unlock dialog appears wherever an encrypted operation needs the identity. Implementation: `packages/client/src/pages/Profile/Section/Body/sub-components/keys-management/**`, `packages/shared/dialogs/{passphrase-modal,key-generation,key-recovery,key-change-dialog}`, `packages/shared/context/encryption/EncryptionContext.tsx`, `packages/client/src/components/EncryptionProviderWrapper.jsx`.

## Requirements

### Requirement: Generate a new key
The system SHALL let a user with no key generate one from the Keys management tab (Common:GenerateNewKey) or when choosing the Private room type: the user sets a passphrase, receives a recovery phrase, and the sealed envelope plus public key are registered on the server. Success is confirmed with Common:EncryptionKeyGenerated. The action SHALL NOT be offered while the user has a key, nor while the user's key list is not known because it has not loaded or failed to load.

#### Scenario: First key
- **WHEN** a user without keys completes passphrase creation and acknowledges the recovery phrase
- **THEN** a key pair is registered and the identity is unlocked on this device

#### Scenario: Generation fails
- **WHEN** registration on the server fails
- **THEN** an error toast is shown and no key is left half-registered

#### Scenario: Key already exists
- **WHEN** the user already has a key
- **THEN** Keys management offers no way to generate another one

#### Scenario: Key list could not be loaded
- **WHEN** the user opens Keys management and the request for their key list fails
- **THEN** Common:EncryptionKeysLoadFailed is shown with Common:TryAgain, no generate or import action is offered, and no key is registered until a reload of the list answers with an empty list

### Requirement: Passphrase strength gate
The system SHALL require a new passphrase of at least 12 characters, show its strength as a grade, and SHALL refuse passphrases that match a common pattern (keyboard rows, sequences, brand names), at key creation, after a recovery with the recovery phrase and at a passphrase change, naming that refusal as the error of the passphrase field in each. The strength line SHALL show the grade alone and SHALL NOT advise adding a capital letter, a digit or a punctuation character.

#### Scenario: Too short
- **WHEN** the user enters an 11-character passphrase
- **THEN** the confirm button stays disabled

#### Scenario: Common pattern
- **WHEN** the user enters a passphrase built from a keyboard row or the product name
- **THEN** it is rejected as weak even if it is long enough

#### Scenario: Common pattern at key creation
- **WHEN** the user enters a passphrase of 12 or more characters built from a common pattern, such as one holding "admin", in the key setup dialog
- **THEN** the passphrase field is marked invalid with Common:PassphraseCommonPattern as its error, and Common:ContinueButton stays disabled

#### Scenario: Passphrase change
- **WHEN** the user enters a new passphrase built from a common pattern in the passphrase change dialog
- **THEN** the new passphrase field is marked invalid with Common:PassphraseCommonPattern as its error, and the change MUST NOT be submitted

#### Scenario: Strength line shows a grade only
- **WHEN** the user types a new passphrase without a capital letter, a digit or a punctuation character
- **THEN** the strength line shows Common:PassphraseStrengthLabel with one grade and no advice to add a character of any kind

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

### Requirement: Unlock with the passphrase
The system SHALL prompt for the passphrase (Common:EnterPassphrase) whenever an encrypted operation needs the locked identity, SHALL label the confirm action of that prompt Common:UnlockKey, SHALL accept Enter as confirmation, and SHALL report a wrong passphrase with Common:InvalidPassphrase without closing the dialog.

#### Scenario: Enter confirms
- **WHEN** the user types the passphrase and presses Enter
- **THEN** the identity is unlocked and the pending operation continues

#### Scenario: Wrong passphrase
- **WHEN** the entered passphrase does not open the envelope
- **THEN** Common:InvalidPassphrase is shown and the user can retry

#### Scenario: Cancel
- **WHEN** the user closes the dialog
- **THEN** the pending operation is aborted and nothing is decrypted

#### Scenario: Confirm action names the unlock
- **WHEN** the unlock dialog opens
- **THEN** its confirm action is labelled Common:UnlockKey

### Requirement: Forgot passphrase link
The system SHALL offer a Common:ForgotPassphrase link in the unlock dialog from the moment the dialog opens, wherever the dialog has a recovery path to lead to, and SHALL keep it after a failed attempt. The link SHALL lead to the recovery-phrase flow and SHALL stand after the remember-device option, as "Remember this device" places it.

#### Scenario: Link before any attempt
- **WHEN** the unlock dialog opens and nothing has been typed
- **THEN** the Forgot passphrase link is visible and opens the recovery flow

#### Scenario: Link after failure
- **WHEN** an unlock attempt failed
- **THEN** the Forgot passphrase link is visible and opens the recovery flow

#### Scenario: Link under the remember option
- **WHEN** the unlock dialog opens with the remember-device option
- **THEN** the Forgot passphrase link follows that option and its hint in the reading and the Tab order

#### Scenario: Passphrase creation
- **WHEN** the passphrase-creation dialog is open
- **THEN** no Forgot passphrase link is shown

### Requirement: Remember this device
The system SHALL offer a "remember this device" option in the unlock dialog where enabled; when ticked, later identity requests on this device SHALL need no prompt until the user locks or forgets the device, deletes or resets the key, or the remembered record exceeds its maximum age (30 days by default). The option SHALL explain that it outlasts auto-lock and expires. It SHALL sit directly under the passphrase field, before the dialog's other links, and SHALL NOT be ticked by default.

#### Scenario: Remembered
- **WHEN** the user unlocks with the option ticked and reloads the page
- **THEN** the next encrypted operation runs without a passphrase prompt

#### Scenario: Forget device
- **WHEN** the user clicks Common:ForgetDeviceButton in Keys management
- **THEN** the stored unlock is removed, Common:DeviceUnlockForgotten is shown, and the next operation prompts again

#### Scenario: Passphrase changed on a remembered device
- **WHEN** the user changes the passphrase of the key on a device that is remembered
- **THEN** the remembered record is removed from this device, and the next encrypted operation asks for the new passphrase or a passkey

#### Scenario: Passphrase changed on another device
- **WHEN** the user changes the passphrase on one device while another device is remembered
- **THEN** the other device keeps its remembered record until it is locked, forgotten or past its maximum age

#### Scenario: Remembered record expired
- **WHEN** a remembered device needs the identity more than 30 days after the record was written
- **THEN** the record is discarded and the user is prompted for the passphrase (or passkey) as if the device had never been remembered

#### Scenario: Option explains the trade-off
- **WHEN** the unlock dialog shows the remember option
- **THEN** its hint (Common:RememberDeviceHint) states that the key stays on this device across auto-lock and expires after 30 days

#### Scenario: Option placed with the passphrase field
- **WHEN** the unlock dialog opens with the remember option
- **THEN** the option follows the passphrase field, comes before the forgot-passphrase and passkey links in the reading and the Tab order, and is not ticked

#### Scenario: Remembered until right after the unlock
- **WHEN** the user unlocks with the option ticked from Common:UnlockKey in Keys management
- **THEN** Common:DeviceUnlockRememberedUntil is shown on the page as soon as the key is unlocked, without a reload or leaving the page

### Requirement: Passkey unlock
The system SHALL offer a passkey toggle (Common:PasskeyUnlockLabel) when the platform supports it or a passkey is already enrolled. Enrolling requires an unlocked identity; once enrolled, the unlock dialog SHALL try the passkey automatically on open before asking for the passphrase.

#### Scenario: Enrol
- **WHEN** an unlocked user enables the toggle and completes the authenticator prompt
- **THEN** Common:PasskeyEnabled is shown and the toggle stays on

#### Scenario: Enrol fails
- **WHEN** the authenticator does not support the required extension
- **THEN** Common:PasskeyEnrollFailed is shown and the toggle stays off

#### Scenario: Auto-try on unlock
- **WHEN** an enrolled user triggers an unlock dialog
- **THEN** the passkey prompt is attempted once before the passphrase field is used

#### Scenario: Remove
- **WHEN** the user disables the toggle
- **THEN** the passkey record is deleted and Common:PasskeyDisabled is shown

### Requirement: Auto-lock timeout presets
The system SHALL let the user pick an auto-lock timeout of 5, 15 or 30 minutes (30 by default) and SHALL NOT offer a preset longer than the 30-minute limit of the in-memory key. The identity SHALL lock after that much inactivity (mouse, keyboard, touch, a scroll of the page or of a list in it). It SHALL NOT lock because the tab is hidden, with any preset. On a remembered device auto-lock SHALL wipe the in-memory key and the filename cache but SHALL NOT delete the remembered record.

#### Scenario: Idle lock
- **WHEN** the preset is 5 minutes and the user is inactive for 5 minutes
- **THEN** the identity locks and the filename cache is cleared

#### Scenario: Tab hidden
- **WHEN** the preset is 5 or 15 minutes and the tab is hidden
- **THEN** the identity stays unlocked, and the page shows Common:KeyUnlocked when the user returns to it within the idle time

#### Scenario: Tab hidden with the default preset
- **WHEN** the preset is 30 minutes and the tab is hidden
- **THEN** the identity stays unlocked

#### Scenario: Document opened in another tab
- **WHEN** the preset is 5 minutes and the user opens a document of a private room, which opens the editor in a new tab, and returns to the file list within 5 minutes
- **THEN** the file list shows Common:KeyUnlocked and no locked-key block

#### Scenario: Idle time runs while the tab is hidden
- **WHEN** the preset is 5 minutes and the tab stays hidden for more than 5 minutes without activity in it
- **THEN** the identity of that tab is locked by the idle timeout

#### Scenario: Preset off
- **WHEN** the value stored by an earlier version is off or 60 minutes
- **THEN** the setting shows 30 minutes and the identity locks as with that preset

#### Scenario: Offered presets
- **WHEN** the user opens the auto-lock list
- **THEN** it offers Common:AutoLock5m, Common:AutoLock15m and Common:AutoLock30m, and nothing else

#### Scenario: Auto-lock on a remembered device
- **WHEN** the device is remembered and the idle timeout locks the identity
- **THEN** the next encrypted operation restores the key from the device record without a prompt, and Keys management still shows the device as remembered

#### Scenario: Scrolling a list counts as activity
- **WHEN** the preset is 5 minutes and the user does nothing but scroll the file list of a room for 6 minutes
- **THEN** the identity stays unlocked, and it locks 5 minutes after the last scroll

### Requirement: Lock now
The system SHALL offer Common:LockNow while the identity is unlocked; it SHALL wipe the in-memory key, forget the remembered device and confirm with Common:EncryptionLocked. Besides Forget device, a key deletion, a reset and record expiry, Lock now is the only lock that removes the remembered record.

#### Scenario: Manual lock
- **WHEN** the user clicks Lock now
- **THEN** the identity is locked, the device is forgotten and the next operation prompts for the passphrase

### Requirement: Export a key
The system SHALL export a registered key as a JSON file named after the key fingerprint after the user confirms the passphrase, confirming with Common:EncryptionKeyExported. The export contains the sealed envelope, never the raw private key. The file name SHALL NOT carry a product or brand name.

#### Scenario: Export
- **WHEN** the user chooses export and enters the correct passphrase
- **THEN** an `encryption-key-<fingerprint>.json` file is downloaded

### Requirement: Import a key
The system SHALL import a key from a previously exported JSON file (Common:ImportKey) for a user who has no key: the user picks the file, enters its passphrase, and the key is registered for this account and unlocked, confirming with Common:EncryptionKeyImported. Over HTTP the import SHALL be refused with Common:EncryptionRequiresHttps. The action SHALL NOT be offered while the user has a key, nor while the user's key list is not known.

#### Scenario: Import
- **WHEN** a user without a key selects a valid export file and enters the right passphrase
- **THEN** the key becomes the user's key and is unlocked

#### Scenario: Wrong passphrase on import
- **WHEN** the passphrase does not open the imported envelope
- **THEN** Common:InvalidPassphrase is shown and nothing is registered

#### Scenario: Key already exists
- **WHEN** the user already has a key
- **THEN** Keys management offers no import

#### Scenario: Key list not known
- **WHEN** the user's key list has not loaded or failed to load
- **THEN** Keys management offers no import

### Requirement: Change passphrase
The system SHALL let the user re-seal their key under a new passphrase after proving the current one, replacing the envelope in place, locking the identity and removing the remembered record of this device, confirming with Common:PassphraseUpdated. The recovery phrase SHALL keep working.

#### Scenario: Rotate passphrase
- **WHEN** the user enters the current passphrase and a new acceptable one
- **THEN** the envelope on the server is replaced and the old passphrase no longer unlocks it

#### Scenario: Key list not read again after the change
- **WHEN** the passphrase is changed and the following read of the key list fails
- **THEN** the page that made the change unlocks with the new passphrase and refuses the old one, without a reload

### Requirement: Recover with the recovery phrase
The system SHALL let the user restore access on this device by entering the 24-word phrase (Common:UseRecoveryPhrase) and then set a new passphrase; success is confirmed with Common:RecoveryPhraseRestored. A wrong phrase SHALL report Common:InvalidRecoveryPhrase. Once the key is sealed under the new passphrase the system SHALL remove the remembered record of this device, as a passphrase change does.

#### Scenario: Recovery
- **WHEN** the user enters the correct phrase and a new passphrase
- **THEN** the identity is unlocked and sealed under the new passphrase

#### Scenario: Recovery on a remembered device
- **WHEN** the user recovers with the phrase on a device that is remembered
- **THEN** the remembered record is removed from this device, and after the key is locked the next encrypted operation asks for the new passphrase or a passkey

#### Scenario: Recovery that fails to store the key
- **WHEN** the server refuses the key sealed under the new passphrase
- **THEN** the remembered record is kept

### Requirement: Delete a key
The system SHALL delete a registered key only after a warning (Common:DeleteKeyWarning) that lists the private rooms in which the user holds file access entries, all of which become unreadable without the user's only key, followed by passphrase confirmation, confirming with Common:EncryptionKeyDeleted. The confirm action SHALL wait for the list; when the rooms cannot be listed, the warning is shown without it.

#### Scenario: Delete
- **WHEN** the user confirms the warning and enters the key's passphrase
- **THEN** the key is removed from the server and from the list

#### Scenario: Affected rooms listed
- **WHEN** the delete-key warning opens for a user who holds access entries in three private rooms
- **THEN** the warning names those three rooms (Common:DeleteKeyAffectedRooms) before the user can confirm

#### Scenario: No affected rooms
- **WHEN** the user holds no access entry in any private room
- **THEN** the warning states that no room is affected (Common:DeleteKeyNoAffectedRooms)

### Requirement: Reset all keys with a typed token
The system SHALL offer Common:ResetKey, in a block at the end of Keys management headed Common:ResetEncryptionKeysTitle with the warning Common:ResetEncryptionKeysHint, to a user who lost both passphrase and recovery phrase; it SHALL require typing the localized token (Common:ResetEncryptionKeysConfirmationToken, compared trimmed and case-insensitively), then read the key list from the server, delete every envelope it lists, unused ones included, lock the identity and refresh the list.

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

### Requirement: Device setup hint on entering a private room without keys
The system SHALL show, once per browser session, an info toast (Common:EncryptionDeviceSetupHint) with a link to Keys management when a user whose account has no encryption key enters a private room. The hint SHALL wait until the user's key list is known.

#### Scenario: First private room this session
- **WHEN** a user without an encryption key opens a private room
- **THEN** the hint toast appears with the link

#### Scenario: Second room same session
- **WHEN** the same user opens another private room
- **THEN** the hint is not repeated

#### Scenario: Key list not known
- **WHEN** a user opens a private room while their key list has not loaded or failed to load
- **THEN** no hint is shown until the list has loaded and holds no key

### Requirement: Ghost-state notification
The system SHALL show, once per session and once more after the user resets their keys, a toast (Common:GhostStateDetected) linking to Keys management when a download, copy or filename recovery fails because the user's key cannot unwrap the file. It SHALL NOT show that toast for a file whose access entry names a key the user no longer holds.

#### Scenario: Unreadable file
- **WHEN** an encrypted operation finds no usable wrap for the current user
- **THEN** the ghost-state toast appears once, later failures in the session stay silent

#### Scenario: File wrapped for a previous key
- **WHEN** filename recovery, a download or a copy meets a file whose access entry names a key that is not in the user's key list
- **THEN** the ghost-state toast is not shown and the session's one toast is not used up

#### Scenario: After a key reset
- **WHEN** the toast was shown in the session, the user resets their keys and an encrypted operation again finds no usable wrap
- **THEN** the toast is shown once more

#### Scenario: Entry of an organization key that is not trusted
- **WHEN** filename recovery, a download or a copy meets an entry the organization issued with a key this device does not trust
- **THEN** the ghost-state toast is not shown and the session's one toast is not used up

### Requirement: Key-change dialog
The system SHALL show a dialog when a peer's public key differs from its pin, naming the peer by display name, stating how long the previous key was active, listing possible causes and an out-of-band verification tip, with accept and refuse actions. Concurrent mismatches SHALL wait for the open dialog and be shown one after another; requests for the same user and key SHALL share the user's one decision. The system SHALL NOT answer a request on the user's behalf.

#### Scenario: Refuse
- **WHEN** the user refuses the changed key
- **THEN** the operation that needed the peer's key fails and the pin is unchanged

#### Scenario: Second mismatch while a dialog is open
- **WHEN** another operation detects a mismatch for a different user or key while a key-change dialog is open
- **THEN** the open dialog stays unanswered until the user decides, and the second request is shown afterwards

#### Scenario: Same key asked twice
- **WHEN** several operations detect the same changed key of the same user while its dialog is open
- **THEN** one dialog is shown and the user's decision answers every waiting request for that key, with no second dialog

#### Scenario: No automatic refusal
- **WHEN** a new mismatch request arrives while a dialog is open
- **THEN** the pending request MUST NOT be resolved as refused by the arrival alone

#### Scenario: Peer named in the dialog
- **WHEN** the key-change dialog opens for a room member whose key changed
- **THEN** the dialog names the member by display name, as the skipped-member toast does; the user id stands in only when the name cannot be loaded

#### Scenario: Peer name not readable
- **WHEN** the server refuses the current user the profile of the peer whose key changed
- **THEN** the dialog names the peer by user id, and no access-denied message, rights refresh or selection reset follows from the refused lookup

#### Scenario: Next request after an answer
- **WHEN** the user answers a key-change dialog while another request for a different user or key is waiting
- **THEN** the waiting request opens as a new dialog with its own peer and fingerprints, and MUST NOT be answered by the same click, key press or key repeat that answered the previous one

### Requirement: Key dialogs are accessible and adapt to narrow screens
The system SHALL present the passphrase, recovery-phrase, key-change, passphrase-change and reset dialogs as centred modals on wide screens and as aside panels on narrow screens; each dialog SHALL expose a dialog role and an accessible name, and every input and action SHALL have an accessible name, so screen readers announce them. The passphrase fields SHALL carry a visible label, which is their accessible name.

#### Scenario: Mobile viewport
- **WHEN** a key dialog opens on a narrow screen
- **THEN** it renders as an aside panel with the same content and actions

#### Scenario: Screen reader
- **WHEN** a key dialog opens
- **THEN** it is announced with its title, every action has an accessible label and every input an accessible name

#### Scenario: Passphrase field
- **WHEN** the passphrase dialog opens
- **THEN** its passphrase and confirmation fields are named by visible labels, Common:Passphrase and Common:ConfirmPassphrase, and a placeholder no longer stands in for a name

#### Scenario: Passphrase-change fields
- **WHEN** the passphrase-change dialog opens
- **THEN** its three fields are named by visible labels, Common:CurrentPassphrase, Common:NewPassphrase and Common:ConfirmNewPassphrase

### Requirement: Unused keys on the server can be deleted
The system SHALL show in Keys management how many of the user's envelopes on the server are not the selected key (Common:UnusedEncryptionKeysNotice) and SHALL offer to delete them (Common:DeleteUnusedEncryptionKeys) after a warning and passphrase confirmation of the selected key; the selected key is never deleted by this action.

#### Scenario: Leftover keys
- **WHEN** the server lists three envelopes for the user
- **THEN** the notice reports two unused keys and the action deletes those two, keeping the selected one

#### Scenario: Single key
- **WHEN** the server lists one envelope for the user
- **THEN** neither the notice nor the action is shown

### Requirement: Key dialogs ignore a click beside them
The system SHALL NOT close a key dialog on a click or tap on the backdrop beside it; the header cross, Escape and the dialog's own actions remain the only ways to close it.

#### Scenario: Backdrop click on the unlock prompt
- **WHEN** the passphrase prompt is open and the user clicks beside the dialog
- **THEN** the dialog stays open and the pending operation keeps waiting for the passphrase

#### Scenario: Backdrop click on the key-change dialog
- **WHEN** a key-change dialog is open and the user clicks beside it
- **THEN** the dialog stays open and the changed key MUST NOT be accepted or refused by that click

#### Scenario: Escape still cancels
- **WHEN** the passphrase prompt is open and the user presses Escape
- **THEN** the dialog closes and the pending operation is aborted, as on Cancel

### Requirement: Closing a key dialog with typed input asks for confirmation
The system SHALL ask for confirmation (Common:UnsavedChanges) before the cross or Escape closes a passphrase-creation, passphrase-change or recovery-phrase-input dialog whose step holds typed input, or a recovery-phrase display whose phrase is not yet acknowledged; declining keeps the dialog open with its input, confirming discards it, whether the answer is given with a pointer or with the keyboard. The unlock prompt, the reset dialog and the key-change dialog SHALL close without a question.

#### Scenario: Typed passphrase kept
- **WHEN** the user has typed a new passphrase, presses Escape and declines the confirmation
- **THEN** the creation dialog stays open with the typed passphrase in place

#### Scenario: Declined from the keyboard
- **WHEN** the user has typed a new passphrase, presses Escape, moves the focus to Common:CancelButton of the confirmation and presses Enter
- **THEN** the creation dialog stays open with the typed passphrase in place and nothing is discarded

#### Scenario: Typed passphrase discarded
- **WHEN** the user has typed a new passphrase, presses Escape and confirms
- **THEN** the dialog closes, key generation is cancelled and no key is registered

#### Scenario: Nothing typed yet
- **WHEN** the creation dialog is open with empty fields and the user presses Escape
- **THEN** the dialog closes at once without a confirmation

#### Scenario: Recovery phrase not yet acknowledged
- **WHEN** the recovery phrase is displayed, the acknowledgement is not ticked and the user clicks the cross
- **THEN** confirmation is asked; confirming cancels the generation, so no key is registered whose phrase was never acknowledged

#### Scenario: Unlock prompt closes at once
- **WHEN** the user has typed into the unlock prompt and presses Escape
- **THEN** the prompt closes without a confirmation and the pending operation is aborted

#### Scenario: Explanation step after going back
- **WHEN** the user typed a passphrase in key setup, went back to the explanation step and presses the cross or Escape there
- **THEN** the dialog closes without a question and the typed passphrase is dropped

### Requirement: Key dialogs take the focus when they open
The system SHALL move the keyboard focus into a key dialog as it opens: to its first text field when it has one, otherwise to the dialog itself, in both the modal and the aside presentation, so the next Tab moves within the dialog and not in the page behind it.

#### Scenario: Prompt opened
- **WHEN** the passphrase prompt opens
- **THEN** the passphrase field has the focus

#### Scenario: Key-change dialog opened
- **WHEN** the key-change dialog opens
- **THEN** the dialog itself has the focus and none of its actions is pre-selected

#### Scenario: Opened as an aside panel
- **WHEN** a key dialog opens on a narrow screen
- **THEN** the focus moves into the panel the same way

#### Scenario: Queued key-change dialog opened
- **WHEN** a waiting key-change request opens right after the user answered the previous one
- **THEN** the new dialog itself has the focus and none of its actions is pre-selected, as for the first dialog

### Requirement: Key dialogs return the focus when they close
The system SHALL return the keyboard focus to the control that opened a key dialog when the dialog closes, whether through its actions, the cross or Escape, as long as that control is still on the page; when a flow replaces one dialog with another, the control that opened the flow receives the focus when the last dialog closes.

#### Scenario: Generation cancelled from the keyboard
- **WHEN** the user opens key generation from Common:GenerateNewKey, presses Escape and confirms the discard
- **THEN** the Common:GenerateNewKey button has the focus again

#### Scenario: Flow ended by a later dialog
- **WHEN** key generation was opened from Common:GenerateNewKey, the recovery-phrase display has replaced the passphrase prompt and the user cancels it
- **THEN** the Common:GenerateNewKey button has the focus again

#### Scenario: Unlock completed
- **WHEN** the passphrase prompt was opened by a keyboard action and the user unlocks
- **THEN** the focus is back on the element that had it before the prompt

### Requirement: Enter confirms a key dialog from its text fields
The system SHALL treat Enter pressed in any text field of a key dialog as its primary action while that action is enabled, SHALL NOT submit while it is disabled, and SHALL leave Enter pressed on a button, link or checkbox to that control, acting once for a held key. In the recovery phrase field Shift+Enter inserts a line break instead.

#### Scenario: Passphrase change on Enter
- **WHEN** the three passphrase-change fields are valid and the user presses Enter in the confirmation field
- **THEN** the envelope is re-sealed as if the primary action were clicked

#### Scenario: Recovery phrase on Enter
- **WHEN** the user has typed the recovery phrase and presses Enter in its field
- **THEN** the phrase is checked as if the primary action were clicked

#### Scenario: Reset token on Enter
- **WHEN** the typed text matches Common:ResetEncryptionKeysConfirmationToken and the user presses Enter in the field
- **THEN** the reset starts as if the primary action were clicked

#### Scenario: Enter while the action is disabled
- **WHEN** the new passphrase is shorter than the minimum and the user presses Enter
- **THEN** nothing is submitted and the dialog stays as it is

#### Scenario: Enter on the cancel action
- **WHEN** the focus is on the cancel action and the user presses Enter
- **THEN** the dialog cancels and nothing is submitted

#### Scenario: Held Enter on an action link
- **WHEN** the user holds Enter on a key dialog's action link, such as Common:GenerateNewKey in the passphrase prompt
- **THEN** the link acts once, not once per auto-repeat

#### Scenario: Line break in the recovery phrase
- **WHEN** the user presses Shift+Enter in the recovery phrase field
- **THEN** a line break is inserted and nothing is submitted

### Requirement: Key-dialog errors are tied to their field
The system SHALL mark an invalid key-dialog field as invalid, attach its error text to the field so that assistive technology reads both together, announce the error when it appears, keep or return the keyboard focus to that field once the failed action has settled, and clear both the mark and the text once the input is corrected.

#### Scenario: Mismatched confirmation
- **WHEN** the confirmation does not match the passphrase
- **THEN** the confirmation field is marked invalid and Common:PassphraseMismatch is attached to it and announced

#### Scenario: Wrong passphrase announced
- **WHEN** an unlock attempt fails
- **THEN** the passphrase field is marked invalid, Common:InvalidPassphrase is attached to it and announced once, and typing again does not repeat the announcement

#### Scenario: Focus kept after a failure
- **WHEN** an unlock attempt fails while the passphrase field had the focus
- **THEN** the passphrase field has the focus again once Common:InvalidPassphrase is shown, so the next keystroke goes into it and Tab stays within the dialog's order

#### Scenario: Wrong recovery phrase
- **WHEN** the typed recovery phrase does not restore the key
- **THEN** the phrase field is marked invalid and Common:InvalidRecoveryPhrase is attached to it

#### Scenario: Error cleared
- **WHEN** the user corrects the field
- **THEN** it is no longer marked invalid and the error text is gone

### Requirement: A pending key-dialog action is reported as busy
While a key dialog's primary action is in progress the system SHALL report that action as busy, disable the dialog's fields and SHALL NOT accept a second submission until the action has finished.

#### Scenario: Unlock in progress
- **WHEN** an unlock is in progress and the user presses Enter again
- **THEN** no second unlock is started

#### Scenario: Busy reported to assistive technology
- **WHEN** key generation, unlock, re-sealing or recovery is in progress
- **THEN** the primary action is exposed as busy and the fields are disabled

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

### Requirement: Device settings are named by their labels
The system SHALL name the passkey toggle by Common:PasskeyUnlockLabel and the auto-lock selector by Common:AutoLockLabel, so assistive technology announces what is switched or chosen together with its state or current preset.

#### Scenario: Passkey toggle
- **WHEN** the passkey toggle has the focus
- **THEN** it is announced with Common:PasskeyUnlockLabel and whether it is on

#### Scenario: Auto-lock selector
- **WHEN** the auto-lock selector has the focus
- **THEN** it is announced with Common:AutoLockLabel and the selected preset

### Requirement: Keyboard focus on the keys management page is visible
The system SHALL draw a visible focus indicator on whichever keys management control has the keyboard focus.

#### Scenario: Focused key card action
- **WHEN** the Common:ExportKey action receives the focus from Tab
- **THEN** a focus indicator is drawn around it

### Requirement: The auto-lock list does not announce its highlight
The system SHALL NOT announce the preset highlighted in the open auto-lock list in this version; the highlight is drawn only, and the chosen preset is announced as the selector's value once the list closes.

#### Scenario: Moving through the open list
- **WHEN** the auto-lock list is open and the user moves its highlight with the arrow keys
- **THEN** the highlighted preset is shown but not announced, and Enter still selects it

### Requirement: Tab in key dialogs follows the visual order and stays inside the dialog
The system SHALL move the focus with Tab through a key dialog's fields, links, checkboxes and actions in the order they are displayed, and backwards with Shift+Tab, without any hand-assigned order, and SHALL keep the focus inside the dialog while it is open: Tab from its last control goes to its first, Shift+Tab from its first control to its last, and the page behind the dialog is not reached.

#### Scenario: Forward through the creation dialog
- **WHEN** the creation dialog has the focus in the passphrase field and the user presses Tab repeatedly
- **THEN** the focus visits the passphrase field's show-passphrase toggle, the confirmation field and its toggle, then the dialog's links and actions in their displayed order

#### Scenario: Backwards from the primary action
- **WHEN** the focus is on the primary action and the user presses Shift+Tab
- **THEN** the focus moves to the control displayed before it

#### Scenario: Tab wraps from the last control
- **WHEN** the focus is on the last control of a key dialog and the user presses Tab
- **THEN** the focus moves to the dialog's first control and stays inside the dialog

#### Scenario: Shift+Tab wraps from the first control
- **WHEN** the focus is on the first control of a key dialog and the user presses Shift+Tab
- **THEN** the focus moves to the dialog's last control and stays inside the dialog

#### Scenario: A confirmation over a key dialog holds the focus
- **WHEN** the unsaved-changes confirmation is open over the creation dialog and the user presses Tab repeatedly
- **THEN** the focus moves only among the confirmation's controls, reaching neither the creation dialog below it nor the page

### Requirement: Backup warns about private rooms
The system SHALL show on the backup and restore settings pages, while private rooms are available on the portal, an information bar titled Common:PrivateRoomsBackupWarningTitle with the notice Common:PrivateRoomsBackupWarning: a backup does not include the keys of private rooms, and a portal restored from it cannot open their files. The restore confirmation SHALL name that loss before the restore starts. The notice SHALL NOT be shown while private rooms are not available on the portal.

#### Scenario: Backup page opened
- **WHEN** an administrator opens the manual or automatic backup settings while private rooms are available
- **THEN** the page shows Common:PrivateRoomsBackupWarning

#### Scenario: Restore confirmed
- **WHEN** an administrator starts a restore while private rooms are available
- **THEN** the confirmation names the loss of the private rooms' content before the restore starts

#### Scenario: Private rooms not available
- **WHEN** an administrator opens the backup settings on a standalone portal where the E2E rooms app is off
- **THEN** no private-rooms notice is shown

### Requirement: Keys management tab follows the Private section
The system SHALL show the Keys management tab in the profile, titled Common:KeysManagement ("Encryption"), and serve its routes, while the Private section is available or while the user holds an encryption key, and never to a guest. A user who holds a key SHALL keep the tab while the E2E rooms app is off, so they can still unlock, export, change and reset their key.

#### Scenario: Section available
- **WHEN** a user opens their profile while the Private section is available
- **THEN** the Keys management tab is shown and `/profile/encryption` opens it

#### Scenario: App off, no key
- **WHEN** a user without an encryption key opens their profile on a portal where the E2E rooms app is off
- **THEN** no Keys management tab is shown and `/profile/encryption` does not resolve to the page

#### Scenario: App off, key held
- **WHEN** a user who holds an encryption key opens their profile on a portal where the E2E rooms app is off
- **THEN** the Keys management tab is shown and its actions work as with the app on

#### Scenario: Guest
- **WHEN** a guest opens their profile, with the Private section available, or with a key that an account made a guest by an earlier server still holds
- **THEN** no Keys management tab is shown and `/profile/encryption` does not resolve to the page

#### Scenario: User turned into a guest
- **WHEN** a user who held an encryption key is turned into a guest and opens their profile
- **THEN** the account holds no key, belongs to no private room, and no Keys management tab is shown

### Requirement: Key generation is withheld from guests
The system SHALL NOT let a guest start key generation, from the profile or from private room creation, in the client or in the SDK, since the server refuses every key write of a guest.

#### Scenario: Guest opens the profile
- **WHEN** a guest opens their profile while the Private section is available
- **THEN** no Keys management tab is shown, and key generation cannot be started

#### Scenario: Guest reaches the key offer of room creation
- **WHEN** private room creation would offer a guest to create a key
- **THEN** the offer is not made, no key generation starts, and the creation does not go on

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

### Requirement: Key-change dialog speaks the interface language
The system SHALL show the dates and the duration of the key-change dialog in the interface language: the duration as a number with a unit word of that language, never with fixed Latin suffixes.

#### Scenario: Duration in the interface language
- **WHEN** the key-change dialog reports how long the known key was active
- **THEN** Common:KeyChangedActiveFor carries a duration formatted in the interface language, such as "5 days" in English

### Requirement: Key texts do not tie the key to a device
The system SHALL describe the encryption key as the key of the user's account in the texts that prompt for the passphrase or the recovery phrase, report a missing key, or explain a changed key, and SHALL NOT say that the key is stored or configured per device.

#### Scenario: Passphrase prompt
- **WHEN** the unlock dialog shows Common:PassphraseHint
- **THEN** the text asks for the passphrase of the key without naming a device

#### Scenario: Reasons of a key change
- **WHEN** the key-change dialog lists the legitimate reasons of a change
- **THEN** it names a replaced key (Common:KeyChangedReasonReplaced) and a reset, which are the two actions that change a key; it names neither a recovery with the recovery phrase, which keeps the key, nor a reason that keys are stored per device

### Requirement: A new passphrase needs no particular characters
The system SHALL accept a new passphrase, at key creation, after a recovery with the recovery phrase and at a passphrase change, when it has at least 12 characters and matches no common pattern, in whatever script it is written, and SHALL NOT require a capital letter, a digit, a punctuation character or a Latin letter in it. The rules tooltip of the passphrase field SHALL name the length alone.

#### Scenario: Lowercase words
- **WHEN** the user enters a 22-character passphrase of lowercase words and spaces that matches no common pattern, and repeats it
- **THEN** the confirm button is enabled

#### Scenario: Passphrase change with lowercase words
- **WHEN** the user enters the current passphrase and such a passphrase twice as the new one in the passphrase-change dialog
- **THEN** the save button is enabled

#### Scenario: Common pattern still refused
- **WHEN** the user enters a passphrase of 12 or more characters built from a common pattern
- **THEN** the confirm button stays disabled

#### Scenario: Rules tooltip
- **WHEN** the rules tooltip of the passphrase field is shown
- **THEN** it names the minimum length of 12 and no rule on capital letters, digits or punctuation

#### Scenario: Passphrase in another script
- **WHEN** the user enters in the key setup dialog a passphrase of 12, 16 or 20 Cyrillic letters, or of 12, 16 or 20 CJK characters, that matches no common pattern, and repeats it
- **THEN** Common:ContinueButton is enabled and no error is shown

#### Scenario: New passphrase after a recovery in another script
- **WHEN** the user enters such a passphrase twice as the new passphrase after a recovery with the recovery phrase
- **THEN** the confirm button is enabled and no error is shown

#### Scenario: Passphrase change in another script
- **WHEN** the user enters the current passphrase and such a passphrase twice as the new one in the passphrase-change dialog
- **THEN** the save button is enabled and no error is shown

#### Scenario: Too short in another script
- **WHEN** the user enters a passphrase of 11 Cyrillic letters or of 11 CJK characters, and repeats it
- **THEN** the confirm button stays disabled

### Requirement: A passphrase change keeps the key pair
The system SHALL NOT generate a new key pair when the passphrase is changed or the key is recovered with the recovery phrase: only the envelope is sealed again. A copy of the key exported earlier, with the passphrase it was exported under, SHALL keep opening the user's files, so a leaked passphrase or export is not cured by a passphrase change. No action replaces the key pair of a user who keeps access to their files.

#### Scenario: Old export after a passphrase change
- **WHEN** the user exports the key, changes the passphrase, later deletes the key and imports the old export with the old passphrase
- **THEN** the imported key opens the user's encrypted files

#### Scenario: Public key unchanged
- **WHEN** the user changes the passphrase
- **THEN** the public key registered on the server and the Key ID shown in Keys management are the same as before

### Requirement: Forget device and Lock now are offered one at a time
The system SHALL offer Common:ForgetDeviceButton only while the identity is locked on a remembered device, and SHALL NOT offer it while the identity is unlocked: there Common:LockNow is the one action, and it locks the identity and forgets the device. The line Common:DeviceUnlockRememberedUntil SHALL be shown in both states.

#### Scenario: Remembered device, identity unlocked
- **WHEN** the user opens Keys management on a remembered device while the identity is unlocked
- **THEN** Common:DeviceUnlockRememberedUntil and Common:LockNow are shown, and Common:ForgetDeviceButton is not

#### Scenario: Remembered device, identity locked
- **WHEN** the identity of a remembered device is locked by the idle timeout and the user opens Keys management
- **THEN** Common:DeviceUnlockRememberedUntil and Common:ForgetDeviceButton are shown, and Common:LockNow is not

#### Scenario: Lock now on a remembered device
- **WHEN** the user clicks Common:LockNow on a remembered device
- **THEN** the identity is locked, the remembered record is removed, and the next encrypted operation MUST NOT run without the passphrase or a passkey

### Requirement: A newly picked auto-lock preset applies at once
The system SHALL apply an auto-lock preset to the unlocked identity as soon as the user picks it, in the page where it is picked and in every other open page of the same user in this browser: the idle time SHALL be counted from that moment with the new length, without a lock and a new unlock in between.

#### Scenario: Shorter preset picked while unlocked
- **WHEN** the identity was unlocked with the 30-minute preset and the user picks 5 minutes
- **THEN** the identity locks after 5 minutes of inactivity counted from the pick, and MUST NOT stay unlocked for the rest of the earlier 30 minutes

#### Scenario: Longer preset picked while unlocked
- **WHEN** the identity was unlocked with the 5-minute preset and the user picks 30 minutes
- **THEN** the identity stays unlocked through 5 minutes of inactivity

#### Scenario: Preset picked in another tab
- **WHEN** two tabs hold the key unlocked with the 30-minute preset and the user picks 5 minutes in one of them
- **THEN** the other tab shows 5 minutes, locks after 5 minutes of inactivity counted from the pick

### Requirement: The unlock dialog on entry is raised once per private room
The system SHALL raise the unlock dialog by itself once per private room that a user with a locked key enters, and SHALL NOT raise it again when the user moves between the folders of that room: after the first answer the locked-key block is the way to unlock. Entering another private room SHALL raise the dialog again.

#### Scenario: Subfolder after a cancelled prompt
- **WHEN** a user with a locked key cancels the unlock dialog on entering a private room and then opens a folder of that room
- **THEN** no unlock dialog is raised, and the locked-key block is shown in the folder

#### Scenario: Back to the root of the room
- **WHEN** that user returns from the folder to the root of the same room
- **THEN** no unlock dialog is raised and the block is shown

#### Scenario: Another private room
- **WHEN** that user leaves the room and opens another private room
- **THEN** the unlock dialog is raised once for that room

### Requirement: A generated passphrase fills both fields
The system SHALL put the passphrase generated by Common:GenerateLogoButton of the passphrase-creation dialog into the passphrase field and into its confirmation. A later edit of either field SHALL be checked against the other as typed input is, and a generated passphrase SHALL pass the same strength rules as a typed one before the confirm action is enabled. A generated passphrase SHALL have 12 characters with at least one Latin capital letter, one digit and one punctuation character.

#### Scenario: Generate
- **WHEN** the user presses Common:GenerateLogoButton in the passphrase-creation dialog
- **THEN** both fields hold the generated passphrase, the passphrase is readable in its field, and the confirm action is enabled without typing

#### Scenario: Generate over typed input
- **WHEN** the user has typed a passphrase and a different confirmation and presses Common:GenerateLogoButton
- **THEN** both fields hold the generated passphrase and Common:PassphraseMismatch is gone

#### Scenario: Edit after generating
- **WHEN** the user changes the passphrase field after generating
- **THEN** the confirmation is marked invalid with Common:PassphraseMismatch and the confirm action is disabled until the two match again

#### Scenario: Generated characters
- **WHEN** the user presses Common:GenerateLogoButton
- **THEN** the generated passphrase has 12 characters and holds a Latin capital letter, a digit and a punctuation character

### Requirement: A new passphrase equal to the current one is named
The system SHALL mark the new-passphrase field of the passphrase-change dialog invalid with Common:PassphraseMustBeDifferent while it holds the same text as the current-passphrase field, without waiting for a submit, and SHALL NOT submit the change in that state.

#### Scenario: Same passphrase typed
- **WHEN** the user types the current passphrase and then the same text as the new passphrase
- **THEN** the new-passphrase field is marked invalid, Common:PassphraseMustBeDifferent is attached to it and announced, and the save action is disabled

#### Scenario: Enter with the same passphrase
- **WHEN** the three fields hold the same acceptable passphrase and the user presses Enter
- **THEN** nothing is submitted and the envelope on the server is not replaced

#### Scenario: Passphrase corrected
- **WHEN** the user changes the new passphrase so that it differs from the current one
- **THEN** the field is no longer marked invalid and Common:PassphraseMustBeDifferent is gone

### Requirement: The strength grade does not contradict the passphrase rules
The system SHALL grade a new passphrase that fails the length or the common-pattern rule Common:PassphraseStrengthWeak and SHALL NOT show Common:PassphraseStrengthFair, Common:PassphraseStrengthGood or Common:PassphraseStrengthStrong for it. It SHALL NOT show Common:PassphraseStrengthWeak for a new passphrase that meets both rules. Both hold at key creation, after a recovery with the recovery phrase and at a passphrase change.

#### Scenario: Long passphrase without a required character
- **WHEN** the user enters a 22-character passphrase of lowercase words and spaces that matches no common pattern
- **THEN** the strength line shows the grade the meter gives it, since no character class is required any more

#### Scenario: Passphrase too short
- **WHEN** the user enters an 11-character passphrase of mixed letters, digits and punctuation
- **THEN** the strength line shows Common:PassphraseStrengthWeak

#### Scenario: All rules met
- **WHEN** the user enters a passphrase that meets every rule
- **THEN** the strength line shows the grade the meter gives it

#### Scenario: Passphrase change
- **WHEN** the new passphrase of the passphrase-change dialog fails a rule
- **THEN** its strength line shows Common:PassphraseStrengthWeak

#### Scenario: Accepted passphrase is not weak
- **WHEN** the user enters a passphrase of 12 characters that meets both rules but has few kinds of characters, such as 12 punctuation characters
- **THEN** the strength line shows Common:PassphraseStrengthFair or better, and the confirm button is enabled once the passphrase is repeated

#### Scenario: Accepted passphrase is not weak at a passphrase change
- **WHEN** such a passphrase is the new passphrase of the passphrase-change dialog
- **THEN** its strength line shows Common:PassphraseStrengthFair or better

### Requirement: The strength grade counts letters of every script
The system SHALL grade a new passphrase by the Unicode category of its characters: a letter of any script counts as a letter, an upper- or lowercase letter of a cased script as that case, a decimal digit of any script as a digit, and punctuation or a symbol of any script as punctuation. A passphrase SHALL get the grade a Latin passphrase of the same length and the same kinds of characters gets.

#### Scenario: Cyrillic lowercase
- **WHEN** the user enters a passphrase of 12, 16 or 20 lowercase Cyrillic letters that matches no common pattern
- **THEN** the strength line shows Common:PassphraseStrengthFair, Common:PassphraseStrengthFair or Common:PassphraseStrengthGood, the grades of 12, 16 or 20 lowercase Latin letters

#### Scenario: Caseless script
- **WHEN** the user enters a passphrase of 12, 16 or 20 CJK characters
- **THEN** the strength line shows Common:PassphraseStrengthFair, Common:PassphraseStrengthFair or Common:PassphraseStrengthGood, the grades of 12, 16 or 20 lowercase Latin letters

#### Scenario: Cyrillic mixed case
- **WHEN** the user enters a 20-character passphrase of upper- and lowercase Cyrillic letters and a digit that matches no common pattern
- **THEN** the strength line shows Common:PassphraseStrengthStrong, the grade of the same passphrase in Latin letters

#### Scenario: Punctuation of another script
- **WHEN** the user enters 15 lowercase Latin letters followed by a guillemet that match no common pattern
- **THEN** the strength line shows Common:PassphraseStrengthGood, the grade of the same letters followed by an exclamation mark

### Requirement: The passphrase rules tooltip leaves the dialog readable
The system SHALL show the rules a new passphrase must meet in the tooltip of the passphrase field, as the other password forms of the product do. On a wide screen the tooltip SHALL open beside the passphrase field and cover none of the texts, fields and actions of the dialog; on a narrow screen it SHALL open below the passphrase field and SHALL NOT cover the title, the hint, Common:GenerateLogoButton or the actions of the dialog.

#### Scenario: Rules shown while typing
- **WHEN** the user types in the passphrase field of the creation dialog on a wide screen
- **THEN** the rules tooltip covers neither the title, the hint, Common:GenerateLogoButton, the passphrase field with its reveal button, the confirmation field nor the actions

#### Scenario: Narrow screen
- **WHEN** the same happens in the aside presentation on a narrow screen
- **THEN** the tooltip opens below the passphrase field and covers neither the title, the hint, Common:GenerateLogoButton nor the actions; it may cover the confirmation field while the passphrase is typed

#### Scenario: Passphrase change
- **WHEN** the user types a new passphrase in the passphrase-change dialog
- **THEN** its rules tooltip opens in the same way

### Requirement: The recovery phrase input counts its words
The system SHALL show under the recovery phrase input how many words it holds out of 24 (Common:RecoveryPhraseWordCount) as the user types, and SHALL report a phrase submitted with another number of words with Common:RecoveryPhraseRequired.

#### Scenario: Count while typing
- **WHEN** the user has entered 23 words
- **THEN** the input shows 23 of 24

#### Scenario: Too few words submitted
- **WHEN** the user submits 23 words
- **THEN** Common:RecoveryPhraseRequired is shown and the phrase is not tried

#### Scenario: Extra spaces and line breaks
- **WHEN** the words are separated by several spaces or by line breaks
- **THEN** they are counted as the same words separated by single spaces

### Requirement: A word that is no recovery word is named
The system SHALL name, when a submitted recovery phrase of 24 words holds a word that no recovery phrase can hold, the first such word and its position (Common:RecoveryPhraseUnknownWord), and SHALL NOT try the phrase.

#### Scenario: Misspelled word
- **WHEN** the tenth of 24 submitted words is misspelled
- **THEN** Common:RecoveryPhraseUnknownWord names that word and the position 10

#### Scenario: All words valid, phrase wrong
- **WHEN** every word can belong to a recovery phrase and the phrase does not open the key
- **THEN** Common:InvalidRecoveryPhrase is shown

### Requirement: Recovery messages use plain words
The system SHALL word Common:InvalidRecoveryPhrase and the other messages of the recovery phrase input without the name of a word-list standard or another term of cryptography.

#### Scenario: Wrong phrase
- **WHEN** Common:InvalidRecoveryPhrase is shown
- **THEN** the text asks to check the words and their order and names no standard

### Requirement: The recovery phrase input takes no input assistance
The system SHALL ask the browser for no spelling check, no automatic correction, no automatic capital letters and no saved suggestions in the field the recovery phrase is entered into.

#### Scenario: Recovery input
- **WHEN** the recovery phrase input is shown
- **THEN** the field declares spelling check, automatic correction, automatic capital letters and saved suggestions off

### Requirement: Technical key details are folded
The system SHALL show the key id and the algorithm of a key in Keys management under a control named Common:Details that is closed when the page opens, and SHALL keep the creation date and the fingerprint in view. While it is open the control SHALL read Common:HideDetails. The control SHALL be operable from the keyboard and SHALL expose whether it is open.

#### Scenario: Page opens
- **WHEN** a user with a key opens Keys management
- **THEN** the creation date and the fingerprint are shown, and the key id and the algorithm are not

#### Scenario: Details opened
- **WHEN** the user activates Common:Details with a pointer, Enter or Space
- **THEN** the key id and the algorithm are shown, the control reads Common:HideDetails and is exposed as expanded

### Requirement: The fingerprint says what it is for
The system SHALL show next to the key fingerprint in Keys management a sentence (Common:KeyFingerprintHint) saying that a colleague may ask for it to confirm a change of the user's key.

#### Scenario: Hint shown
- **WHEN** a user with a key opens Keys management
- **THEN** Common:KeyFingerprintHint is shown with the fingerprint and is read as its description

### Requirement: Key details are readable
The system SHALL show the labels of the key details in Keys management with a contrast of at least 4.5:1 against their background, and the icons of the key actions with at least 3:1, in the light and in the dark theme.

#### Scenario: Labels in the light theme
- **WHEN** a user with a key opens Keys management in the light theme
- **THEN** the labels of the key details have a contrast of at least 4.5:1

#### Scenario: Labels in the dark theme
- **WHEN** the same page is open in the dark theme
- **THEN** the labels have a contrast of at least 4.5:1

#### Scenario: Action icons
- **WHEN** the key actions are shown in either theme
- **THEN** each icon has a contrast of at least 3:1 against the card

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

### Requirement: Key setup opens with an explanation
The system SHALL name on the first step of key setup the encryption key, the passphrase and the recovery phrase, each with one sentence on what it is for, and SHALL say that neither phrase is stored on the server. The step SHALL NOT say that the key belongs to a browser or a device.

#### Scenario: Three terms explained
- **WHEN** the explanation step is open
- **THEN** it shows Common:KeySetupKeyTitle, Common:KeySetupPassphraseTitle and Common:KeySetupRecoveryTitle, each with its description, and Common:KeySetupNotStored

#### Scenario: Key of the account
- **WHEN** the explanation step describes the encryption key
- **THEN** the text names no browser and no device

### Requirement: Key setup steps can be walked back
The system SHALL offer a way back from the passphrase step to the explanation and from the recovery phrase step to the passphrase. Going back SHALL keep the typed passphrase. While the dialog stays open the recovery phrase SHALL stay the same, and its acknowledgement SHALL be cleared every time the recovery phrase step is opened.

#### Scenario: Back from the recovery phrase
- **WHEN** the user goes back from the recovery phrase step
- **THEN** the passphrase step shows the passphrase and its confirmation as they were typed

#### Scenario: Acknowledgement cleared
- **WHEN** the user ticks the acknowledgement, goes back to the passphrase step and comes forward again
- **THEN** the same 24 words are shown, the acknowledgement is not ticked and the confirm action is unavailable

#### Scenario: Passphrase changed after going back
- **WHEN** the user goes back, changes the passphrase, comes forward and confirms
- **THEN** the key is registered under the changed passphrase

### Requirement: Discarding key setup names what is lost
The system SHALL say, when it asks to confirm closing key setup on the recovery phrase step, that the shown recovery phrase will not be valid (Common:KeySetupDiscardRecovery). On the explanation step the dialog SHALL close without a question.

#### Scenario: Closed on the recovery phrase step
- **WHEN** the user closes key setup while the recovery phrase is shown
- **THEN** the confirmation carries Common:KeySetupDiscardRecovery

#### Scenario: Closed on the explanation
- **WHEN** the user closes key setup on the explanation step
- **THEN** the dialog closes at once and no confirmation is asked

### Requirement: Key state is shown in the header of a private room
The system SHALL show in the header of a private room, and of a folder inside one, an indicator of the state of the user's key with a text, Common:KeyUnlocked or Common:KeyLocked. The state SHALL NOT be told by colour alone. When the header is too narrow for the text, the indicator SHALL show its icon only, keep the text as its accessible name and tooltip, and SHALL NOT be cut by the edge of the header. The indicator SHALL NOT be shown to a user without a key or while the key list is not known.

#### Scenario: Unlocked key
- **WHEN** a user with an unlocked key opens a private room
- **THEN** the header shows the indicator with Common:KeyUnlocked

#### Scenario: Key locks while the room is open
- **WHEN** the key is locked by the idle timeout or by Common:LockNow while the room is open
- **THEN** the indicator shows Common:KeyLocked without a page reload

#### Scenario: Narrow header
- **WHEN** a private room is open in a header too narrow for the text of the indicator, as with the Info panel open on a small screen
- **THEN** the indicator shows its icon only, whole, with Common:KeyLocked or Common:KeyUnlocked as its accessible name and tooltip, and the navigation button truncates its label

#### Scenario: User without a key
- **WHEN** a user whose key list holds no key, or is not known, opens a private room
- **THEN** no indicator is shown

#### Scenario: Room that is not private
- **WHEN** the user opens a room that is not private
- **THEN** no indicator is shown

### Requirement: Key state indicator leads to the key actions
The system SHALL open from the indicator of an unlocked key a popover with the state, the auto-lock setting, Common:LockNow and a link to Keys management named Common:OpenKeysManagement. The auto-lock setting SHALL offer the same presets as Keys management and a pick SHALL apply at once in both places. Activating the indicator of a locked key SHALL raise the unlock dialog. The indicator SHALL be operable from the keyboard.

#### Scenario: Popover of an unlocked key
- **WHEN** the user activates the indicator while the key is unlocked
- **THEN** a popover shows Common:KeyUnlocked, the auto-lock setting with Common:AutoLock5m, Common:AutoLock15m and Common:AutoLock30m, Common:LockNow and the link Common:OpenKeysManagement to Keys management

#### Scenario: Preset picked in the popover
- **WHEN** the user picks 5 minutes in the popover
- **THEN** the preset applies at once and Keys management shows 5 minutes

#### Scenario: Lock from the popover
- **WHEN** the user presses Common:LockNow in the popover
- **THEN** the key is locked as Lock now of Keys management does, and the indicator shows Common:KeyLocked

#### Scenario: Locked key
- **WHEN** the user activates the indicator while the key is locked
- **THEN** the unlock dialog is raised and no popover opens

#### Scenario: Keyboard
- **WHEN** the indicator has the keyboard focus and the user presses Enter or Space
- **THEN** it acts as on a click, and Escape closes the popover and returns the focus to the indicator

### Requirement: Lock now in the popover names the remembered device
The system SHALL say in the popover of the key state indicator, while this device is remembered, that Common:LockNow makes the device ask for the passphrase again (Common:LockNowForgetsDevice). The note SHALL NOT be shown on a device that is not remembered.

#### Scenario: Remembered device
- **WHEN** the popover opens on a remembered device
- **THEN** Common:LockNowForgetsDevice is shown next to Common:LockNow

#### Scenario: Device not remembered
- **WHEN** the popover opens on a device that is not remembered
- **THEN** the note is not shown

### Requirement: Unlock prompt speaks about files
The system SHALL say in the hint of the unlock dialog (Common:PassphraseHint) that the passphrase opens the encrypted files of private rooms. The hint SHALL NOT use the words "private key" and SHALL NOT name a device.

#### Scenario: Hint of the unlock dialog
- **WHEN** the unlock dialog opens
- **THEN** Common:PassphraseHint names the encrypted files of private rooms and neither a private key nor a device

### Requirement: Key fingerprint is shown in groups
The system SHALL show the key fingerprint in Keys management as groups of eight characters separated by spaces, the same grouping the key-change dialog uses, and SHALL let the line wrap only between groups. Where the fingerprint does not fit in one line it SHALL break into lines of four groups, and into lines of two where four do not fit.

#### Scenario: Grouped fingerprint
- **WHEN** a user with a key opens Keys management
- **THEN** the fingerprint of 64 characters is shown as eight groups of eight

#### Scenario: Narrow screen
- **WHEN** the fingerprint does not fit in one line
- **THEN** it wraps between two groups and no group is split

#### Scenario: Even lines
- **WHEN** the fingerprint takes more than one line
- **THEN** every line holds the same number of groups, four or two

#### Scenario: Same grouping as the key-change dialog
- **WHEN** a user compares the fingerprint of Keys management with the one a colleague sees in the key-change dialog
- **THEN** both are written in the same groups

### Requirement: File names stay as stored while the key is locked
The system SHALL keep the file list of a private room under the locked-key block as it is without the key: each file under its name as stored. While the key is locked the page SHALL NOT hold a decrypted file name of that room, whether readable, blurred or hidden by a style.

#### Scenario: List under the block
- **WHEN** the locked-key block is shown
- **THEN** the file list shows the names as stored and no decrypted name

#### Scenario: Key locks while the names are decrypted
- **WHEN** the key locks while the room shows decrypted names
- **THEN** the names are replaced by the names as stored, and no decrypted name is left on the page under a blur or another style

### Requirement: Key state indicator is coloured by the state
The system SHALL draw the key state indicator as a rounded pill filled with a colour that follows the state of the key: the green of the portal while the key is unlocked, the warning colour of the theme while it is locked. The text and the icon of the indicator SHALL have the text colour of the portal's badges, in the light and in the dark theme. The icon SHALL follow the state: an open padlock while the key is unlocked, a closed one while it is locked.

#### Scenario: Unlocked and locked differ
- **WHEN** the key is locked while a private room is open
- **THEN** the indicator changes its colour together with its text

#### Scenario: Readable in both themes
- **WHEN** the indicator is shown in either state, in the light or in the dark theme
- **THEN** its text and its icon have the text colour of the portal's badges

#### Scenario: Same icon
- **WHEN** the state of the key changes
- **THEN** the indicator keeps its padlock, which opens or closes together with the text

### Requirement: Recovery phrase words are shown as numbered tiles
The system SHALL show each word of the recovery phrase in a tile of its own with its number, the tiles read row by row in the order of the phrase: four in a row on a wide screen and two on a phone. No word SHALL be cut or wrapped. A selection copied by hand SHALL hold the words alone, in order, without the numbers.

#### Scenario: Wide screen
- **WHEN** the recovery phrase is shown on a wide screen
- **THEN** the 24 words stand in six rows of four tiles, the first row holding the words 1 to 4

#### Scenario: Phone
- **WHEN** the recovery phrase is shown on a phone
- **THEN** the words stand two in a row, the first row holding the words 1 and 2

#### Scenario: Longest word
- **WHEN** the phrase holds a word of eight letters
- **THEN** the word is shown whole on one line of its tile

#### Scenario: Copied by hand
- **WHEN** the user selects the tiles and copies the selection
- **THEN** the clipboard holds the 24 words in order, separated by spaces, with no number

### Requirement: Recovery phrase save actions carry icons
The system SHALL show the download action of the recovery phrase as a button with an icon before its label (Common:Download), and the print and copy actions (Common:RecoveryKitPrint, Common:CopyToClipboard) as links without an icon. Its label SHALL NOT name a file format. The actions SHALL stand in one row and wrap where their labels do not fit. The icon SHALL have the colour of its label in both themes and while the action is disabled, and SHALL NOT name the action for assistive technology.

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

### Requirement: Key setup terms carry icons
The system SHALL show an icon before each of the three terms of the explanation step of key setup. The icons SHALL be decoration: hidden from assistive technology, with the titles and descriptions unchanged.

#### Scenario: Three icons
- **WHEN** the explanation step is open
- **THEN** Common:KeySetupKeyTitle, Common:KeySetupPassphraseTitle and Common:KeySetupRecoveryTitle each stand next to an icon

#### Scenario: Read aloud
- **WHEN** assistive technology reads the explanation step
- **THEN** it reads the three titles and their descriptions and nothing for the icons

### Requirement: The question that closes key setup names key setup
The system SHALL title the confirmation asked when key setup is closed with Common:KeySetupDiscardTitle and SHALL label its confirming action Common:KeySetupDiscardConfirm. The other key dialogs SHALL keep Common:UnsavedChanges and SHALL label the confirming action Common:CloseButton.

#### Scenario: Closed on the recovery phrase step
- **WHEN** the user closes key setup while the recovery phrase is shown
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle, carries Common:KeySetupDiscardRecovery and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Closed on the passphrase step with typed input
- **WHEN** the user closes key setup on the passphrase step after typing
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Passphrase change dialog
- **WHEN** the user closes the passphrase change dialog after typing
- **THEN** the confirmation is titled Common:UnsavedChanges and is confirmed with Common:CloseButton

### Requirement: Keys management opens with an introduction
The system SHALL show at the top of Keys management the sentence Common:KeysManagementIntro, which says what the encryption key, the passphrase and the recovery phrase are for. The sentence SHALL be shown whether the user holds a key or not.

#### Scenario: User with a key
- **WHEN** a user who holds a key opens Keys management
- **THEN** Common:KeysManagementIntro stands above the key

#### Scenario: User without a key
- **WHEN** a user who holds no key opens Keys management
- **THEN** Common:KeysManagementIntro stands above the empty state

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:KeysManagementIntroWithRecoveryKey is shown in the place of Common:KeysManagementIntro

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:KeysManagementIntro is shown, word for word as before this change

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

### Requirement: Recovery phrase has a block of its own in Keys management
The system SHALL show the link Common:UseRecoveryPhrase under the heading Common:RecoveryPhraseTitle and the sentence Common:RecoveryPhraseSectionText, which says that the phrase sets a new passphrase and restores access to the existing key. The block SHALL be shown while the user has a key.

#### Scenario: User with a key
- **WHEN** a user who holds a key opens Keys management
- **THEN** the heading, the sentence and the link of the recovery phrase stand together under the key

### Requirement: Removing the key removes what this device keeps of it
The system SHALL remove from this device the remembered record and the passkey record of a key when the user deletes that key or resets all keys, in the same action that locks the identity. A record whose key is not in the user's key list SHALL be removed once that list is known, and SHALL NOT be removed on that ground while the list is not known. A remembered record past its maximum age SHALL be removed when a page loads.

#### Scenario: Key deleted on a remembered device
- **WHEN** the user deletes their key on a device that is remembered and has a passkey enrolled
- **THEN** the remembered record and the passkey record of that key are removed from this device, and when the same key is imported again later, no encrypted operation MUST run before its passphrase is entered

#### Scenario: Reset on a remembered device
- **WHEN** the user resets all keys on a device that is remembered and has a passkey enrolled, whether every deletion succeeds or some fail
- **THEN** the remembered record and the passkey record are removed from this device

#### Scenario: Key removed on another device
- **WHEN** a page loads on a device that holds a remembered record or a passkey record of a key, and the user's key list, once read, does not hold that key
- **THEN** both records of that key are removed without a prompt

#### Scenario: Key list not known
- **WHEN** the read of the user's key list fails on page load
- **THEN** no record is removed on account of the list

#### Scenario: Expired record without an unlock
- **WHEN** a page loads more than 30 days after the remembered record was written and no encrypted operation runs
- **THEN** the record is removed, and Keys management shows no Common:DeviceUnlockRememberedUntil line

### Requirement: A lock reaches every tab of the user
The system SHALL lock the identity in every open page of the same user in this browser, files, editor and SDK pages alike, within a second and without a reload, when Common:LockNow, Common:ForgetDeviceButton, a key deletion, a reset, a passphrase change or a logout happens in one of them. A lock by idle time or by the in-memory expiry SHALL stay with its page. An unlock SHALL NOT be shared.

#### Scenario: Lock now in another tab
- **WHEN** two tabs show a private room with the key unlocked and the user presses Common:LockNow in one of them
- **THEN** the other tab shows Common:KeyLocked and the locked-key block without a reload, and its next encrypted operation MUST NOT run without the passphrase or a passkey

#### Scenario: Key deleted in another tab
- **WHEN** the user deletes the key in Keys management in one tab while another tab holds it unlocked
- **THEN** the other tab locks and MUST NOT decrypt with that key afterwards

#### Scenario: Reset in another tab
- **WHEN** the user resets all keys in one tab while another tab holds the key unlocked
- **THEN** the other tab locks

#### Scenario: Passphrase changed in another tab
- **WHEN** the user changes the passphrase in one tab while another tab holds the key unlocked
- **THEN** the other tab locks

#### Scenario: Forget device in another tab
- **WHEN** one tab is locked on a remembered device, another tab holds the key unlocked, and the user presses Common:ForgetDeviceButton in the first
- **THEN** the other tab locks, and its next encrypted operation asks for the passphrase or a passkey

#### Scenario: Logout in another tab
- **WHEN** the user logs out in one tab while another tab holds the key unlocked
- **THEN** the other tab locks

#### Scenario: Editor tab
- **WHEN** an encrypted document is open in the editor in one tab and the user presses Common:LockNow in another
- **THEN** the identity of the editor tab is locked as an idle lock in that tab would lock it

#### Scenario: Idle lock stays in its tab
- **WHEN** one tab locks after the idle time while the user works in another tab of the same user
- **THEN** the tab the user works in stays unlocked

#### Scenario: Hidden tab keeps its key
- **WHEN** the preset is 5 minutes and the user switches from one tab with the key unlocked to another
- **THEN** neither tab locks: the hidden tab keeps the key until its idle time passes

#### Scenario: Unlock not shared
- **WHEN** the user unlocks the key in one tab while another tab is locked
- **THEN** the other tab stays locked until it is unlocked on its own

### Requirement: Other tabs read the key list again after a key change
The system SHALL read the user's key list again in every other open page of the user when a key is deleted, all keys are reset or the passphrase is changed in one page. Until that read has answered, the page SHALL treat its key list as not known, so its unlock dialog accepts only the passphrase of the envelope the server holds and Keys management shows the current key without a reload.

#### Scenario: New passphrase in the other tab
- **WHEN** the passphrase is changed in one tab and the user then unlocks in another tab
- **THEN** the new passphrase unlocks, and the old passphrase is refused with Common:InvalidPassphrase

#### Scenario: Key deleted while Keys management is open elsewhere
- **WHEN** the key is deleted in one tab while Keys management is open in another
- **THEN** the other tab shows the state without a key, with Common:GenerateNewKey, without a reload

#### Scenario: Read fails in the other tab
- **WHEN** the passphrase is changed in one tab and the read of the key list fails in another
- **THEN** the other tab treats its key list as not known, as after a failed load, and the old passphrase MUST NOT unlock there

### Requirement: The shown key state follows the key in memory
The system SHALL show the key as locked, in the header of a private room (Common:KeyLocked), in Keys management (Common:KeyLocked with Common:UnlockKey) and by the locked-key block, whenever the key is not in memory, whatever removed it: its own expiry after 30 minutes without use, a key change on the page, or a lock in another page. No page SHALL show Common:KeyUnlocked while the key is not in memory.

#### Scenario: In-memory key expires
- **WHEN** the key is unlocked and the user works for more than 30 minutes in sections that run no encrypted operation, then opens a private room
- **THEN** the header shows Common:KeyLocked, the room is handled as with a locked key, and no page showed Common:KeyUnlocked after the expiry

#### Scenario: Passphrase change with a failed list refresh
- **WHEN** the user changes the passphrase and the following read of the key list fails
- **THEN** Keys management shows Common:KeyLocked and Common:UnlockKey, and Common:LockNow is not offered

#### Scenario: Partial reset
- **WHEN** a reset leaves a key on the server because some deletions failed
- **THEN** Keys management shows that key as Common:KeyLocked and no page shows Common:KeyUnlocked

### Requirement: Concurrent requests for the key share one unlock dialog
The system SHALL show one unlock dialog when several operations ask for the locked key before the user answers, and SHALL give every waiting operation the outcome of that dialog: all continue after the unlock, all are aborted when the dialog is dismissed or the user's key becomes unavailable. No operation SHALL be left waiting after the dialog closes.

#### Scenario: Two operations wait
- **WHEN** two operations ask for the locked key before the user answers the unlock dialog, and the user unlocks
- **THEN** one dialog was shown, and both operations continue

#### Scenario: Dismissed with two operations waiting
- **WHEN** two operations wait for the unlock dialog and the user dismisses it
- **THEN** both operations are aborted and nothing is decrypted

#### Scenario: Key removed while operations wait
- **WHEN** operations wait for the unlock dialog and the user's key list changes to hold no key
- **THEN** the dialog closes and every waiting operation is aborted

### Requirement: Key setup is not closed while the key is registered
The system SHALL NOT close key setup by the cross, Escape or its cancel action while the new key is being registered, and SHALL report the outcome once: the success of a registered key or the failure of one that was not registered, never a cancellation together with either.

#### Scenario: Escape during registration
- **WHEN** the user confirms the recovery phrase step and presses Escape while the key is being registered
- **THEN** the dialog stays open as busy, and when the registration ends only Common:EncryptionKeyGenerated or the error of the registration follows

#### Scenario: Private room creation during registration
- **WHEN** key setup was opened by private room creation and the user presses Escape while the key is being registered
- **THEN** the creation is not cancelled and goes on after the key is registered, as after a registration without Escape

### Requirement: An unknown key list is not shown as no key
The system SHALL NOT show Common:NoKey or Common:NoEncryptionKey in Keys management while the user's key list is not known. While the list loads, the page SHALL show a loading state; when the load fails, it SHALL show Common:EncryptionKeysLoadFailed with Common:TryAgain and nothing that says the user has no key.

#### Scenario: List loading
- **WHEN** Keys management opens before the key list has loaded
- **THEN** a loading state is shown, and neither Common:NoKey nor Common:NoEncryptionKey

#### Scenario: List failed
- **WHEN** the read of the key list fails
- **THEN** Common:EncryptionKeysLoadFailed and Common:TryAgain are shown, and neither Common:NoKey nor Common:NoEncryptionKey

#### Scenario: List empty
- **WHEN** the key list loads and holds no key
- **THEN** Common:NoKey, Common:NoEncryptionKey and Common:GenerateNewKey are shown

### Requirement: Key setup names its introduction and its steps
The system SHALL title the introduction of key setup Common:KeySetupTitle, open it with the sentence Common:KeySetupIntro and label its action Common:KeySetupStart. It SHALL title the passphrase step Common:CreatePassphrase with the action Common:ContinueButton, and the recovery phrase step Common:KeySetupRecoveryStepTitle with the confirming action Common:GenerateNewKey.

#### Scenario: Introduction
- **WHEN** key setup opens
- **THEN** the dialog is titled Common:KeySetupTitle, shows Common:KeySetupIntro above the three terms and offers Common:KeySetupStart

#### Scenario: Last step
- **WHEN** the recovery phrase step is open
- **THEN** the dialog is titled Common:KeySetupRecoveryStepTitle and its confirming action reads Common:GenerateNewKey

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:KeySetupIntroWithRecoveryKey is shown in the place of Common:KeySetupIntro

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:KeySetupIntro is shown, word for word as before this change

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

### Requirement: Key status badges follow the status colours
The system SHALL show the Common:NoKey badge and the badge of the key state Common:KeyLocked of the keys management page with the text colour of the portal's badges on the warning colour of the theme, and the badge Common:KeyUnlocked with the same text colour on the green of the portal, in the light and in the dark theme.

#### Scenario: No key
- **WHEN** a user without a key opens the keys management page
- **THEN** the Common:NoKey badge has the text colour of the portal's badges on the warning colour of the theme

#### Scenario: Key locked
- **WHEN** a user with a locked key opens the keys management page
- **THEN** the Common:KeyLocked badge has the text colour of the portal's badges on the warning colour of the theme

#### Scenario: Key unlocked
- **WHEN** a user with an unlocked key opens the keys management page
- **THEN** the Common:KeyUnlocked badge has the text colour of the portal's badges on the green of the portal

### Requirement: The former address of the encryption tab leads to it for one release
In version 4.1 the system SHALL replace `/profile/keys-management` with `/profile/encryption`, keeping the query and the part after `#`, and SHALL then decide it like the tab's own address. The release after 4.1 SHALL NOT serve this replacement.

#### Scenario: Bookmark from before the change
- **WHEN** a user who sees the Keys management tab opens `/profile/keys-management`
- **THEN** the address is replaced with `/profile/encryption` and the tab opens

#### Scenario: Former address without the tab
- **WHEN** a guest opens `/profile/keys-management`
- **THEN** the address is replaced with `/profile/encryption`, which does not resolve to the page

### Requirement: First sight of the recovery key is announced once
The system SHALL show one notice (Common:RecoveryKeyFirstSeenNotice) with the fingerprint of the recovery key, in the groups Keys management uses, when the key is pinned at first sight, or when the user's record says the key was pinned without a notice. The notice SHALL NOT stop the user's work or ask for an answer. Once shown it SHALL be marked in the record and SHALL NOT be shown again, on this device or on another.

#### Scenario: First sight
- **WHEN** the recovery key is pinned at first sight after the user unlocked the personal key
- **THEN** Common:RecoveryKeyFirstSeenNotice is shown once with the fingerprint, and the operation the user started goes on

#### Scenario: Next unlock
- **WHEN** the user unlocks the key again with the same recovery key pinned
- **THEN** no notice is shown

#### Scenario: Other device
- **WHEN** another device of the user reads a record that names the recovery key of the settings and says the notice was shown
- **THEN** no notice is shown there

#### Scenario: Key pinned without a notice
- **WHEN** the user's record says the key was pinned where no notice is shown, and the user unlocks the personal key in the client
- **THEN** the notice is shown once, and the record is written again with the mark that it was shown

### Requirement: Coverage of existing files is asked in one dialog
The system SHALL ask the user once, in a dialog (Common:RecoveryKeyCoverageTitle, Common:RecoveryKeyCoverageDescription) that shows the fingerprint of the key and the advice Common:RecoveryKeyCoverageVerifyHint, whether the organization may open the files made earlier. It SHALL raise the dialog in the Private section only, while the key is unlocked and trusted and no decision is recorded, at most once per page. Closing it SHALL record nothing.

#### Scenario: Asked in the Private section
- **WHEN** a user with a trusted recovery key and no recorded decision opens the Private section with an unlocked key
- **THEN** the dialog is shown with the fingerprint in groups

#### Scenario: Allowed
- **WHEN** the user presses Common:RecoveryKeyCoverageAccept
- **THEN** the decision is recorded and the dialog is not raised again on any device of the user

#### Scenario: Declined
- **WHEN** the user presses Common:RecoveryKeyCoverageDecline
- **THEN** the decision is recorded, Common:RecoveryKeyCoverageDeclinedHint says where it can be changed, and the dialog is not raised again on its own

#### Scenario: Closed without an answer
- **WHEN** the user closes the dialog with Escape or the close control
- **THEN** no decision is recorded, no existing file is covered, and the dialog is not raised again on this page

#### Scenario: Outside the Private section
- **WHEN** the same user works in another section
- **THEN** the dialog is not raised

#### Scenario: Closed without an answer, then the key locked and unlocked
- **WHEN** the user closed the dialog and locks and unlocks the personal key on the same page
- **THEN** the dialog is not raised again on its own

#### Scenario: Answered in another tab
- **WHEN** a decision made in another tab or on another device arrives while the dialog this page raised is open
- **THEN** the dialog closes; one the user opened to review the decision stays

### Requirement: Recovery-key change dialog
The system SHALL show a dialog (Common:RecoveryKeyChangedTitle) when the recovery key differs from the user's pin and no record of a confirmed key settles it, with both fingerprints, Common:RecoveryKeyChangedWarning, Common:RecoveryKeyChangedVerify and the actions to trust or not. To a user who allowed existing files it SHALL say that trusting also covers them with the new key (Common:RecoveryKeyChangedCoversExisting). It SHALL request no user profile and SHALL NOT answer on the user's behalf.

#### Scenario: User who allowed existing files
- **WHEN** the dialog is shown to a user whose record holds the decision allowed
- **THEN** Common:RecoveryKeyChangedCoversExisting is shown, and trusting the key raises no further question

#### Scenario: User who did not allow existing files
- **WHEN** the dialog is shown to a user who declined or gave no decision
- **THEN** Common:RecoveryKeyChangedCoversExisting is not shown

#### Scenario: Former key known to the device
- **WHEN** the device holds the pin of the former key
- **THEN** the dialog also shows when that key was first and last seen

#### Scenario: Key replaced before
- **WHEN** the recovery key of the settings is one the device knew before the key it saw last
- **THEN** Common:RecoveryKeyChangedReturned says that the key was replaced before and names the date the device last saw it, also when the dialog is opened again from the block

#### Scenario: New key
- **WHEN** the device never saw the recovery key of the settings
- **THEN** Common:RecoveryKeyChangedReturned is not shown

#### Scenario: Changed key met
- **WHEN** a user with a pinned recovery key unlocks the personal key in the Private section after the portal's recovery key changed
- **THEN** the dialog is shown once for that key with both fingerprints

#### Scenario: Trusted
- **WHEN** the user trusts the new key
- **THEN** the dialog closes and the block about the change is removed

#### Scenario: Issued files in the open list
- **WHEN** the user trusts the new key, on this page or elsewhere, while the open list shows files the organization issued with it
- **THEN** the list shows the decrypted names of these files without a page reload

#### Scenario: Not trusted
- **WHEN** the user does not trust the new key, or closes the dialog
- **THEN** the dialog is not raised again on this page on its own, and the block about the change stays

#### Scenario: Peer dialog open
- **WHEN** the key-change dialog of a peer is open when the recovery key is found changed
- **THEN** the recovery-key dialog waits for the user's answer to the open one

#### Scenario: New key only seen elsewhere
- **WHEN** the user's record names the new key as seen for the first time on another device or in the SDK
- **THEN** the dialog is shown on this device all the same

#### Scenario: What trusting means
- **WHEN** the dialog is shown
- **THEN** Common:RecoveryKeyChangedWarning says that, once the key is trusted, files the user adds while it is in use can also be opened by whoever holds it

### Requirement: A recovery-key change that waits is reported by a block in a private room
The system SHALL show a block (Common:RecoveryKeyChangedTitle, Common:RecoveryKeyChangedBarText) with an action (Common:RecoveryKeyReview) that opens the recovery-key change dialog, above the file list of a private room, or of a folder inside one, while a changed recovery key waits for the user. The block SHALL NOT be shown while the personal key is locked, to a user without a key, or on a portal without a recovery key.

#### Scenario: Change waits
- **WHEN** a user who did not trust a changed recovery key opens a private room
- **THEN** the block is shown above the file list, and files open, upload and download as before

#### Scenario: Review from the block
- **WHEN** the user presses Common:RecoveryKeyReview
- **THEN** the recovery-key change dialog opens

#### Scenario: Key locked
- **WHEN** the personal key is locked
- **THEN** the block of the locked key is shown and the block about the recovery key is not

### Requirement: Keys management shows the recovery key of the organization
The system SHALL show in Keys management, on a portal with an active recovery key, a block (Common:RecoveryKeyBlockTitle, Common:RecoveryKeyBlockText) with the fingerprint of the key in the groups of the user's own fingerprint, whether or not the personal key is locked. While the key is unlocked the block SHALL also show the user's decision about existing files with an action (Common:RecoveryKeyReview) that opens the matching dialog again.

#### Scenario: Decision shown
- **WHEN** the personal key is unlocked and a decision is recorded
- **THEN** the block shows Common:RecoveryKeyCoverageAllowed or Common:RecoveryKeyCoverageNotAllowed

#### Scenario: Change waits
- **WHEN** a changed recovery key waits for the user
- **THEN** Common:RecoveryKeyReview opens the recovery-key change dialog

#### Scenario: Portal with a recovery key
- **WHEN** a user opens Keys management on a portal with an active recovery key
- **THEN** the block shows the fingerprint of 64 characters as eight groups of eight

#### Scenario: Decision changed later
- **WHEN** a user who declined presses Common:RecoveryKeyReview and allows
- **THEN** the block shows Common:RecoveryKeyCoverageAllowed and the pass over existing files may start

#### Scenario: Key locked
- **WHEN** the personal key is locked
- **THEN** the fingerprint is shown, and the decision and its action are not

#### Scenario: Portal without a recovery key
- **WHEN** the portal has no active recovery key
- **THEN** the block is absent

### Requirement: Texts about who can open the files have a wording for a portal with a recovery key
The system SHALL show every text that names the type of encryption of private rooms or says who can read their files in a second wording while the files settings the page holds carry a recovery key, active or disabled: it calls the files encrypted on the device, not end-to-end encrypted, and says that the organization's recovery key can open them. Otherwise it SHALL show the first wording. Each second wording SHALL have its own key, chosen by a literal call, with no request to learn of the key.

#### Scenario: Room description with a recovery key
- **WHEN** the tooltip of a private room's title is shown on a portal with an active recovery key
- **THEN** it reads Common:PrivateRoomDescriptionWithRecoveryKey in the place of Common:PrivateRoomDescription

#### Scenario: Disclosure with a recovery key
- **WHEN** the disclosure of the private surface is shown on a portal with an active recovery key
- **THEN** its body reads Common:PrivateRoomDisclosureBodyWithRecoveryKey in the place of Common:PrivateRoomDisclosureBody

#### Scenario: Each affected text
- **WHEN** one of Common:EncryptedRoomsNoKeyDescription, Common:DashboardE2eRoomsDescription, Common:PrivateRoomPanelDescription, Common:PrivateRoomsListEmptyDescription, Common:PrivateRoomsSectionNote, Common:PrivateRoomDisclosureTitle, Common:PrivateRoomEmptyTitle, Common:KeySetupIntro or Common:KeysManagementIntro would be shown on a portal with an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: Empty private room with a recovery key
- **WHEN** an empty private room is shown on a portal with an active recovery key
- **THEN** its title reads Common:PrivateRoomEmptyTitleWithRecoveryKey in the place of Common:PrivateRoomEmptyTitle

#### Scenario: Second wording read
- **WHEN** any second wording is shown
- **THEN** it does not call the rooms or the files end-to-end encrypted, and it names the recovery key of the organization

#### Scenario: Key disabled and not deleted yet
- **WHEN** one of these texts is shown while the files settings carry a disabled recovery key
- **THEN** the second wording is shown, while the texts that say access cannot be restored are the former ones

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link, whose files settings carry no recovery key
- **THEN** the former text is shown

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no recovery key, or the page holds no files settings
- **THEN** every one of these texts is the first wording, and no request is made for the settings

#### Scenario: Key appears while the page is open
- **WHEN** the portal announces a recovery key to an open page of the client
- **THEN** the texts follow the key the page holds after it read the settings again

### Requirement: Recovery-key texts name no brand and change nothing without a key
The system SHALL pass every brand and product name into the texts about the recovery key as a variable, and SHALL NOT show a text about the recovery key to a user of a portal without one, the tab of the organization key apart.

#### Scenario: Texts on a portal without a recovery key
- **WHEN** the pages of the Private section and Keys management are rendered on a portal without a recovery key
- **THEN** every text is the first wording, and none names a recovery key

### Requirement: Portal settings hold a tab for the organization key on a self-hosted portal

The system SHALL show a tab (Common:OrganizationKeyTab) in the Security category of the portal settings only on a self-hosted portal with the private rooms application on: to the portal owner and to a recovery administrator always, and to another DocSpace administrator only while the files settings carry an active recovery key. Its address and its node of the settings tree SHALL follow the same rule; anybody else who opens the address SHALL be sent to the first tab of the category.

#### Scenario: Owner without a key
- **WHEN** the portal owner of a self-hosted portal without a recovery key opens the Security category
- **THEN** the tab is shown, with Common:OrganizationKeyDescription, the action Common:OrganizationKeyCreate and the list of recovery administrators

#### Scenario: Appointed administrator without a key
- **WHEN** a DocSpace administrator the list of recovery administrators names opens the Security category on a portal without a recovery key
- **THEN** the tab is shown with the same content as to the owner

#### Scenario: SaaS portal
- **WHEN** anybody opens the Security category or the address of the tab on a SaaS portal
- **THEN** no tab is shown and the address leads to the first tab of the category

#### Scenario: Private rooms application off
- **WHEN** the private rooms application is off
- **THEN** no tab is shown to anybody

#### Scenario: Administrator without a key
- **WHEN** a DocSpace administrator who is neither the owner nor named in the list opens the address of the tab on a portal without a recovery key
- **THEN** the first tab of the category is shown and no request names a recovery administrator

#### Scenario: Disabled key
- **WHEN** the key of the portal is disabled
- **THEN** the tab is shown to the portal owner and to recovery administrators, and to nobody else

### Requirement: The organization key is created in three steps with the caller's password

The system SHALL let the portal owner and every recovery administrator create the recovery key, in three steps: the 24 words with the fingerprint (Common:OrganizationKeyWordsTitle), some of the words typed back (Common:OrganizationKeyConfirmTitle), and the password of the caller's account (Common:OrganizationKeyPasswordTitle), sent hashed as the sign-in form sends it. The panel SHALL keep the words through a refused password and drop them and the password after the registration.

#### Scenario: Key created
- **WHEN** the owner passes the three steps
- **THEN** Common:OrganizationKeyCreated is shown, and the tab shows the fingerprint of the new key

#### Scenario: Key created by a recovery administrator
- **WHEN** a recovery administrator who is not the owner passes the three steps with the password of the own account
- **THEN** Common:OrganizationKeyCreated is shown, and the tab shows the fingerprint of the new key

#### Scenario: Wrong word typed back
- **WHEN** a word typed back differs from the word shown
- **THEN** the third step is not offered, Common:OrganizationKeyConfirmWrong is shown at the fields and announced, and it is gone once a word is changed

#### Scenario: Wrong password
- **WHEN** the server refuses the password as wrong
- **THEN** no key is registered, Common:OrganizationKeyPasswordWrong is shown at the field, and the same words can be registered with another password

#### Scenario: Attempts blocked at the creation or the replacement
- **WHEN** the server answers that further attempts are blocked
- **THEN** no key is registered or replaced, Common:OrganizationKeyPasswordBlocked is shown, and the answer is told by the type of the error, not by its text

#### Scenario: Page reloaded before the last step
- **WHEN** the page is reloaded before the registration
- **THEN** no key is registered and the creation starts with new words

#### Scenario: Step back
- **WHEN** the caller goes back from the second step
- **THEN** the same words are shown again

#### Scenario: Password not kept
- **WHEN** the registration has ended, or the panel is closed
- **THEN** the page holds neither the password nor its hash, and no storage of the browser ever held them

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** no action that creates a key is shown

#### Scenario: Replacement impossible
- **WHEN** the panel of the change is opened while an earlier change has not ended
- **THEN** Common:OrganizationKeyStateChanged is shown, the settings are read again, and no words are made or shown

#### Scenario: Files prepared after the panel opened
- **WHEN** a file is prepared with the current key while the panel of the change is open
- **THEN** the change is accepted, and that file is counted among those that rest on the former key

#### Scenario: Key created by somebody else
- **WHEN** another administrator creates a key while the panel is open, or the server answers that one exists
- **THEN** Common:OrganizationKeyCreatedByOther is shown, the panel closes, and the tab shows that key

#### Scenario: Key created before the panel opened
- **WHEN** the panel of the creation is opened on a page that does not know yet of a key another administrator created
- **THEN** the settings are read again before any words are made, Common:OrganizationKeyCreatedByOther is shown, and the panel closes with no words made

#### Scenario: Enter key
- **WHEN** the caller presses Enter in a field of the second or the third step
- **THEN** the step goes on as with its button, and nothing happens while that button is disabled

### Requirement: The tab shows the fingerprint and the recovery administrators
The system SHALL show to the portal owner and to recovery administrators, with or without a key, the list of recovery administrators (Common:OrganizationKeyAdminsTitle) with the portal owner first, marked Common:OrganizationKeyAdminsOwnerFixed and not removable, and, with an active key, the fingerprint of the key. Only DocSpace administrators SHALL be offered for the list. Common:OrganizationKeyAdminsRightsText SHALL say what the listed may do and that the list does not replace the words.

#### Scenario: Owner adds an administrator
- **WHEN** the owner adds a DocSpace administrator to the list and confirms with the password
- **THEN** the list read again names that administrator

#### Scenario: Owner cannot be removed
- **WHEN** the list is shown to the owner or to a recovery administrator
- **THEN** the owner's row has no control to remove it

#### Scenario: Recovery administrator
- **WHEN** a recovery administrator who is not the owner opens the tab
- **THEN** the fingerprint and the list are shown with the controls that change the list and the key

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the tab
- **THEN** the fingerprint is shown, and the list is neither shown nor requested

#### Scenario: Before a key exists
- **WHEN** the owner or a recovery administrator opens the tab on a portal without a recovery key
- **THEN** the list is shown with Common:OrganizationKeyAdminsBeforeKey and can be changed, and no fingerprint is shown

#### Scenario: A change of the list is announced
- **WHEN** `s:change-recovery-key-admins` arrives while the tab is open
- **THEN** the files settings and the shown list are read again, without a reload of the page

#### Scenario: Removed while the tab is open
- **WHEN** a recovery administrator whose tab is open is removed from the list
- **THEN** that tab stops showing the list and its actions without a reload and shows no error

### Requirement: The secret can be checked in the tab

The system SHALL offer Common:OrganizationKeyCheckSecret to recovery administrators: the 24 words typed into a dialog are compared with the published key in the browser, and the result is Common:OrganizationKeyCheckMatch, Common:OrganizationKeyCheckOtherKey or the message of the recovery phrase input for words that are no phrase. The words SHALL never be sent and SHALL leave the state of the page once checked. A match SHALL be reported by the id of the key alone.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are typed
- **THEN** Common:OrganizationKeyCheckMatch is shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is typed
- **THEN** Common:OrganizationKeyCheckOtherKey is shown

#### Scenario: No request
- **WHEN** words that are no phrase, or the words of another key, are checked
- **THEN** no request is sent

#### Scenario: Words after the check
- **WHEN** the result of a check is shown while the tab stays open
- **THEN** no state of the tab or of its closed dialog holds the words

#### Scenario: Request after a match
- **WHEN** the words of the key are checked
- **THEN** one request is sent, with the id of the key and no word

### Requirement: The organization key is changed from the tab
The system SHALL offer the action Common:OrganizationKeyReplace to the portal owner and to recovery administrators while the key is active and no change is unfinished, with the three steps of the creation after a first step that says what a change does (Common:OrganizationKeyReplaceText) and asks for its reason. A refusal because an earlier change has not ended SHALL be shown as Common:OrganizationKeyStateChanged, and the settings SHALL be read again.

#### Scenario: Replaced
- **WHEN** the owner or a recovery administrator passes the steps
- **THEN** the tab shows the fingerprint of the new key

#### Scenario: Key with wraps
- **WHEN** files are prepared with the key when it is changed
- **THEN** the tab shows the new fingerprint and the block of the unfinished change with the number of those files

#### Scenario: Key without wraps
- **WHEN** no file is prepared with the key when it is changed
- **THEN** the tab shows the new fingerprint and no block of an unfinished change

#### Scenario: Changed by somebody else meanwhile
- **WHEN** the server answers that an earlier change has not ended
- **THEN** Common:OrganizationKeyStateChanged is shown, the panel closes, and the tab shows the key of the settings

#### Scenario: Wrong password at the replacement
- **WHEN** the server refuses the password as wrong
- **THEN** the key is unchanged, Common:OrganizationKeyPasswordWrong is shown, and the same words can be sent with another password

### Requirement: A recovery administrator starts a recovery from the accounts list

The system SHALL add the entry Common:RestoreAccess to the menu of an active user in the accounts list only when the recovery key of the files settings is active and says that the caller is a recovery administrator, the caller's own row included, and the private rooms app is on. It SHALL NOT send a request to learn whether the caller is one.

#### Scenario: Recovery administrator
- **WHEN** a caller whom the files settings name a recovery administrator opens the menu of another active user
- **THEN** the entry is shown

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the same menu
- **THEN** the entry is not shown

#### Scenario: No request
- **WHEN** any caller opens the accounts list, with or without a recovery key
- **THEN** no request names a recovery administrator

#### Scenario: Own row
- **WHEN** a recovery administrator opens the menu of their own row
- **THEN** the entry is shown, and the recovery runs as for any other user

#### Scenario: Private rooms app switched off
- **WHEN** a recovery administrator opens the menu of a user on a portal whose private rooms app is off
- **THEN** the entry is not shown

### Requirement: The recovery dialog shows the fingerprint of the user's active key before the words

The system SHALL open a recovery with a step that shows the fingerprint of the user's active key only, the text Common:RestoreAccessKeyText and the box Common:RestoreAccessFingerprintCompared, not ticked. The step of the words SHALL be unavailable until the administrator ticked the box. The step SHALL also name the files that can be returned and those that cannot. A user who has no key, and one with no file to return, SHALL end the dialog there, each with a text of its own.

#### Scenario: User with a new key
- **WHEN** the dialog opens for a user who has set up a new key
- **THEN** the fingerprint of that key is shown in the groups Keys management uses

#### Scenario: User with several keys
- **WHEN** the user holds more than one key pair
- **THEN** one fingerprint is shown, of the pair the files will be wrapped for

#### Scenario: Box not ticked
- **WHEN** the administrator has not ticked Common:RestoreAccessFingerprintCompared
- **THEN** the action that leads to the words is disabled, and no words can be entered

#### Scenario: Box ticked
- **WHEN** the administrator ticks the box
- **THEN** the step of the words can be opened

#### Scenario: Nothing to return
- **WHEN** the user has no file that needs access and has an entry for the recovery key
- **THEN** Common:RestoreAccessNothing is shown and the words are not asked for

#### Scenario: User without a key
- **WHEN** the user holds no personal key
- **THEN** Common:RestoreAccessNoUserKey is shown and the words are not asked for

#### Scenario: Files that cannot be returned
- **WHEN** some files of the user have no entry for the recovery key
- **THEN** Common:RestoreAccessNotPrepared names their number before the words are asked for

#### Scenario: Key set that cannot be read
- **WHEN** the server answers that the stored key set of the user cannot be read
- **THEN** Common:RestoreAccessKeySetUnreadable names the user, the words are not asked for, and nothing is written

#### Scenario: Recovery that cannot be prepared
- **WHEN** the keys or the rooms of the user cannot be read for another reason
- **THEN** the error is shown and the dialog closes

### Requirement: The words of the organization key are typed once per recovery
The system SHALL ask for the 24 words once per recovery, in an input that counts the words and names a word that is no recovery word, as the input of the personal recovery phrase. Words that do not belong to the published key SHALL be answered with Common:RestoreAccessWrongWords and SHALL start nothing.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are entered
- **THEN** the recovery starts and the words are not asked for again until it ends

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is entered
- **THEN** Common:RestoreAccessWrongWords is shown and no file is requested

#### Scenario: Confirmed twice
- **WHEN** the words are confirmed again before the answer to the first confirmation
- **THEN** one recovery is started

### Requirement: A running recovery shows that the key is in memory and can be stopped

The system SHALL show, for as long as the page holds the private half of the organization key, the block Common:RestoreAccessKeyInMemory, the progress Common:RestoreAccessProgress and the action Common:RestoreAccessStop. Stopping or closing the dialog SHALL end the recovery and remove the block.

#### Scenario: Recovery running
- **WHEN** files are being returned
- **THEN** the block, the progress and the stop action are shown

#### Scenario: Stopped
- **WHEN** the administrator presses Common:RestoreAccessStop
- **THEN** no further request is sent, the block is gone, the files returned so far stay returned, and Common:RestoreAccessInterrupted names their number in the place of Common:RestoreAccessDone

#### Scenario: Ended
- **WHEN** the recovery ends
- **THEN** Common:RestoreAccessDone names the files returned, Common:RestoreAccessLeft those that could not be, Common:RestoreAccessBadEntries those with a bad entry, Common:RestoreAccessUnchecked those that could not be checked, and the block is gone

#### Scenario: Started again
- **WHEN** the administrator opens the recovery of the same user after an interruption
- **THEN** the words are asked for again and the progress starts from the files still to return

#### Scenario: Ended with rooms left
- **WHEN** some rooms could not be finished
- **THEN** Common:RestoreAccessRoomsLeft names them, and the end is not shown as complete

#### Scenario: Broken off
- **WHEN** the key was disabled or the connection was lost during a recovery
- **THEN** Common:RestoreAccessInterrupted is shown with the files returned so far

### Requirement: An issued file on a device without a confirmed pin is settled in one dialog
The system SHALL raise the dialog Common:RecoveryKeyIssuedFileTitle in the client when a file key issued by the organization is read on a device whose pin of the recovery key is missing or not confirmed and no record of the user settles it, with the fingerprint of the key of the settings, Common:RecoveryKeyIssuedFileConfirmText and the actions to trust or not. It SHALL NOT answer on the user's behalf, and SHALL NOT be raised for a changed key.

#### Scenario: Shown once
- **WHEN** a list with several issued files is opened on such a device
- **THEN** one dialog is shown

#### Scenario: Trusted
- **WHEN** the user presses Common:RecoveryKeyIssuedFileAccept
- **THEN** the dialog closes and the files open

#### Scenario: Not trusted
- **WHEN** the user presses Common:KeyChangedRefuse or closes the dialog
- **THEN** the files stay closed and the dialog is not raised again on this page on its own

#### Scenario: Asked again
- **WHEN** the user did not trust the key and then downloads such a file, or opens it and after that its room
- **THEN** the dialog is raised again, and trusting the key opens the files

#### Scenario: Over another dialog
- **WHEN** an unlock dialog or a key-change dialog is open
- **THEN** this dialog waits for it

#### Scenario: Device that saw the key before
- **WHEN** an issued file is read on a device that pinned the key at first sight and showed its notice
- **THEN** the dialog is shown all the same

#### Scenario: Changed key
- **WHEN** an issued file is read while a change of the recovery key waits for the user or was refused on this page
- **THEN** this dialog is not shown, and the change is offered by the change dialog only

#### Scenario: Answered in another tab
- **WHEN** the user trusts the key in another tab while the dialog is open
- **THEN** the dialog closes and the files open

### Requirement: Returned access is announced once
The system SHALL show in the client one notice (Common:RecoveryKeyAccessReturnedNotice) with the number of files, after it replaced entries issued by the organization by the user's own. A file SHALL NOT be counted in a second notice, on this device or on another. The client learns of returned access when a file opens with an issued entry: it SHALL NOT wait for an announcement of the server and SHALL NOT ask for one.

#### Scenario: Files returned and opened
- **WHEN** the user opens a room whose files were returned and their entries were replaced
- **THEN** one notice names their number

#### Scenario: Page opened again
- **WHEN** the user opens the same room again
- **THEN** no notice is shown

#### Scenario: Second recovery
- **WHEN** access is returned to the user again later
- **THEN** a notice names the files of that recovery

#### Scenario: Entries that could not be replaced
- **WHEN** the server let the user replace none of the issued entries that were opened
- **THEN** the files open and no notice is shown

#### Scenario: Recovery ends while the user's page is open
- **WHEN** an administrator returns access while the user has a private room open
- **THEN** nothing happens on the user's page until a file with an issued entry is read

#### Scenario: Files marked before the return
- **WHEN** the notice is shown while the open page holds files it marked as unreadable before the access was returned
- **THEN** these files are read again, and the open list shows the names of those that open

### Requirement: Texts that say access cannot be restored have a wording for a portal with a recovery key

The system SHALL show every text that says a lost key, passphrase or recovery phrase leaves files closed for good in a second wording while the files settings the page holds carry an active recovery key: it names an administrator of the organization as the way to ask for access, and promises nothing. Otherwise it SHALL show the former text. Each second wording SHALL have its own key, chosen by a literal call, and name a brand or a product only through variables.

#### Scenario: Each affected text
- **WHEN** one of Common:KeySetupNotStored, Common:KeySetupPassphraseWarningText, Common:RecoveryKitWhatText, Common:RecoveryPhraseHint, Common:RecoveryPhraseWarning, Common:RecoveryPhraseWarningText, Common:ResetEncryptionKeysHint, Common:ResetEncryptionKeysWarning, Common:DeleteKeyAffectedRooms, Common:DeleteKeyWarning, Common:UnusedEncryptionKeysNotice, Common:EncryptedFileKeyReplaced, Common:PrivateRoomReplacedKeyBarTitle, Common:PrivateRoomReplacedKeyBarText or Common:GhostStateDetected would be shown on a portal with an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: Key setup read as a whole
- **WHEN** the first step of key setup is shown on a portal with an active recovery key
- **THEN** Common:KeySetupIntroWithRecoveryKey and Common:KeySetupNotStoredWithRecoveryKey are shown together, and the second says what the recovery key means for a user who loses both phrases

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no active recovery key, or the page holds no files settings
- **THEN** every one of these texts is the former one, byte for byte, and no request is made for the settings

#### Scenario: Editor
- **WHEN** the editor shows Common:EncryptedFileKeyReplacedHint
- **THEN** the text is the former one, with or without a recovery key

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link
- **THEN** the former text is shown

#### Scenario: What the second wording says
- **WHEN** one of the second wordings is shown
- **THEN** it says that an administrator may be able to return the access, and neither promises it nor names a time

### Requirement: Nothing of the organization key is offered in an OAuth frame
The system SHALL NOT offer, inside a frame that signs in with an application token, the tab of the organization key, its address and its node of the settings tree, the entry Common:RestoreAccess of the accounts list, or any dialog of the key, of the rooms and of the check, and SHALL send no request of theirs there.

#### Scenario: Tab in an OAuth frame
- **WHEN** the portal owner of a self-hosted portal opens the Security category inside such a frame
- **THEN** no tab of the organization key is shown, its address leads to the first tab of the category, and no request names a recovery administrator

#### Scenario: Accounts list in an OAuth frame
- **WHEN** a recovery administrator opens the menu of a user inside such a frame
- **THEN** the entry Common:RestoreAccess is not shown

#### Scenario: Outside a frame
- **WHEN** the same people open the same pages in the browser, signed in with a session
- **THEN** the tab and the entry are offered by their own rules

#### Scenario: Files in an OAuth frame
- **WHEN** a user reads files of a private room inside such a frame
- **THEN** the trust of the recovery key, the opening of issued files and the entries for new files are as outside it

### Requirement: The list of recovery administrators is changed with the caller's password
The system SHALL let the portal owner and every recovery administrator add and remove people of the list, and SHALL send each change only after the caller typed the password of the own account in a dialog (Common:OrganizationKeyAdminsPasswordTitle), hashed as the sign-in form sends it. A refused password SHALL be answered with Common:OrganizationKeyPasswordRefused and SHALL leave the list as it was. The password SHALL be dropped after the answer.

#### Scenario: Recovery administrator adds a colleague
- **WHEN** a recovery administrator who is not the owner adds a DocSpace administrator and types the own password
- **THEN** the list read again names the colleague

#### Scenario: Recovery administrator removes a colleague
- **WHEN** a recovery administrator removes another listed administrator and types the own password
- **THEN** the list read again does not name that administrator

#### Scenario: Wrong password
- **WHEN** the server refuses the password
- **THEN** Common:OrganizationKeyPasswordRefused is shown at the field and the shown list is the stored one

#### Scenario: Attempts blocked
- **WHEN** the server answers that further attempts are blocked
- **THEN** Common:OrganizationKeyPasswordBlocked is shown and the shown list is the stored one

#### Scenario: Dialog closed
- **WHEN** the caller closes the dialog of the password
- **THEN** no request is sent and the list is unchanged

#### Scenario: Password not kept
- **WHEN** the change has ended or the dialog is closed
- **THEN** the page holds neither the password nor its hash

### Requirement: The list of recovery administrators holds four people besides the owner
The system SHALL offer no way to add a person while the list holds four people besides the portal owner, and SHALL say so with Common:OrganizationKeyAdminsLimitReached. A stored list that holds more SHALL be shown whole, and only a change that leaves four or fewer SHALL be offered.

#### Scenario: Fourth person added
- **WHEN** the list holds three people besides the owner and one is added
- **THEN** the list holds four, the action to add is unavailable and Common:OrganizationKeyAdminsLimitReached is shown

#### Scenario: Several people chosen at once
- **WHEN** the caller chooses more people than the list has room for
- **THEN** the selection is not sent, and the text names the limit

#### Scenario: Longer stored list
- **WHEN** the stored list names six people
- **THEN** all six are shown, the action to add is unavailable, and removing is offered

### Requirement: The tab lists the private rooms of the portal to recovery administrators

The system SHALL show to the portal owner and to recovery administrators of a portal with an active recovery key a section Common:Private that lists the private rooms of the portal in pages: the name, the owner, the marks Common:OrganizationKeyRoomOwnerGone and Common:OrganizationKeyRoomArchived, and the count Common:OrganizationKeyRoomFiles. It SHALL be neither shown nor requested for anybody else or without an active key.

#### Scenario: Recovery administrator with a key
- **WHEN** a recovery administrator opens the tab on a portal with an active key
- **THEN** the rooms are listed with their owners, marks and counts

#### Scenario: Counts of a room
- **WHEN** the list gives a room the number of its encrypted files and of those without an entry for the recovery key
- **THEN** Common:OrganizationKeyRoomFiles shows their difference as the files prepared for recovery, next to the number of files

#### Scenario: Room whose owner is disabled
- **WHEN** the owner of a room is disabled or removed
- **THEN** the row carries Common:OrganizationKeyRoomOwnerGone

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** the section is not shown and its list is not requested

#### Scenario: Before a key exists
- **WHEN** the tab is opened on a portal without a recovery key
- **THEN** the section is not shown and its list is not requested

#### Scenario: No private rooms
- **WHEN** the portal has no private room
- **THEN** Common:OrganizationKeyRoomsEmpty is shown

#### Scenario: Dialog of a room closed
- **WHEN** the administrator closes a dialog of a room after more pages were shown
- **THEN** the rooms shown before stay shown with their counts read again, and a page asked for before is not added after them

#### Scenario: Entries stored or deleted while the tab is open
- **WHEN** the server announces that entries for the recovery key were stored or deleted
- **THEN** the rooms shown are read again with their counts, as after a dialog of a room

#### Scenario: Files not checked
- **WHEN** files of a room were prepared after the last check
- **THEN** the row names their number

### Requirement: A recovery administrator adds a member to a private room from the tab

The system SHALL offer on each room that is not archived the action Common:OrganizationKeyRoomAddMember: a person chosen among the active users who are no guests, a role the room offers the type of that person, and a confirmation whose text Common:OrganizationKeyRoomAddMemberText says that the acting owner of the room gets an email and that the history of the room gets an entry. A refusal of the server SHALL be shown and SHALL add nobody.

#### Scenario: Member added
- **WHEN** the administrator chooses a person and a role and confirms
- **THEN** the person is added, and the hand-out of the file keys is offered in the same dialog

#### Scenario: What the confirmation says
- **WHEN** the confirmation is shown
- **THEN** it names the person and the room and says that the acting owner gets an email, unless the administrator is that owner, and that the history of the room gets an entry

#### Scenario: Roles for a user
- **WHEN** the chosen person is of the user type, neither a DocSpace admin nor a room admin
- **THEN** the role of a room manager is not offered

#### Scenario: Person without a personal key
- **WHEN** the server refuses the person because they hold no personal key
- **THEN** Common:OrganizationKeyRoomAddMemberRefused is shown and nobody is added

#### Scenario: The owner of the room is not offered
- **WHEN** the administrator chooses the person to add
- **THEN** the owner of the room is not among the people offered

#### Scenario: Archived room
- **WHEN** a room is archived
- **THEN** the action is not offered, Common:OrganizationKeyRoomArchivedRefused says why, and returning access to a present member is

#### Scenario: Not confirmed
- **WHEN** the administrator closes the confirmation
- **THEN** no request is sent

#### Scenario: Addition in the history of the room
- **WHEN** a member of the room opens its history after the addition
- **THEN** the entry of the recovery administrator who added the person shows Common:RoomUserAddedByOrganization and the person, as the entry of an invitation shows the added user

### Requirement: File keys are handed to the added member with a compared fingerprint and the words
The system SHALL hand the file keys to the added member in the steps of a recovery: the fingerprint of the member's active key with the box Common:RestoreAccessFingerprintCompared, the 24 words only after the box is ticked, then the progress with the block Common:RestoreAccessKeyInMemory and the action to stop. The end SHALL name the files handed over (Common:OrganizationKeyRoomHandOutDone) and those without an entry for the recovery key (Common:OrganizationKeyRoomHandOutLeft).

#### Scenario: Box not ticked
- **WHEN** the administrator has not ticked the box
- **THEN** the words cannot be entered

#### Scenario: Keys handed over
- **WHEN** the words of the organization key are entered
- **THEN** the progress is shown, and at the end the counts of files handed over and left

#### Scenario: Stopped
- **WHEN** the administrator stops the hand-out or closes the dialog
- **THEN** no further request is sent, and the member stays a member with the keys handed so far

#### Scenario: Started again from the room
- **WHEN** the administrator adds to a room a person who is a member of it already
- **THEN** the server's answer that the person is a member already leads to the hand-out for the files that person still lacks, and no second membership is made

#### Scenario: Files the member still lacks
- **WHEN** the hand-out starts for a person who already holds the keys of some files of the room
- **THEN** the numbers name only the files that person still lacks, and with none of them Common:RestoreAccessNothing is shown and the words are not asked for

### Requirement: A recovery administrator assigns an owner to a private room from the tab

The system SHALL offer the action Common:OrganizationKeyRoomAssignOwner on every private room, archived or not, for a person chosen among the active DocSpace admins and room admins, with a confirmation (Common:OrganizationKeyRoomAssignOwnerText). When the server refuses a person who is no member or lacks file keys, it SHALL say so and offer the action that adds the person as a member and hands over the keys.

#### Scenario: Owner assigned
- **WHEN** the administrator assigns a member who holds the keys of the files of the room
- **THEN** the row shows the new owner and loses the mark Common:OrganizationKeyRoomOwnerGone

#### Scenario: Person who is no member
- **WHEN** the server refuses the person because they are no member of the room
- **THEN** Common:OrganizationKeyRoomAssignOwnerNotMember is shown with the action Common:OrganizationKeyRoomAddMember for that person, and the owner is unchanged

#### Scenario: What the confirmation says
- **WHEN** the confirmation is shown
- **THEN** it names the person and the room and says that the history of the room gets an entry

#### Scenario: Member without a personal key
- **WHEN** the server refuses a member who holds no personal key
- **THEN** Common:OrganizationKeyRoomAssignOwnerNoKey is shown and the owner is unchanged

#### Scenario: Room with an acting owner
- **WHEN** the owner of the room is an active user and the administrator chooses another person
- **THEN** the confirmation says that the present owner stays in the room and gets an email, without naming a role (Common:OrganizationKeyRoomAssignOwnerActingText), and the row shows the new owner afterwards

#### Scenario: Archived room whose owner is gone
- **WHEN** an archived room has an owner who is disabled or removed
- **THEN** the action is offered on it, and Common:OrganizationKeyRoomAddMember is not

#### Scenario: Caller who is the acting owner
- **WHEN** the caller owns the room and chooses another person
- **THEN** the confirmation says that the caller becomes a room manager (Common:OrganizationKeyRoomAssignOwnerActingSelfText) and promises no email

#### Scenario: Archived room, person who is no member
- **WHEN** the server refuses the person for an archived room because they are no member
- **THEN** Common:OrganizationKeyRoomArchivedRefused is shown, and no addition is offered

#### Scenario: Users and guests are not offered as owners
- **WHEN** the administrator chooses the new owner
- **THEN** users of the user type and guests are not among the people offered

#### Scenario: Person without the keys
- **WHEN** the server refuses the person because they do not hold the keys of the files
- **THEN** Common:OrganizationKeyRoomAssignOwnerNeedsKeys is shown with the action Common:RestoreAccess, which opens the hand-out of the keys to that member at once, and the owner is unchanged

#### Scenario: Files that rest on the former key
- **WHEN** the server refuses the person for the keys of the files, and the row of the room counts files prepared with the former key only
- **THEN** Common:OrganizationKeyRoomAssignOwnerFormerKey says to carry the files over first and then hand over the keys, the action that hands them over is offered, and the owner is unchanged

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

#### Scenario: The present owner is not offered
- **WHEN** the administrator chooses the new owner
- **THEN** the present owner is not among the people offered

### Requirement: The files prepared for recovery are checked from the tab

The system SHALL offer to the portal owner and to recovery administrators of a portal with an active key the action Common:OrganizationKeyCheckWraps: the 24 words typed once, then a run over the rooms with the progress Common:OrganizationKeyCheckWrapsProgress, the block Common:RestoreAccessKeyInMemory and the action to stop. The tab SHALL show the time of the last full check (Common:OrganizationKeyCheckWrapsVerified) when the server names one.

#### Scenario: Check started
- **WHEN** the words of the organization key are entered
- **THEN** the progress, the block and the stop action are shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is entered
- **THEN** Common:RestoreAccessWrongWords is shown and no room is requested

#### Scenario: Stopped
- **WHEN** the administrator stops the check or closes its dialog
- **THEN** no further request is sent and the block is gone

#### Scenario: Interrupted check offered again
- **WHEN** the tab is opened after an interrupted check
- **THEN** Common:OrganizationKeyCheckWrapsInterrupted is shown, and the check goes on after the words are entered

#### Scenario: Full check ended
- **WHEN** a check read every room and found no damaged entry
- **THEN** the tab shows the new time of the last full check

#### Scenario: Full check that found damaged entries
- **WHEN** a check read every room and damaged entries it found are left
- **THEN** Common:OrganizationKeyCheckWrapsDamagedFound says to delete them, and the time of the last full check is unchanged

#### Scenario: Damaged entries of a full check deleted
- **WHEN** the last damaged entry of a full check was deleted
- **THEN** the note is gone, and the tab shows the new time of the last full check

#### Scenario: Time that could not be saved
- **WHEN** a full check left no damaged entry and the server fails to record its time
- **THEN** Common:OrganizationKeyCheckWrapsTimeNotSaved says to start the check again, and the time of the last full check is unchanged

#### Scenario: Check that left rooms unread
- **WHEN** a check ended without reading every room
- **THEN** Common:OrganizationKeyCheckWrapsIncomplete is shown with the result, and the time of the last full check is unchanged

#### Scenario: What the action says
- **WHEN** the action is shown
- **THEN** Common:OrganizationKeyCheckWrapsText says that the entries are checked against the names in the headers and not against the content of the files, and that reading both is recorded in the audit trail while it is on

#### Scenario: Result of a stopped check
- **WHEN** the administrator stops the check and the dialog stays open
- **THEN** Common:OrganizationKeyRunStopped is shown above the numbers

### Requirement: The result of the check names the bad entries and who wrote them
The system SHALL show at the end of a check the number of entries that open (Common:OrganizationKeyCheckWrapsGood), of entries that do not (Common:OrganizationKeyCheckWrapsBad), of files that could not be checked (Common:OrganizationKeyCheckWrapsUnchecked), and, for the bad ones, each user who wrote them with a count (Common:OrganizationKeyCheckWrapsAuthor). It SHALL show no name of a file.

#### Scenario: Bad entries of two authors
- **WHEN** a check found bad entries written by two users
- **THEN** each user is named with the number of bad entries they wrote

#### Scenario: Nothing bad
- **WHEN** a check found no bad entry
- **THEN** the counts are shown and no deletion is offered

### Requirement: Bad entries are deleted from the tab only after a separate confirmation
The system SHALL offer Common:OrganizationKeyCheckWrapsDelete only on a result that holds bad entries, and SHALL ask in a dialog of its own (Common:OrganizationKeyCheckWrapsDeleteText) that names their number and takes the password of the caller's own account (Common:OrganizationKeyCheckWrapsDeletePassword), sent hashed as the sign-in form sends it. A refused password SHALL be answered with Common:OrganizationKeyPasswordRefused and SHALL delete nothing.

#### Scenario: Deletion confirmed
- **WHEN** the administrator types the password of the own account and confirms the dialog
- **THEN** the bad entries are deleted and Common:OrganizationKeyCheckWrapsDeleted names their number

#### Scenario: No password typed
- **WHEN** the field of the password is empty
- **THEN** the action that deletes is disabled and no request is sent

#### Scenario: Password refused
- **WHEN** the server refuses the password
- **THEN** Common:OrganizationKeyPasswordRefused is shown at the field, the whole deletion stops, and the dialog stays open

#### Scenario: Attempts blocked
- **WHEN** the server answers that further attempts are blocked
- **THEN** Common:OrganizationKeyPasswordBlocked is shown, the whole deletion stops, and the answer is told by the type of the error, not by its text

#### Scenario: Password not kept
- **WHEN** the deletion has ended or the dialog is closed
- **THEN** the page holds neither the password nor its hash

#### Scenario: What the dialog says
- **WHEN** the dialog is shown
- **THEN** it says that the files stop being prepared for recovery until a member's client prepares them again

#### Scenario: Dialog closed
- **WHEN** the administrator closes the dialog
- **THEN** nothing is deleted and the result stays shown

#### Scenario: Deletion refused for a room
- **WHEN** the server refuses the deletion for one room for another reason than the password
- **THEN** the entries of the other rooms are deleted, the number shown is the number deleted, and the entries of the refused room stay shown and offered for deletion

#### Scenario: Password refused after a part was deleted
- **WHEN** the server refuses the password after the entries of some rooms were deleted
- **THEN** the dialog of the password closes, the number shown is the number deleted, and the entries left stay shown and offered for deletion

### Requirement: The tab shows a disabled organization key and what can be done with it

The system SHALL show in the tab, while the recovery key is disabled, who disabled it and when, the date its stored entries are deleted (Common:OrganizationKeyDisabledTitle, Common:OrganizationKeyDisabledText) and the fingerprint, and SHALL NOT offer to create or replace a key. The portal owner SHALL get the actions Common:OrganizationKeyEnable and Common:OrganizationKeyDeleteNow; a recovery administrator SHALL read that the owner decides.

#### Scenario: Portal owner
- **WHEN** the portal owner opens the tab while the key is disabled
- **THEN** the block names the person, both dates and both actions

#### Scenario: Recovery administrator
- **WHEN** a listed recovery administrator opens it
- **THEN** the block is shown with Common:OrganizationKeyDisabledOwnerDecides and without the actions

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the address of the tab while the key is disabled
- **THEN** the first tab of the category is shown

#### Scenario: Being deleted
- **WHEN** the deletion date has come and the settings still carry the key
- **THEN** Common:OrganizationKeyBeingDeleted is shown with no action, until the portal announces the change

#### Scenario: Rooms, coverage and check
- **WHEN** the key is disabled
- **THEN** none of the three is shown or requested

### Requirement: A recovery administrator disables the organization key

The system SHALL offer the action Common:OrganizationKeyDisable to the portal owner and to recovery administrators while the key is active and no change of it is unfinished. Its dialog SHALL say that new files stop being prepared, that nobody's access can be returned meanwhile, on which date the stored entries are deleted and that only the owner can take it back, and SHALL ask for the password of the caller's account.

#### Scenario: Disabled
- **WHEN** the caller confirms with the right password
- **THEN** one request is sent, and the tab shows the disabled key

#### Scenario: Wrong password, and blocked attempts
- **WHEN** the server refuses the password, or says that attempts are blocked
- **THEN** Common:OrganizationKeyPasswordRefused or Common:OrganizationKeyPasswordBlocked is shown and the key stays active

#### Scenario: Key changed meanwhile
- **WHEN** the server answers that the key is another one or disabled already
- **THEN** the settings are read again and the dialog closes with Common:OrganizationKeyStateChanged

#### Scenario: Not confirmed
- **WHEN** the caller closes the dialog
- **THEN** no request is sent

#### Scenario: Unfinished change
- **WHEN** entries of a former key are stored
- **THEN** the action is not offered, and the block of the unfinished change says that it has to end first

#### Scenario: Delay of the server
- **WHEN** the server keeps the entries of a disabled key for another time than 7 days
- **THEN** the date in the dialog follows the delay the files settings name

### Requirement: The portal owner enables or deletes a disabled key

The system SHALL offer enabling and immediate deletion of a disabled key to the portal owner only, each in a dialog with the password of the owner's account. The dialog of the deletion SHALL say that every file prepared for recovery loses its entry for the organization, that this cannot be undone, and that some returned files open only on a device that trusts the key.

#### Scenario: Enabled
- **WHEN** the owner confirms Common:OrganizationKeyEnable
- **THEN** the tab shows the active key with the same fingerprint, and the files uploaded meanwhile are counted as not prepared

#### Scenario: Deleted at once
- **WHEN** the owner confirms Common:OrganizationKeyDeleteNow
- **THEN** the dialog waits for the answer and closes, and the tab is that of a portal without a key, where a new one can be created

#### Scenario: What the deletion says
- **WHEN** the dialog of the deletion is opened
- **THEN** Common:OrganizationKeyDeleteNowText says that copies of the database made earlier still contain the entries, and that a returned file opens only on a device that trusts the key if its user has not opened it yet or cannot add files to the room

#### Scenario: Deletion broken off
- **WHEN** the request of the deletion fails or gets no answer
- **THEN** the settings are read again, and the tab shows the state they carry

#### Scenario: Too late to enable
- **WHEN** the server answers that the deletion date has come
- **THEN** Common:OrganizationKeyBeingDeleted is shown

#### Scenario: Not confirmed
- **WHEN** the owner closes either dialog
- **THEN** no request is sent

### Requirement: The tab shows how much of the portal is prepared for recovery

The system SHALL show to recovery administrators of a portal with an active key how many encrypted files of private rooms there are, how many are prepared for recovery and how many of these were not checked since the last check (Common:OrganizationKeyCoverageTitle, Common:OrganizationKeyCoverageUnchecked), for the portal and for each room of the list. The numbers SHALL be read again when the portal announces a change of the entries.

#### Scenario: Portal and rooms
- **WHEN** a recovery administrator opens the tab
- **THEN** the three numbers are shown for the portal and in each row of a room

#### Scenario: Everything prepared and checked
- **WHEN** no file is without an entry and none is unchecked
- **THEN** the numbers alone are shown, with 0 files not checked, and no text says that every file can be recovered: a check may have found entries that do not open their files

#### Scenario: Several announcements in a row
- **WHEN** ten announcements arrive within a second
- **THEN** the numbers are read again once

#### Scenario: Summary refused
- **WHEN** the request for the summary fails
- **THEN** the rest of the tab is shown, with Common:OrganizationKeyCoverageFailed in the place of the numbers

### Requirement: A member covers all files of their rooms from the tab

The system SHALL offer to a caller with a personal key the action Common:OrganizationKeyCoverAll next to the numbers while files without an entry are left. The dialog of the decision about existing files asks first: confirming it SHALL allow them and start the pass, with its progress, over the private rooms where the caller may create. The other rooms with files not prepared, archived ones apart, SHALL be named with Common:OrganizationKeyCoverOthers, and no request that writes SHALL name them.

#### Scenario: Started
- **WHEN** a recovery administrator with an unlocked personal key, who declined existing files before, confirms the action
- **THEN** the decision is recorded as allowed, the pass runs over their rooms and its progress is shown

#### Scenario: Not confirmed
- **WHEN** the caller closes or declines the dialog
- **THEN** the recorded decision stays as it was and no pass starts

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** the unlock dialog is shown first, and nothing is written without it

#### Scenario: Changed key waiting for its answer
- **WHEN** the recovery key of the portal is not the one the caller trusts
- **THEN** the dialog of the changed key is shown in the place of the question, and no pass starts

#### Scenario: Rooms of others
- **WHEN** rooms the caller cannot prepare have files not prepared
- **THEN** those that are not archived are named with their owners, and no request of the pass names them

#### Scenario: Pass runs in another tab
- **WHEN** another tab of the browser holds the pass
- **THEN** the action says that it runs already

### Requirement: The tab reminds to check the words

The system SHALL show Common:OrganizationKeyWordsReminder to recovery administrators when the settings name no time of a check, or one more than 180 days ago. A check that matches SHALL report the id of the key to the server and nothing of the words. The reminder SHALL block nothing.

#### Scenario: Never checked
- **WHEN** the settings carry no time of a check
- **THEN** the reminder is shown with the action Common:OrganizationKeyCheckSecret

#### Scenario: Checked
- **WHEN** the words match
- **THEN** the time is stored, and the reminder is gone without a reload

#### Scenario: Half a year later
- **WHEN** the last check was 181 days ago, and then 180
- **THEN** the reminder is shown for the first and not for the second

#### Scenario: Time not stored
- **WHEN** the request that stores the time fails
- **THEN** Common:OrganizationKeyCheckMatch is shown all the same, and the reminder stays

### Requirement: The tab says what a restored backup keeps

The system SHALL say in the tab, while the key is active, that a portal backup does not contain the keys of encrypted files, that after a restore from it nobody can open the encrypted files that existed before, and that access can be returned only for files added after the restore (Common:OrganizationKeyBackupText).

#### Scenario: Active key
- **WHEN** a recovery administrator opens the tab of an active key
- **THEN** the text is shown

#### Scenario: No key
- **WHEN** the portal has no recovery key
- **THEN** the text is not shown

### Requirement: A user asks for access to a file again

The system SHALL offer, for a file whose own entry does not open with the user's unlocked key, the action Common:RequestAccessAgain. Its dialog SHALL ask the user to check the other devices first and say that after the removal the file opens on none of them until access is given again. Only after the confirmation SHALL one request per file remove the user's own entry. It SHALL NOT be offered in an archived room or without an active recovery key.

#### Scenario: Confirmed
- **WHEN** the user confirms the dialog
- **THEN** the entry is removed, and the file is among those a recovery administrator can return to the user

#### Scenario: Not confirmed
- **WHEN** the user closes the dialog
- **THEN** no request is sent and the entry stays

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** the action is not offered

#### Scenario: Archived room
- **WHEN** the file is in an archived room
- **THEN** the action is not offered

#### Scenario: Refused
- **WHEN** the server refuses the removal
- **THEN** the file stays as it was and the refusal is shown

#### Scenario: Entry issued with a former key
- **WHEN** the own entry was issued with a former key, and the device holds no confirmed pin of that key or the words of that key may be known to others
- **THEN** the action is offered as for any own entry that does not open

#### Scenario: Another file after a refusal
- **WHEN** the user asks for access to another file after the portal refused one
- **THEN** the dialog explains the request and offers it, and says nothing of the refusal

#### Scenario: Nobody could give the key again
- **WHEN** the server refuses the removal with 409, because no other user and no recovery key holds the key of the file
- **THEN** the dialog says so with Common:RequestAccessAgainRefused and offers only to close it, and the file stays as it was

#### Scenario: Many such files
- **WHEN** more than five files of the open folder can be asked for
- **THEN** five are shown under Common:PrivateRoomReplacedKeyBarTitle, and Common:ShowMore shows the others

### Requirement: The change asks whether the words may be known to others
The system SHALL ask in the first step of the change for the reason: an ordinary change (Common:OrganizationKeyReplaceOrdinary) or words that may be known to others (Common:OrganizationKeyReplaceExposed), with neither chosen beforehand. The second SHALL say what it closes and what it does not change (Common:OrganizationKeyReplaceExposedText).

#### Scenario: Nothing chosen
- **WHEN** the step is opened
- **THEN** neither answer is chosen, and the step of the words is unavailable

#### Scenario: What the second answer says
- **WHEN** the step is opened
- **THEN** Common:OrganizationKeyReplaceExposedText says that returned files stay closed until they are returned again if their users have not opened them yet or cannot add files to the room, that the files keep their keys, that copies of the database made earlier still contain the entries and the former words open them, and that the choice cannot be taken back

#### Scenario: Ordinary change
- **WHEN** the caller chooses the ordinary change
- **THEN** the request carries no mark

#### Scenario: Words may be known
- **WHEN** the caller chooses the second answer and passes the steps
- **THEN** the request carries the mark, and the tab shows the people whose returned files are closed

#### Scenario: Panel closed
- **WHEN** the caller closes the panel at this step
- **THEN** no request is sent and no words are made

### Requirement: The tab shows an unfinished change and what is left
The system SHALL show to the portal owner and to recovery administrators, while entries of the former key are stored, a block (Common:OrganizationKeyChangeTitle) with the date of the change, the fingerprint of the former key, the number of files that rest on it only (Common:OrganizationKeyChangeLeft) and the action to carry them over. It SHALL offer neither to disable nor to change the key meanwhile and SHALL say why (Common:OrganizationKeyChangeBlocks).

#### Scenario: Files left
- **WHEN** files rest on the former key only
- **THEN** their number is shown for the portal and in the rows of the rooms that have such files

#### Scenario: No file left
- **WHEN** every file has an entry for the current key
- **THEN** the number is 0, the action to carry over is absent, and Common:OrganizationKeyChangeDeleteAdvice advises a check of the prepared files and then the deletion

#### Scenario: Recovery administrator
- **WHEN** a listed administrator who is not the owner opens the tab
- **THEN** the block says that the owner deletes the entries of the former key (Common:OrganizationKeyChangeOwnerDeletes)

#### Scenario: Number changes
- **WHEN** entries are written while the tab is open
- **THEN** the number is read again with the other numbers of the coverage

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** the block is not shown and nothing about the former key is requested

#### Scenario: No unfinished change
- **WHEN** no entry of a former key is stored
- **THEN** the block is absent

### Requirement: Files are carried over from the tab
The system SHALL open with the action Common:OrganizationKeyCarryOver a dialog that asks for the 24 words of the former key and then for those of the current key, each with the fingerprint of its key, and runs with the progress Common:OrganizationKeyCarryOverProgress, the block Common:RestoreAccessKeyInMemory and the action to stop. The first step SHALL say what to do when the former words are lost (Common:OrganizationKeyCarryOverLost).

#### Scenario: Both phrases entered
- **WHEN** the words of both keys are entered
- **THEN** the run starts and the words are not asked for again until it ends

#### Scenario: Words of another key
- **WHEN** a phrase belongs to another key than the one it is asked for
- **THEN** Common:OrganizationKeyCarryOverWrongFormerWords is shown at the step of the former words, Common:RestoreAccessWrongWords at that of the current ones, and no entry is requested

#### Scenario: Stopped
- **WHEN** the administrator stops the run or closes the dialog
- **THEN** no further request is sent, the block is gone, and the tab shows the number of files left

#### Scenario: Result
- **WHEN** a run ends
- **THEN** the numbers of files carried over, bad and not checked are shown, bad ones by their author, and the rooms not finished by their names

#### Scenario: Former words lost
- **WHEN** the administrator reads the first step
- **THEN** it says that members have to open the portal and trust the new key, and that archived rooms have to be restored first

#### Scenario: Result of a stopped run
- **WHEN** the administrator stops the run and the dialog stays open
- **THEN** Common:OrganizationKeyRunStopped is shown above the numbers

### Requirement: The portal owner deletes the entries of the former key
The system SHALL offer the action Common:OrganizationKeyFormerDelete to the portal owner alone while entries of the former key are stored. Its dialog SHALL name the number of files that rest on the former key only and lose their preparation, SHALL say when no full check of the current key was recorded since the change, SHALL name the number of files not checked and advise the check first, and SHALL ask for the password of the owner's account.

#### Scenario: Deleted
- **WHEN** the owner confirms with the right password
- **THEN** one request is sent, the block of the unfinished change is gone, and the actions to disable and to change the key are offered again

#### Scenario: Files left
- **WHEN** files rest on the former key only
- **THEN** Common:OrganizationKeyFormerDeleteLeft names their number before the password can be sent

#### Scenario: What the deletion does not reach
- **WHEN** the dialog is opened
- **THEN** Common:OrganizationKeyFormerDeleteText says that copies of the database made earlier still contain the entries and that the former words open them

#### Scenario: No check since the change
- **WHEN** no full check of the current key was recorded
- **THEN** Common:OrganizationKeyFormerDeleteUnchecked is shown, and the deletion is still possible

#### Scenario: Files not checked
- **WHEN** files have an entry for the current key that no finished check covers
- **THEN** Common:OrganizationKeyFormerDeleteUncheckedFiles names their number and advises the check before the password can be sent, and the deletion is still possible

#### Scenario: Password refused or blocked
- **WHEN** the server refuses the password or says that attempts are blocked
- **THEN** Common:OrganizationKeyPasswordRefused or Common:OrganizationKeyPasswordBlocked is shown and nothing is deleted

#### Scenario: Not confirmed
- **WHEN** the owner closes the dialog
- **THEN** no request is sent

### Requirement: The tab names the people whose returned files rest on a former key
The system SHALL show to the portal owner and to recovery administrators of a portal with an active key the active users who hold entries issued with a former key (Common:OrganizationKeyIssuedTitle), each with the number of files and the action Common:RestoreAccess, which opens the recovery of that user as the accounts list does. The section SHALL be absent when there is none, and nothing SHALL be requested on a portal whose settings name no former key.

#### Scenario: After an ordinary change
- **WHEN** users hold entries issued with the former key
- **THEN** they are listed with Common:OrganizationKeyIssuedText, which says that these files open on the devices that trusted the former key

#### Scenario: After a change with known words
- **WHEN** the words of the former key may be known to others
- **THEN** Common:OrganizationKeyIssuedClosedText says for the whole list that some of these files may be closed and that returned access opens them, since the list names no key for a file

#### Scenario: Recovery of one of them
- **WHEN** a recovery of a listed user ended
- **THEN** the list is read again

#### Scenario: Former key never issued anything
- **WHEN** no active user holds such an entry
- **THEN** the section is not shown

#### Scenario: Profile that could not be read
- **WHEN** the profile of a listed user was not read and Common:RestoreAccess is pressed
- **THEN** the profile is read again; the recovery opens with it, or the error is shown and the action stays available

#### Scenario: Another person chosen before the profile was read
- **WHEN** Common:RestoreAccess is pressed for one user, whose profile is still being read, and then for another
- **THEN** the recovery opens for the user pressed last; the late answer for the first one, a profile or an error, changes nothing, whether that recovery is open or closed by then

#### Scenario: Name that could not be read
- **WHEN** the profile of a listed user could not be read
- **THEN** Common:Unknown stands for the name, and Common:RestoreAccess stays available

### Requirement: The recovery of a user says when files may rest on the former key
The system SHALL show in the recovery of a user, next to the number of files that cannot be returned, Common:RestoreAccessFormerKey while a change of the key is unfinished: some of them may be prepared with the former key only and can be returned after they were carried over.

#### Scenario: Unfinished change
- **WHEN** the dialog names files that are not prepared while entries of the former key are stored
- **THEN** the text is shown

#### Scenario: No unfinished change
- **WHEN** no entry of a former key is stored
- **THEN** the text is not shown

### Requirement: The date of the recovery key is shown with its fingerprint
The system SHALL show the date the recovery key was created next to its fingerprint: under the label Common:KeyCreatedOn in the tab of the organization key, and as Common:RecoveryKeyCreatedOn in Keys management, in the change dialog and in the dialog about an issued file. In Keys management it SHALL say that both are to be compared with the administrator on a new device (Common:RecoveryKeyCompareOnNewDevice). It SHALL NOT present the date as a proof.

#### Scenario: User on a new device
- **WHEN** a user opens Keys management on a new device after a change of the key
- **THEN** the fingerprint and the date of the current key are shown with Common:RecoveryKeyCompareOnNewDevice

#### Scenario: Changed key
- **WHEN** the change dialog is shown
- **THEN** it names the date of the new key next to its fingerprint

#### Scenario: Server that names no date
- **WHEN** the files settings carry no date of the key
- **THEN** the fingerprint is shown without one

### Requirement: A dialog of the organization key with something to lose asks before it closes
The system SHALL ask for a confirmation, as the other key dialogs do, before Escape, the cross, a swipe or its own button closes a dialog of the organization key that shows words not registered yet, holds words typed, runs with a key in memory or shows bad entries that were not deleted. Without any of these it SHALL close at once, and so SHALL the Cancel button of an input with nothing but typed words.

#### Scenario: Words shown
- **WHEN** the caller presses Escape while the words of a new key are shown
- **THEN** the confirmation is shown, and the words stay when it is declined

#### Scenario: Run in progress
- **WHEN** the caller presses Escape during a check or while files are carried over
- **THEN** the run goes on until the confirmation is given

#### Scenario: Bad entries shown
- **WHEN** the caller closes a result that holds bad entries
- **THEN** the confirmation is shown

#### Scenario: Nothing to lose
- **WHEN** the caller closes the dialog before anything was typed or shown
- **THEN** it closes without a question

#### Scenario: Close button of a result with bad entries
- **WHEN** the caller presses Common:CloseButton under a result that holds bad entries
- **THEN** the confirmation is shown

#### Scenario: Cancel after the words of the former key
- **WHEN** the words of the former key were accepted and the caller presses Common:CancelButton while the current words are asked for
- **THEN** the confirmation is shown once, and the words of the former key stay accepted when it is declined

### Requirement: Keys management says what the recovery key means for the user
The system SHALL show in the block of the recovery key in Keys management (Common:RecoveryKeyBlockLimits) that whoever holds the words of the key can open every file prepared for recovery, earlier files included where the user or another member allowed it, that access returned through the portal is recorded in the audit trail and the record does not prevent it, and that disabling the key takes nothing back from those who opened a file with it.

#### Scenario: Portal with a recovery key
- **WHEN** a user opens Keys management on a portal with an active recovery key
- **THEN** Common:RecoveryKeyBlockLimits is shown in the block, whether or not the personal key is locked

#### Scenario: What the audit trail does not record
- **WHEN** Common:RecoveryKeyBlockLimits is shown
- **THEN** it says that the audit trail records while it is on, and that use of the words outside the portal is not recorded

#### Scenario: Portal without a recovery key
- **WHEN** a user opens Keys management on a portal without an active recovery key
- **THEN** the text MUST NOT be shown, and no request is sent to learn of the key

### Requirement: The dialog of disabling says what it does not take back
The system SHALL say in the dialog that disables the organization key (Common:OrganizationKeyDisableLimits) that files somebody has already opened with the key stay readable to them, because disabling does not change the keys of the files. The text about the deletion (Common:OrganizationKeyDisableText) SHALL say that copies of the database made before it still contain the stored keys.

#### Scenario: Dialog opened
- **WHEN** the portal owner or a recovery administrator opens the dialog of Common:OrganizationKeyDisable
- **THEN** Common:OrganizationKeyDisableLimits is shown before the field of the password

#### Scenario: Other dialogs of the key
- **WHEN** the dialog that enables the key again is opened
- **THEN** Common:OrganizationKeyDisableLimits is not shown

### Requirement: The tab of the organization key leads to the administrator guide
The system SHALL show in the tab of the organization key a link (Common:LearnMore) that opens the administrator guide in a new browser tab, to everybody the tab is shown to and in every state of the key, while the external resources of the portal name an address for it. Without that address it SHALL show no link, and SHALL NOT lead to another page in its place.

#### Scenario: Address configured
- **WHEN** the tab is opened on a portal whose external resources name the address of the guide
- **THEN** Common:LearnMore is shown and opens that address in a new browser tab

#### Scenario: Before the key is created
- **WHEN** the portal owner opens the tab of a portal without a recovery key
- **THEN** the link is shown, so that the guide can be read before the 24 words are

#### Scenario: Address not configured
- **WHEN** the external resources name no address of the guide
- **THEN** no link is shown

### Requirement: The tab says whose password confirms a change of the key
The system SHALL show to a portal owner or a recovery administrator whose account comes from SSO or LDAP, in the tab of the organization key, that changes of the key and of the list need the password of a workspace account, and who can make them when the user has none (Common:OrganizationKeyNoPassword). The answer to a refused password (Common:OrganizationKeyPasswordRefused, Common:OrganizationKeyPasswordWrong) SHALL say which password is meant, and SHALL NOT advise to set one in the profile.

#### Scenario: Owner who signs in through SSO
- **WHEN** the portal owner whose account comes from SSO opens the tab, with a key or without one
- **THEN** Common:OrganizationKeyNoPassword is shown

#### Scenario: Recovery administrator from LDAP
- **WHEN** a recovery administrator whose account comes from LDAP opens the tab
- **THEN** Common:OrganizationKeyNoPassword is shown, and the actions of the tab stay available

#### Scenario: Account with a password
- **WHEN** the account of the owner or of the recovery administrator comes from neither
- **THEN** the text is not shown

#### Scenario: Administrator who changes nothing
- **WHEN** another administrator, who only sees the tab, opens it
- **THEN** the text is not shown

### Requirement: The tab of the organization key stays open while the key changes elsewhere
The system SHALL keep an open tab of the organization key, with its open panel, while another administrator creates, changes, disables or deletes the key, also until the fingerprint of the new key is ready. The panel then closes with its own message, once, and the tab shows the key of the settings. Until that fingerprint is ready the tab SHALL offer no action to create a key. An administrator the list does not name keeps the tab while the portal has an active key.

#### Scenario: Panel of the creation open
- **WHEN** another administrator creates a key while the words are shown in the panel
- **THEN** Common:OrganizationKeyCreatedByOther is shown once, the panel closes, and the tab shows the fingerprint of that key

#### Scenario: Panel of the change open
- **WHEN** another administrator changes the key while the panel of the change is open
- **THEN** Common:OrganizationKeyStateChanged is shown once, the panel closes, and the tab shows the fingerprint of the new key

#### Scenario: Administrator outside the list with the tab open
- **WHEN** the key is changed while a DocSpace administrator the list does not name has the tab open
- **THEN** the tab stays open and shows the new fingerprint

#### Scenario: Administrator outside the list, no active key left
- **WHEN** the key is disabled or deleted while a DocSpace administrator the list does not name has the tab open
- **THEN** the first tab of the category is shown

#### Scenario: Key disabled or deleted, panel of the change open
- **WHEN** another administrator disables or deletes the key while the panel of the change is open
- **THEN** Common:OrganizationKeyStateChanged is shown once and the panel closes

#### Scenario: Changed key whose fingerprint is not ready
- **WHEN** another administrator changes the key while the panel of the change is open, and the fingerprint of the new key is not ready yet
- **THEN** the panel closes at once with Common:OrganizationKeyStateChanged

#### Scenario: Dialog open while the key is disabled
- **WHEN** another administrator disables, changes or deletes the key while a dialog of the tab runs an operation
- **THEN** the operation stops before its next write, the dialog stays open with its result, and the tab shows the key of the settings once the dialog is closed

### Requirement: The list of recovery administrators is changed as it is when it is saved
The system SHALL apply the one addition or removal the caller asked for to the list the tab holds at the moment the password is sent, not to the list at the moment of the choice, so that a change somebody else saved meanwhile stays. An addition the list has no room for any more SHALL NOT be sent, and Common:OrganizationKeyAdminsLimitReached SHALL say so.

#### Scenario: Colleague added while somebody else changes the list
- **WHEN** another administrator saves the list while the caller types the password for an addition
- **THEN** the request names the people of the saved list and the added colleague

#### Scenario: Colleague removed while somebody else changes the list
- **WHEN** another administrator adds a person while the caller types the password for a removal
- **THEN** the request names the added person and does not name the removed one

#### Scenario: No room left meanwhile
- **WHEN** the list has been filled while the caller types the password for an addition
- **THEN** no request is sent, the dialog closes, and Common:OrganizationKeyAdminsLimitReached is shown

### Requirement: A recovery key that is not accepted is reported with what to do
While the active recovery key is one the browser does not accept again (encryption-core, "A former key whose words may be known is not accepted again"), the system SHALL show Common:RecoveryKeyWithdrawnTitle and Common:RecoveryKeyWithdrawnText in the block above the file list of a private room and that text in Keys management, with no action to accept or review the key. The block SHALL NOT be shown while the personal key is locked. The SDK SHALL show nothing.

#### Scenario: Private room opened
- **WHEN** a user whose browser does not accept the recovery key opens a private room
- **THEN** the block says why and that the administrator has to replace the key, and it has no button

#### Scenario: Keys management
- **WHEN** the same user opens Keys management with the personal key unlocked
- **THEN** the text is shown with the recovery key, and Common:RecoveryKeyReview is not offered

#### Scenario: Coverage asked from the tab
- **WHEN** an administrator whose browser does not accept the key asks to cover all files of their rooms
- **THEN** the text is shown and no file is prepared

#### Scenario: Disabled key
- **WHEN** the key is disabled
- **THEN** the block is not shown

### Requirement: A dialog that sends the password stays until the answer
The system SHALL keep a dialog of the organization key that sent the password of the caller's account, or added a member or an owner to a room, open until the server has answered: the cross, Escape and the cancel action do nothing meanwhile. A refused password SHALL be announced, SHALL return the focus to its field, and SHALL be cleared once the user types again.

#### Scenario: Password dialog while the answer is awaited
- **WHEN** the administrator presses Escape, the cross or the cancel action before the server has answered
- **THEN** the dialog stays, and the answer is shown in it or closes it

#### Scenario: Refusal cleared
- **WHEN** the password was refused and the administrator types again
- **THEN** the text of the refusal and the mark of the field are gone

### Requirement: The dialogs of the organization key are named for a screen reader
Every dialog of the organization key SHALL be named by its title, the choice of a role by its label, and the menu of a row by the room or the person of that row. The progress of a check, of a carrying over and of a recovery SHALL be announced as it changes.

#### Scenario: Dialog opened
- **WHEN** a dialog of the organization key is opened
- **THEN** its accessible name is the title it shows

#### Scenario: Menus of two rows
- **WHEN** the tab lists two rooms or two recovery administrators
- **THEN** the buttons of their menus have different accessible names

#### Scenario: Room done
- **WHEN** a check, a carrying over or a recovery moves on
- **THEN** the changed progress is in a status region

### Requirement: The tab of the organization key says what failed
When the words of a new key cannot be made or typed words cannot be checked, the system SHALL show the error and SHALL NOT leave a dialog that cannot go on. A recovery administrator whose profile cannot be read SHALL be listed as Common:Unknown.

#### Scenario: Words not made
- **WHEN** the browser fails to make the words of a new key
- **THEN** an error is shown and the dialog closes

#### Scenario: Words not checked
- **WHEN** the check of typed words fails for another reason than the words
- **THEN** an error is shown, and the words are not called wrong

#### Scenario: Profile not read
- **WHEN** the profile of a listed administrator cannot be read
- **THEN** the row shows Common:Unknown and keeps its menu

### Requirement: The tab says why the preparation of files ended
When a run started with Common:OrganizationKeyCoverAll ends before every file it could prepare is prepared, the system SHALL say next to the action why, in a status region, and what the caller can do. The line SHALL be gone when the action is pressed again. A run stopped by a lock of the personal key SHALL NOT be told as a change of the organization key.

#### Scenario: File left
- **WHEN** the run reached the end, but a room could not be read or the server refused or did not store a file
- **THEN** Common:OrganizationKeyCoverPartly is shown

#### Scenario: Key of the organization changed
- **WHEN** the organization key changes during the run
- **THEN** Common:OrganizationKeyCoverKeyChanged is shown

#### Scenario: Permission withdrawn
- **WHEN** existing files are not allowed, or the record of the decision is not read, at the start of the run or since
- **THEN** Common:OrganizationKeyCoverNotAllowed is shown

#### Scenario: Write refused
- **WHEN** a batch write fails as a whole
- **THEN** Common:OrganizationKeyCoverNotStored is shown

#### Scenario: Browser without a lock shared by tabs
- **WHEN** the browser offers no such lock
- **THEN** Common:OrganizationKeyCoverNoBrowser is shown

#### Scenario: Personal key locked during the run
- **WHEN** the personal key is locked while the run goes on
- **THEN** Common:OrganizationKeyCoverLocked is shown until the key is unlocked, when the pass starts again by itself

### Requirement: Texts of the recovery key name what it does not reach
The system SHALL say in the texts about the recovery key what an action on the portal does not reach: copies of the database made earlier, use of the words outside the portal, the content of files that a check did not read, and files that existed before a restore from a backup. It SHALL name the audit trail as a record only while it is on. A text that lists who can read files SHALL name the people who have a link to them, on a portal with a recovery key and without one.

#### Scenario: Stored keys deleted
- **WHEN** the dialog that disables the key, or one that deletes the stored keys of a former or a disabled key, is opened
- **THEN** it says that copies of the database made before the deletion still contain them

#### Scenario: Readers listed
- **WHEN** a text that lists who can read the files is shown on a portal with a recovery key
- **THEN** it names the members, the people who have a link and the holder of the recovery key

#### Scenario: Readers listed without a recovery key
- **WHEN** a text that lists who can read the files is shown on a portal without a recovery key
- **THEN** it names the members, or the people the user invites, and the people who have a link

#### Scenario: Existing files declined
- **WHEN** the dialog about existing files is shown
- **THEN** it says before the answer that files of other members are included, that other members may prepare shared files, and that prepared files stay prepared

#### Scenario: Trust in a returned file asked
- **WHEN** the dialog that asks to trust the key of a returned file is shown
- **THEN** it says that files the user adds while the key is in use can be opened by its holder, whatever the answer is

#### Scenario: Prepared files checked
- **WHEN** the check of the prepared files ends
- **THEN** the number of good files is named as files whose stored key passed the check, not as files that can be recovered

### Requirement: The tab of the organization key follows the look of the key screens
The system SHALL show the organization key in its tab under a heading with a badge of its state, Common:Enabled on the green of the portal or Common:Disabled on the warning colour of the theme, and in a card with its date and fingerprint. The reminder of the words, the disabled key and the unfinished change SHALL be warning bars with an icon, and the action Common:OrganizationKeyDisable SHALL stand in a danger block of its own.

#### Scenario: Enabled key
- **WHEN** a recovery administrator opens the tab of an active key
- **THEN** the heading carries the badge Common:Enabled, the card holds the date and the fingerprint, and the danger block holds the action that disables the key

#### Scenario: Disabled key
- **WHEN** the owner or a recovery administrator opens the tab while the key is disabled
- **THEN** the heading carries the badge Common:Disabled, the state is told in a warning bar, and there is no danger block

#### Scenario: Unfinished change
- **WHEN** entries of a former key are stored
- **THEN** the change is told in a warning bar with its actions, and there is no danger block

#### Scenario: Portal without a key
- **WHEN** the owner or a recovery administrator opens the tab on a portal without a recovery key
- **THEN** there is neither the heading with a badge, nor a card, nor a danger block

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab of an active key
- **THEN** the heading with the badge and the card are shown, and no bar and no danger block

#### Scenario: Phone
- **WHEN** the tab is open on a phone
- **THEN** the date and the fingerprint stand under their labels, and nothing is cut or scrolled sideways

### Requirement: The recovery key is not mentioned where private rooms are not offered
The system SHALL, on a page where the Private section is not available, show no notice about the recovery key and start no pass over existing files. Both SHALL come with the next page on which the section is available.

#### Scenario: Frame whose host did not opt in
- **WHEN** a user with an unlocked personal key opens the client in a frame without the `privateRooms` property
- **THEN** no notice about the recovery key is shown and no pass starts

#### Scenario: App switched off
- **WHEN** the E2E rooms app is off on a standalone portal
- **THEN** no notice about the recovery key is shown and no pass starts
