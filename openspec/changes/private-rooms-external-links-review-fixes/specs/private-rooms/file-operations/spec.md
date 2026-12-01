## MODIFIED Requirements

### Requirement: A visitor opens an external link without an account
The system SHALL open the address of an external link of a private item for a visitor who is not signed in: it asks for the password when the link has one, decrypts in the page and shows the item under its real name. It SHALL NOT upload, store or send anywhere the decrypted content or the secret of the address.

#### Scenario: Link to a file
- **WHEN** a visitor opens a valid link to an encrypted file
- **THEN** the file is shown under its decrypted name, with a preview where the browser can show it and a download of the decrypted file

#### Scenario: Link to a folder or a room
- **WHEN** a visitor opens a valid link to a folder or a private room
- **THEN** its files and folders are listed under their decrypted names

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
