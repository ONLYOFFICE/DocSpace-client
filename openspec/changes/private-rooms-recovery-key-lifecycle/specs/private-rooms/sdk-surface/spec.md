## ADDED Requirements

### Requirement: A user of the SDK asks for access to a file again

The SDK SHALL offer for a file whose own entry does not open the action Common:RequestAccessAgain and its dialog as the client does, by the same rules, and SHALL send no request that removes an entry without the confirmation.

#### Scenario: Confirmed in the SDK
- **WHEN** the user confirms the dialog in the SDK
- **THEN** one request removes the user's own entry of that file

#### Scenario: Not confirmed in the SDK
- **WHEN** the user closes the dialog
- **THEN** no request is sent

## MODIFIED Requirements

### Requirement: SDK shows nothing about the recovery key

The SDK SHALL NOT show a notice, a dialog or a block about the recovery key of the portal, and SHALL NOT offer a way to answer a question about it: the notice, the decision about existing files, the acceptance of a changed key and the trust of an issued file belong to the client. It SHALL open a file key issued by the organization by the device's confirmed pin only and SHALL NOT replace or remove an entry of the user unasked. Its one text change is the second wording of texts it already shows.

#### Scenario: First sight in the SDK
- **WHEN** a user whose browser has no pin and no record meets the recovery key in the SDK
- **THEN** the key is pinned with no notice, and the record says that the notice was not shown and that the key was seen for the first time

#### Scenario: Changed key met in the SDK
- **WHEN** the recovery key differs from the user's pin and no record of a confirmed key settles it
- **THEN** the SDK shows no dialog and no block

#### Scenario: Existing text in the SDK with a recovery key
- **WHEN** the SDK shows Common:PrivateRoomDescription, Common:PrivateRoomDisclosureTitle, Common:PrivateRoomDisclosureBody, Common:PrivateRoomPanelDescription, Common:GhostStateDetected or another text that has a second wording, on a portal whose page settings carry an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: SDK on a portal without a recovery key
- **WHEN** the private pages of the SDK are opened on a portal without a recovery key
- **THEN** the requests, dialogs and texts are those before this change

#### Scenario: Issued file on a pinned device
- **WHEN** the SDK reads a file whose entry was issued with the recovery key the device pinned and the user confirmed, on this device or through the user's record
- **THEN** the file opens, no entry is written for the user, and no notice about returned access is shown

#### Scenario: Issued file on a device without a pin
- **WHEN** the SDK reads such a file on a device that holds no pin of the recovery key and whose user has no record that names the key
- **THEN** the file does not open and no dialog about the recovery key is shown

#### Scenario: Issued file on a device that only saw the key
- **WHEN** the SDK reads such a file on a device that pinned the key at first sight, with no record of a confirmed key
- **THEN** the file does not open, no dialog is shown, and the key stays trusted for new files

#### Scenario: Own entry that does not open in the SDK
- **WHEN** the SDK reads a file whose own entry of the user does not open
- **THEN** no request removes the entry

#### Scenario: Portal settings of the organization key
- **WHEN** the SDK is embedded by a host on a portal with a recovery key
- **THEN** it offers no list of recovery administrators, no list of the rooms of the portal and no check of the files prepared for recovery

#### Scenario: Key disabled while the SDK is open
- **WHEN** the recovery key is disabled while a room is open in the SDK
- **THEN** files uploaded from then on get no entry for the key, the pass stops, issued files the user confirmed go on opening, and nothing is shown
