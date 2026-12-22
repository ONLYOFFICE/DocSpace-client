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

#### Scenario: Issued with a former key the device does not accept
- **WHEN** the user's access entry was issued with a former organization key that is marked as possibly known to others or that this device did not confirm
- **THEN** the page shows Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileIssuedClosedHint, which sends the user to an administrator, no button and no editor component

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
