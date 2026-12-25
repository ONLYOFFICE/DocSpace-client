# Spec Delta

## ADDED Requirements

### Requirement: The SDK follows the state of the recovery key while a room is open
The SDK SHALL read the files settings again when the server names the id of the recovery key among the recipients it skipped in a file-key write, as the client does. The pass over existing files of the open room SHALL start anew when the key is trusted again after it was disabled. Nothing SHALL be shown for either.

#### Scenario: Key id among the skipped in the SDK
- **WHEN** a file-key write of the SDK answers with the id of the recovery key among the skipped recipients
- **THEN** the files settings are read again, and trust is decided on the key they carry

#### Scenario: Key disabled and enabled again
- **WHEN** the recovery key is disabled and then enabled while a room is open in the SDK and the user allowed existing files
- **THEN** the pass runs over the room once more

## MODIFIED Requirements

### Requirement: Private room dialog explains the room
The SDK SHALL show Common:PrivateRoomPanelDescription under Common:PrivateRoomTitle in the private block of its create and edit room dialog, the text the client shows there. It SHALL NOT show a help link in that block.

#### Scenario: Creating a private room
- **WHEN** the SDK's create dialog of a private room is open
- **THEN** the private block shows Common:PrivateRoomTitle and Common:PrivateRoomPanelDescription and no link

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry a recovery key, active or disabled
- **THEN** Common:PrivateRoomPanelDescriptionWithRecoveryKey is shown in the place of Common:PrivateRoomPanelDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no recovery key
- **THEN** Common:PrivateRoomPanelDescription is shown
