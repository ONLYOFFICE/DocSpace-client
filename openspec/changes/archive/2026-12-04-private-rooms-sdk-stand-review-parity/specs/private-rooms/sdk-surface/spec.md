# Spec Delta

## ADDED Requirements

### Requirement: SDK marks a member without a key in the members list
The SDK SHALL mark with Common:NoKey, in the members list of a private room, each member who is a user and for whom the room's key list holds no key, with Common:NoEncryptionKeyMarkHint as the description of the mark, as the client does. The mark SHALL be a text, not colour alone. The SDK SHALL NOT mark anybody before the key list has arrived, or when its read fails, and SHALL NOT show the mark on a row that shows pending access.

#### Scenario: Member who reset the key
- **WHEN** a member of a private room has reset the key and created no new one, and another member opens the members list in the SDK
- **THEN** the row of that member carries Common:NoKey

#### Scenario: Member with a key
- **WHEN** the key list holds a key of a member
- **THEN** the row carries no mark

#### Scenario: Key list not read
- **WHEN** the read of the room's key list fails or has not arrived
- **THEN** no row is marked and no error is shown

#### Scenario: Entry of a link in the key list
- **WHEN** the key list holds an entry of an external link and no key of a member
- **THEN** the member is marked, since the entry of a link is no key of a member

### Requirement: SDK reports a copy of encrypted files as a copy
The SDK SHALL report the end of a copy or a duplicate of encrypted files with Common:FileCopiedCount and the number of files stored, whether the copy stays in a private room or leaves it. It SHALL NOT show Common:ItemsSuccessfullyUploaded for a copy, and SHALL show no report of success when no file was stored.

#### Scenario: Duplicate in a private room
- **WHEN** the user duplicates an encrypted file in the SDK and the copy is stored
- **THEN** Common:FileCopiedCount is shown with the count 1

#### Scenario: Copy out of a private room
- **WHEN** the user copies two encrypted files of a private room into a folder that is not private and both are stored
- **THEN** Common:FileCopiedCount is shown with the count 2, and no text about uploaded elements is shown

#### Scenario: One file of several fails
- **WHEN** the user copies two encrypted files within a private room and one of them cannot be stored
- **THEN** Common:FileCopiedCount is shown with the count 1 and Common:EncryptedCopyFailed names the other file

#### Scenario: Nothing stored
- **WHEN** the copy of the only file fails or the user cancels it in the name-clash dialog
- **THEN** no report of success is shown

#### Scenario: Upload from the device
- **WHEN** the user uploads a file from the device in the SDK
- **THEN** Common:ItemsSuccessfullyUploaded is shown as before
