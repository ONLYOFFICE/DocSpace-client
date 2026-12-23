# Spec Delta

## ADDED Requirements

### Requirement: Editor of a linked file opened without its secret names the whole link
The editor SHALL show Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint, and no editor component, for an encrypted file whose address carries the key of an external link but not its secret, when the caller is not a member of the room. It SHALL NOT offer to create or unlock a key on that page. A member of the room, the owner included, SHALL keep the key flow of a member.

#### Scenario: Signed-in user without a key opens the file from Shared with me
- **WHEN** a signed-in user who is not a member of the room and has no key opens an encrypted file from Shared with me, at an address with the key of the link and without the part after the hash sign
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint, no dialog titled Common:EncryptedFileNoKeyTitle opens, and no editor component is mounted

#### Scenario: Signed-in user with a key opens the file without the secret
- **WHEN** a signed-in user who is not a member of the room and has a key opens the same address
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint instead of Common:EncryptedFileNoAccessYet

#### Scenario: Visitor without an account opens the file without the secret
- **WHEN** a visitor who is not signed in opens the same address while the session of the link is still open
- **THEN** the page shows Common:PrivateLinkOpenWholeHeader and Common:PrivateLinkOpenWholeHint instead of Common:SomethingWentWrong

#### Scenario: Member opens the file without the secret
- **WHEN** a member of the room, or its owner, opens an address with the key of a link and without the part after the hash sign
- **THEN** the key flow of a member runs with the member's own key, and the page shows the editor or the message of the state that flow ends in

#### Scenario: Whole address
- **WHEN** the address carries the key of the link and its secret
- **THEN** the file opens with the key of the link, as for any visitor of the link

### Requirement: The page of a linked file opened without its secret leads to Files
The page of a linked file opened without its secret SHALL offer a signed-in user who is not a guest the button Common:GoToSection, naming Common:Files, which opens the Files section of the portal. It SHALL NOT offer a button to a guest or to a visitor without an account.

#### Scenario: Signed-in user leaves the page
- **WHEN** a signed-in user who is not a guest presses the button on that page
- **THEN** the Files section of the portal opens

#### Scenario: Guest or visitor without an account
- **WHEN** the page is shown to a guest or to a visitor who is not signed in
- **THEN** it shows the header and the hint and no button

### Requirement: Pages in place of an encrypted file share the look of the visitor's page
The editor SHALL show each page it shows in place of an encrypted file as the page of a visitor of a link is shown: a full page on the background of the theme with the illustration, the header, the hint and the button of its state, and no portal logo. While keys load it SHALL show a loader, not a text. The form that asks for the password of a link SHALL show the portal logo above a framed form.

#### Scenario: State with a header and a hint
- **WHEN** the key flow ends in a state that has a hint, such as the request failed state
- **THEN** the page shows the illustration, the header, the hint under it and the button of the state, on the background of the theme

#### Scenario: Keys loading
- **WHEN** the key flow is loading or unlocking
- **THEN** the page shows a loader and no text

#### Scenario: Password of a link asked in the editor
- **WHEN** the editor asks a visitor for the password of a link
- **THEN** the portal logo is shown above a framed form with Common:PasswordRequired, the password field and the button Common:ContinueButton, and a refused password shows Common:PrivateLinkWrongPasswordOrAddress under the field

## MODIFIED Requirements

### Requirement: Editor not mounted until keys are ready
For an encrypted file, the editor SHALL NOT mount the document editor component until the key flow reports the ready state. It SHALL show a page of its own for each state the flow ends in, a header with a hint where one is given, with an action where the step can be repeated: Common:UnlockKey after a dismissed unlock, Common:TryAgain after a failed request and Common:GenerateNewKey for a user without a key.

#### Scenario: Keys loading
- **WHEN** the key flow is loading or unlocking
- **THEN** a loader is shown and the editor component is absent

#### Scenario: Key flow error
- **WHEN** the key flow ends in the error state
- **THEN** the page shows the text of Common:SomethingWentWrong and no editor component

#### Scenario: Unlock dismissed
- **WHEN** the key flow ends in the unlock-cancelled state
- **THEN** the page shows Common:PrivateRoomLockedBarTitle with Common:EncryptedFileUnlockToOpen, the button Common:UnlockKey and no editor component

#### Scenario: No access entry
- **WHEN** the key flow ends in the no-access state
- **THEN** the page shows Common:EncryptedFileNoAccessYet, no button and no editor component

#### Scenario: Wrapped for a key the user no longer holds
- **WHEN** the user's access entry of the file names a key that is not in the user's key list and the unlocked key does not open it
- **THEN** the page shows Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileKeyReplacedHint, no button and no editor component

#### Scenario: Issued with a former key the device does not accept
- **WHEN** the user's access entry was issued with a former organization key that is marked as possibly known to others or that this device did not confirm
- **THEN** the page shows Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileIssuedClosedHint, which sends the user to an administrator, no button and no editor component

#### Scenario: No key
- **WHEN** the key flow ends in the no-key state
- **THEN** a dialog titled Common:EncryptedFileNoKeyTitle shows Common:EncryptedFileNoKeyText with the actions Common:GenerateNewKey and Common:CloseButton, and no editor component is mounted

#### Scenario: Request failed
- **WHEN** the key flow ends in the load-failed state
- **THEN** the page shows Common:EncryptionKeysLoadFailedHeader with Common:EncryptionKeysLoadFailedHint, the button Common:TryAgain and no editor component

#### Scenario: Retry after a failed request
- **WHEN** the user presses Common:TryAgain and the repeated request succeeds
- **THEN** the key flow goes on from that step and the editor is mounted once it is ready, without a page reload

#### Scenario: Key imported again
- **WHEN** the user deleted their key and imported the same key again from its export, so that the wraps of earlier files name a key id that the key list no longer holds
- **THEN** the key flow reaches the ready state and the editor is mounted

### Requirement: Key setup from the editor leads back to the key flow
The system SHALL open key setup over the page of the editor when a user without a key presses Common:GenerateNewKey in the dialog of an encrypted file, and SHALL run the key flow of the file again once the key is registered, showing the state that flow ends in. When the dialog or key setup is closed without a key, the page SHALL show Common:EncryptionKeyMissingHeader with Common:EncryptionKeyMissingHint and no editor component. The dialog SHALL NOT offer Common:GenerateNewKey to a guest.

#### Scenario: Key created
- **WHEN** the user completes key setup opened from the dialog
- **THEN** the key flow runs again without a page reload, and the page shows the editor when the flow is ready or the message of the state it ends in, such as Common:EncryptedFileNoAccessYet

#### Scenario: Dialog closed
- **WHEN** the user presses Common:CloseButton in the dialog
- **THEN** the dialog closes, the page shows Common:EncryptionKeyMissingHeader with Common:EncryptionKeyMissingHint and no editor component is mounted

#### Scenario: Key setup closed before its last step
- **WHEN** the user opens key setup from the dialog and closes it before the last step
- **THEN** no key is registered and the page shows Common:EncryptionKeyMissingHeader with Common:EncryptionKeyMissingHint

#### Scenario: Guest
- **WHEN** a guest without a key opens an encrypted file
- **THEN** the page shows Common:EncryptionKeyMissingHeader with Common:EncryptionKeyMissingHint and no action that creates a key
