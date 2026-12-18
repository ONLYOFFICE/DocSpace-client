# Spec Delta

## MODIFIED Requirements

### Requirement: Mixed and folder downloads refused
The SDK SHALL refuse a download that mixes encrypted and non-encrypted items with Common:PrivateRoomMixedDownloadNotSupported, and SHALL refuse a download of a selection that holds a folder inside a private room with Common:PrivateRoomFolderDownloadNotSupported before any request. It SHALL NOT offer the download entry for a folder inside a private room in its row menu or in the header menu, and SHALL NOT offer the download of a private room. Download without decryption is not affected.

#### Scenario: Mixed selection
- **WHEN** the selection contains encrypted and non-encrypted items
- **THEN** an error toast with Common:PrivateRoomMixedDownloadNotSupported is shown and nothing is downloaded

#### Scenario: Folder in a private room
- **WHEN** the user opens the row menu of a folder of a private room, or the header menu while that folder is open
- **THEN** no download entry is offered, and download without decryption is

#### Scenario: Selection holding a folder
- **WHEN** the user downloads a selection that holds a folder of a private room
- **THEN** an error toast with Common:PrivateRoomFolderDownloadNotSupported is shown and no archive is requested from the server

#### Scenario: Private room in the list
- **WHEN** the user opens the context menu of a private room in the private rooms list or archive
- **THEN** no download entry is offered

## ADDED Requirements

### Requirement: SDK opens only formats the editor opens encrypted
The SDK SHALL open an encrypted file in the editor only when the files settings list its extension among the formats the editor opens encrypted and the format requires no conversion, as the client does. For another format that needs no conversion it SHALL show Common:PrivateRoomFormatNotSupported on a double click, the Enter key or any other open action, SHALL open neither the editor nor the conversion dialog, and SHALL offer no open or preview entry in the menus.

#### Scenario: Format outside the list opened
- **WHEN** the user double-clicks, or presses Enter on, an encrypted file whose format needs no conversion and is outside the list
- **THEN** Common:PrivateRoomFormatNotSupported is shown and no editor opens

#### Scenario: Menu of a file of a format outside the list
- **WHEN** the user opens the menu of such a file
- **THEN** no open or preview entry is shown

#### Scenario: Format of the list
- **WHEN** the user opens an encrypted file of a format of the list while the Document Server can open encrypted files
- **THEN** the editor opens as before

### Requirement: SDK offers no editing entry for an encrypted file
The SDK SHALL NOT offer an edit entry for an encrypted file in its menus, whatever rights the file reports; it offers the preview, which opens the file in the editor. This is a limit of the SDK: the client offers the edit entry.

#### Scenario: Document the user may edit
- **WHEN** a user who may edit an encrypted text document opens its menu in the SDK
- **THEN** the preview entry is shown and no edit entry is
