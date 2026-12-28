## MODIFIED Requirements

### Requirement: An issued file key waits for a confirmed pin of the recovery key

The system SHALL, on a device that holds no confirmed pin of the recovery key that issued it, open a file key issued by the organization only after the trust was confirmed: by the user's own pin record that opens, names the key of the settings and has the origin confirmed, or by the user's confirmation in a dialog that shows the fingerprint of that key. Without either the file SHALL NOT open. The dialog SHALL be raised by the client only.

#### Scenario: Own record names the key
- **WHEN** the device has no confirmed pin and the user's record opens, names the recovery key of the settings and has the origin confirmed
- **THEN** the key is pinned as confirmed and the file opens with no dialog

#### Scenario: Own record of a key seen for the first time
- **WHEN** the user's record opens and names the recovery key of the settings with the origin seen for the first time
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: No record
- **WHEN** the device has no pin and no record opens
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: Pinned at first sight on this device
- **WHEN** the device pinned the key of the settings at first sight and reads an issued file key
- **THEN** the dialog with the fingerprint is shown, and new files go on getting an entry for the key whatever the answer

#### Scenario: Confirmed
- **WHEN** the user trusts the key in that dialog
- **THEN** the key is pinned, the device and the record name the origin confirmed, and the file opens

#### Scenario: Not confirmed
- **WHEN** the user does not trust the key or closes the dialog
- **THEN** the file does not open, the origin stays as it was, and the page does not ask again on its own

#### Scenario: Asked again after the user's own action
- **WHEN** the user did not trust the key and then opens, downloads, copies or moves an encrypted file on the same page
- **THEN** the next read of an issued file key shows the dialog again, one time for that action

#### Scenario: Several files at once
- **WHEN** several issued files are read while the dialog is open
- **THEN** one dialog is shown, and its answer settles all of them

#### Scenario: Disabled key
- **WHEN** the recovery key of the settings is disabled and an issued file is read on a device without a confirmed pin
- **THEN** the same dialog is shown, and trusting the key opens the file and writes no entry for the key

#### Scenario: Confirmed in another tab
- **WHEN** the user confirms the key in another tab or on another device while the dialog is open
- **THEN** the dialog closes, the file opens, and this page writes no second record
