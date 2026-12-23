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
