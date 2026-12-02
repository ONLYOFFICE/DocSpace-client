# Spec Delta

## ADDED Requirements

### Requirement: Key setup from the editor leads back to the key flow
The system SHALL open key setup over the page of the editor when a user without a key presses Common:GenerateNewKey in the dialog of an encrypted file, and SHALL run the key flow of the file again once the key is registered, showing the state that flow ends in. When the dialog or key setup is closed without a key, the page SHALL show Common:EncryptionKeysNotConfigured and no editor component. The dialog SHALL NOT offer Common:GenerateNewKey to a guest.

#### Scenario: Key created
- **WHEN** the user completes key setup opened from the dialog
- **THEN** the key flow runs again without a page reload, and the page shows the editor when the flow is ready or the message of the state it ends in, such as Common:EncryptedFileNoAccessYet

#### Scenario: Dialog closed
- **WHEN** the user presses Common:CloseButton in the dialog
- **THEN** the dialog closes, the page shows Common:EncryptionKeysNotConfigured and no editor component is mounted

#### Scenario: Key setup closed before its last step
- **WHEN** the user opens key setup from the dialog and closes it before the last step
- **THEN** no key is registered and the page shows Common:EncryptionKeysNotConfigured

#### Scenario: Guest
- **WHEN** a guest without a key opens an encrypted file
- **THEN** the page shows Common:EncryptionKeysNotConfigured and no action that creates a key

## MODIFIED Requirements

### Requirement: Editor not mounted until keys are ready
For an encrypted file, the editor SHALL NOT mount the document editor component until the key flow reports the ready state. It SHALL show a message of its own for each state the flow ends in, with an action where the step can be repeated: Common:UnlockKey after a dismissed unlock, Common:TryAgain after a failed request and Common:GenerateNewKey for a user without a key.

#### Scenario: Keys loading
- **WHEN** the key flow is loading or unlocking
- **THEN** a loading state is shown and the editor component is absent

#### Scenario: Key flow error
- **WHEN** the key flow ends in the error state
- **THEN** the page shows the text of Common:SomethingWentWrong and no editor component

#### Scenario: Unlock dismissed
- **WHEN** the key flow ends in the unlock-cancelled state
- **THEN** the page shows Common:EncryptedFileUnlockToOpen with the button Common:UnlockKey and no editor component

#### Scenario: No access entry
- **WHEN** the key flow ends in the no-access state
- **THEN** the page shows Common:EncryptedFileNoAccessYet, no button and no editor component

#### Scenario: Wrapped for a key the user no longer holds
- **WHEN** the user's access entry of the file names a key that is not in the user's key list and the unlocked key does not open it
- **THEN** the page shows Common:EncryptedFileKeyReplaced, no button and no editor component

#### Scenario: No key
- **WHEN** the key flow ends in the no-key state
- **THEN** a dialog titled Common:EncryptedFileNoKeyTitle shows Common:EncryptedFileNoKeyText with the actions Common:GenerateNewKey and Common:CloseButton, and no editor component is mounted

#### Scenario: Request failed
- **WHEN** the key flow ends in the load-failed state
- **THEN** the page shows Common:EncryptionKeysLoadFailed with the button Common:TryAgain and no editor component

#### Scenario: Retry after a failed request
- **WHEN** the user presses Common:TryAgain and the repeated request succeeds
- **THEN** the key flow goes on from that step and the editor is mounted once it is ready, without a page reload

#### Scenario: Key imported again
- **WHEN** the user deleted their key and imported the same key again from its export, so that the wraps of earlier files name a key id that the key list no longer holds
- **THEN** the key flow reaches the ready state and the editor is mounted
