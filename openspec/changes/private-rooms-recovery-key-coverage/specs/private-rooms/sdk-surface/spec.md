# Spec Delta

## ADDED Requirements

### Requirement: SDK shows nothing about the recovery key
The SDK SHALL NOT show a notice, a dialog, a block or any text about the recovery key of the portal, with or without a key on the portal, and SHALL NOT offer a way to answer a question about it: the first-sight notice, the decision about existing files and the acceptance of a changed key belong to the client.

#### Scenario: First sight in the SDK
- **WHEN** a user whose browser has no pin and no record meets the recovery key in the SDK
- **THEN** the key is pinned with no notice, and the record says that the notice was not shown

#### Scenario: Changed key met in the SDK
- **WHEN** the recovery key differs from the user's pin and no record settles it
- **THEN** the SDK shows no dialog and no block

#### Scenario: SDK on a portal without a recovery key
- **WHEN** the private pages of the SDK are opened on a portal without a recovery key
- **THEN** the requests, dialogs and texts are those before this change

### Requirement: SDK writes the entry for a trusted recovery key without an interface
The SDK SHALL take the recovery key from the files settings its private pages are rendered with, SHALL decide trust on the same pin and the same record as the client, and SHALL add the entry for a trusted recovery key on upload, creation and copy. While a changed key waits for the user it SHALL write no entry for that key, until the user accepted the change in the client.

#### Scenario: Upload in the SDK with a trusted recovery key
- **WHEN** a member uploads a file through the SDK on a portal whose recovery key that user's browser trusts
- **THEN** the file gets one entry for the recovery key, as in the client

#### Scenario: Upload in the SDK while a change waits
- **WHEN** a member uploads a file through the SDK while a changed recovery key is not accepted
- **THEN** the upload succeeds and no entry for the recovery key is written

#### Scenario: Change accepted in the client
- **WHEN** the user accepted the changed key in the client and the SDK reads the record written there
- **THEN** the SDK trusts the new key and the next upload writes an entry for it

### Requirement: SDK covers existing files of the open room only
The SDK SHALL run the pass over existing files for the private room that is open, when the user may create in it and the room is not archived, and only when the record says that the user allowed existing files in the client. It SHALL NOT list or cover the user's other private rooms, and SHALL share the lock of the pass with the tabs of the client.

#### Scenario: Room opened in the SDK
- **WHEN** a user who allowed existing files in the client opens a private room in the SDK with an unlocked key
- **THEN** the files of that room without an entry for the recovery key are covered, and no request of the pass names another room

#### Scenario: No decision or declined
- **WHEN** the record holds no decision, or the user declined
- **THEN** the SDK requests no report and writes nothing for existing files

#### Scenario: Archived room in the SDK
- **WHEN** the user opens an archived private room in the SDK
- **THEN** no request of the pass names that room

#### Scenario: Room list of the SDK
- **WHEN** the same user opens the list of private rooms in the SDK
- **THEN** no pass runs

#### Scenario: Client tab runs the pass
- **WHEN** a tab of the client holds the lock of the pass
- **THEN** the SDK sends no request of the pass
