# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Files that need conversion cannot be opened`
- TO: `### Requirement: Only formats the editor opens encrypted are opened`

## MODIFIED Requirements

### Requirement: Only formats the editor opens encrypted are opened
The system SHALL open an encrypted file in the editor only when the files settings list its extension among the formats the editor opens encrypted and the format requires no server conversion. For any other encrypted file that would open in the editor, view, preview and edit entries SHALL be absent, and an open action SHALL show Common:PrivateRoomConvertNotSupported for a format that requires conversion and Common:PrivateRoomFormatNotSupported otherwise; nothing SHALL open. Download and the media viewer are not affected.

#### Scenario: Legacy format in a private room
- **WHEN** the user double-clicks an encrypted file that must be converted before viewing
- **THEN** Common:PrivateRoomConvertNotSupported is shown and nothing opens

#### Scenario: Format outside the list that needs no conversion
- **WHEN** the user double-clicks an encrypted file whose format needs no conversion and is not among the formats the editor opens encrypted
- **THEN** Common:PrivateRoomFormatNotSupported is shown, and neither the editor nor the conversion dialog opens

#### Scenario: Menu of a file of a format outside the list
- **WHEN** the user opens the context menu of such a file
- **THEN** no view, preview or edit entry is shown, and both downloads are offered

#### Scenario: Format of the list
- **WHEN** the user opens an encrypted file whose format is in the list and needs no conversion
- **THEN** the editor opens as before

#### Scenario: Open action that does not come from the list of files
- **WHEN** an encrypted file of a format outside the list is opened from the media viewer, from a link of the file or after another action that leads to the editor
- **THEN** the same message is shown and no editor page is opened

#### Scenario: Image in a private room
- **WHEN** the user opens an encrypted image, video or sound file
- **THEN** the media viewer opens it as before

## ADDED Requirements

### Requirement: A visitor is offered the editor only for a format it opens encrypted
The system SHALL offer a visitor of an external link the preview of a document in the editor only when the files settings list its extension among the formats the editor opens encrypted and the format requires no conversion. For any other document the page SHALL offer the download only. While the files settings are not read, the page SHALL NOT offer the editor.

#### Scenario: Supported document
- **WHEN** a visitor opens the menu of a linked file of a format of the list
- **THEN** the preview in the editor and the download are offered

#### Scenario: Document of another format
- **WHEN** a visitor clicks a linked file whose format needs conversion or is outside the list
- **THEN** the file is downloaded decrypted and no editor page opens

#### Scenario: Settings not read
- **WHEN** the read of the files settings fails on the visitor's page
- **THEN** no file is offered the editor, and the download works

### Requirement: The visitor's page shows dates in the time zone of the browser
The system SHALL show the dates of the items on the page of an external link of a private item in the time zone of the visitor's browser, whatever time zone the portal is set to.

#### Scenario: Portal in another time zone
- **WHEN** a visitor whose browser is in a time zone other than the portal's opens a linked folder
- **THEN** the date of each item is the moment of its last change in the browser's time zone

### Requirement: A refused proof of a link with a password names both causes
The system SHALL show Common:PrivateLinkWrongPasswordOrAddress when the server refuses the proof of a link that asks for a password, since the page cannot tell a wrong password from a changed address. It SHALL keep the password field so the visitor can try again, and SHALL NOT say that the password alone is wrong.

#### Scenario: Wrong password
- **WHEN** a visitor enters a wrong password for a link
- **THEN** Common:PrivateLinkWrongPasswordOrAddress is shown under the field and the field stays

#### Scenario: Address with a changed part after the hash sign
- **WHEN** a visitor opens an address whose part after the hash sign has the right form and another value, and enters the right password
- **THEN** the same message is shown, not Common:IncorrectPassword

### Requirement: The search field of a private room names its reach
The system SHALL show Files:SearchInOpenFolder as the placeholder of the search field while a private room or a folder inside one is open, active or archived, and Common:Search everywhere else.

#### Scenario: Folder of a private room
- **WHEN** a folder of a private room is open
- **THEN** the search field shows Files:SearchInOpenFolder

#### Scenario: Room that is not private
- **WHEN** a room that is not private is open
- **THEN** the search field shows Common:Search

### Requirement: A copy or a duplicate of an encrypted file is not reported as an upload
The system SHALL report the end of a copy or a duplicate of encrypted files, into the same private room or another one, with Common:FileCopiedCount, and the end of a move of encrypted files out of a private room with Common:FileMovedCount. It SHALL NOT show Common:ItemsSuccessfullyUploaded for them.

#### Scenario: Duplicate
- **WHEN** the user duplicates an encrypted file and the copy is stored
- **THEN** Common:FileCopiedCount is shown with the count 1, and no text about uploaded elements is shown

#### Scenario: Copy of several files
- **WHEN** the user copies two encrypted files into a folder of the room and both are stored
- **THEN** Common:FileCopiedCount is shown with the count 2

#### Scenario: Files moved out of a private room
- **WHEN** the user moves two encrypted files out of a private room and both are stored
- **THEN** Common:FileMovedCount is shown with the count 2

#### Scenario: Upload from the device
- **WHEN** the user uploads a file from the device into a private room
- **THEN** Common:ItemsSuccessfullyUploaded is shown as before
