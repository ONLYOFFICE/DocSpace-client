## MODIFIED Requirements

### Requirement: A visitor opens an external link without an account
The system SHALL open the address of an external link of a private item for a visitor who is not signed in: it asks for the password when the link has one, decrypts in the page and shows the item under its real name. An image, a video or a sound file SHALL open in the media viewer of the portal, decrypted in the page with the key of the link, and the viewer SHALL move between the images and videos of the open folder. It SHALL NOT upload, store or send anywhere the decrypted content or the secret of the address.

#### Scenario: Link to a file
- **WHEN** a visitor opens a valid link to an encrypted file
- **THEN** the file is shown under its decrypted name, with the icon of its format, a download of the decrypted file, the media viewer for an image, a video or a sound file and the editor for a document

#### Scenario: Link to a folder or a room
- **WHEN** a visitor opens a valid link to a folder or a private room
- **THEN** its files and folders are listed under their decrypted names

#### Scenario: Image opened through a link
- **WHEN** a visitor opens an image of a linked folder
- **THEN** the media viewer of the portal shows it decrypted under its real name, with the next and the previous image or video of the folder, a download of the decrypted file and a close button, and nothing of it is shown inside the list

#### Scenario: File the link has no key for
- **WHEN** a listed file has no wrap for the link yet
- **THEN** the file is shown as not available yet and cannot be opened

#### Scenario: Revoked or expired link
- **WHEN** a visitor opens a link that was revoked or whose end date has passed
- **THEN** the page says the link no longer works and nothing is decrypted

#### Scenario: Member of the room opens a link
- **WHEN** a signed-in member of the room opens a link of the room, of a folder or of a file in it
- **THEN** no password is asked and the member is taken to the room, to the folder, or to the folder that holds the file, where the item opens with the member's own key

#### Scenario: Decryption fails
- **WHEN** the download or the preview of a file cannot be decrypted, or its request fails
- **THEN** the page shows Common:PrivateLinkDecryptFailed and the file can be tried again

#### Scenario: Folder left while it loads
- **WHEN** the visitor opens another folder before the listing of the previous one arrives
- **THEN** only the listing of the folder now open is shown

### Requirement: Create new file in a private room
The system SHALL allow creating only docx, xlsx, pptx and pdf files inside a private room, each produced and encrypted on the client, and SHALL hide the create entries when the user has no encryption key. When the user's key is locked, a create action SHALL ask for the unlock in the page it started from before the name dialog, so that the editor tab opens on the user's Create and no empty tab waits for the unlock. Creation errors SHALL be reported through localized messages.

#### Scenario: Create document with keys
- **WHEN** a user with keys chooses "New document" in a private room
- **THEN** an encrypted empty document is created and listed

#### Scenario: Key locked
- **WHEN** a user whose key is locked chooses "New document" in a private room
- **THEN** the unlock dialog is shown in the same page before the name dialog, no tab is opened yet, and after the unlock the name dialog is shown and Create opens one editor tab

#### Scenario: Unlock declined
- **WHEN** a user whose key is locked chooses "New document" in a private room and cancels the unlock dialog
- **THEN** no name dialog is shown, no tab is opened and no file is created

#### Scenario: Unsupported extension requested
- **WHEN** a create request for any other extension reaches the private-room creation path
- **THEN** the request is rejected and Common:PrivateRoomCreateNotSupported is shown with the extension

#### Scenario: No keys
- **WHEN** the user has no encryption key
- **THEN** the "+ New" menu, the empty-view tiles, the quick-action tiles and the create hotkeys offer no file creation, only folder creation and upload
