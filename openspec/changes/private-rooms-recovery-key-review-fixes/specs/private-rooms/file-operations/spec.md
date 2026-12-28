## MODIFIED Requirements

### Requirement: A private room names the files wrapped for a key the user no longer holds
The system SHALL show a notice (Common:PrivateRoomReplacedKeyBarTitle, Common:PrivateRoomReplacedKeyBarText with the number of files) above the file list of a private room, or of a folder inside one, while files wrapped for a key the user no longer holds are among the loaded items. The notice SHALL be shown on every visit and SHALL NOT be dismissible. It SHALL NOT be shown together with the locked-key block.

#### Scenario: Room of a user who replaced the key
- **WHEN** a user who replaced their key opens a private room whose six files are wrapped for the previous key
- **THEN** the notice is shown above the list and gives the number six

#### Scenario: Page reload
- **WHEN** that user reloads the page in the room
- **THEN** the notice is shown again

#### Scenario: Mixed room
- **WHEN** the room holds two files wrapped for the previous key and one wrapped for the current key
- **THEN** the notice gives the number two and the third file shows its decrypted name

#### Scenario: No such files
- **WHEN** every loaded file is wrapped for a key the user holds
- **THEN** the notice is not shown

#### Scenario: Key locked
- **WHEN** the user's key is locked and the locked-key block is shown
- **THEN** the notice is not shown until the key is unlocked

#### Scenario: Leaving the room
- **WHEN** the user moves from that room to a section that is not a private room
- **THEN** the notice is gone

#### Scenario: Key imported again
- **WHEN** the user deleted their key and imported the same key again from its export, so that the wraps of earlier files name a key id that the key list no longer holds
- **THEN** the notice is not shown and those files show their decrypted names

#### Scenario: Counted until the names are cleared
- **WHEN** a file was counted and its access entry changes while the page stays open
- **THEN** the file stays counted until returned access is announced, the key is locked, the user changes or the page is loaded again
