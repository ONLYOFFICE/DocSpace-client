## MODIFIED Requirements

### Requirement: An issued file on a device without a confirmed pin is settled in one dialog
The system SHALL raise the dialog Common:RecoveryKeyIssuedFileTitle in the client when a file key issued by the organization is read on a device whose pin of the recovery key is missing or not confirmed and no record of the user settles it, with the fingerprint of the key of the settings, Common:RecoveryKeyIssuedFileConfirmText and the actions to trust or not. It SHALL NOT answer on the user's behalf, and SHALL NOT be raised for a changed key.

#### Scenario: Shown once
- **WHEN** a list with several issued files is opened on such a device
- **THEN** one dialog is shown

#### Scenario: Trusted
- **WHEN** the user presses Common:RecoveryKeyIssuedFileAccept
- **THEN** the dialog closes and the files open

#### Scenario: Not trusted
- **WHEN** the user presses Common:KeyChangedRefuse or closes the dialog
- **THEN** the files stay closed and the dialog is not raised again on this page on its own

#### Scenario: Asked again
- **WHEN** the user did not trust the key and then downloads such a file, or opens it and after that its room
- **THEN** the dialog is raised again, and trusting the key opens the files

#### Scenario: Over another dialog
- **WHEN** an unlock dialog or a key-change dialog is open
- **THEN** this dialog waits for it

#### Scenario: Device that saw the key before
- **WHEN** an issued file is read on a device that pinned the key at first sight and showed its notice
- **THEN** the dialog is shown all the same

#### Scenario: Changed key
- **WHEN** an issued file is read while a change of the recovery key waits for the user or was refused on this page
- **THEN** this dialog is not shown, and the change is offered by the change dialog only

#### Scenario: Answered in another tab
- **WHEN** the user trusts the key in another tab while the dialog is open
- **THEN** the dialog closes and the files open
