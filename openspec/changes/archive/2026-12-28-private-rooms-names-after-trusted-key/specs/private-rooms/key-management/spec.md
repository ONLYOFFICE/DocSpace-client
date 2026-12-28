## MODIFIED Requirements

### Requirement: Recovery-key change dialog
The system SHALL show a dialog (Common:RecoveryKeyChangedTitle) when the recovery key differs from the user's pin and no record of a confirmed key settles it, with both fingerprints, Common:RecoveryKeyChangedWarning, Common:RecoveryKeyChangedVerify and the actions to trust or not. To a user who allowed existing files it SHALL say that trusting also covers them with the new key (Common:RecoveryKeyChangedCoversExisting). It SHALL request no user profile and SHALL NOT answer on the user's behalf.

#### Scenario: User who allowed existing files
- **WHEN** the dialog is shown to a user whose record holds the decision allowed
- **THEN** Common:RecoveryKeyChangedCoversExisting is shown, and trusting the key raises no further question

#### Scenario: User who did not allow existing files
- **WHEN** the dialog is shown to a user who declined or gave no decision
- **THEN** Common:RecoveryKeyChangedCoversExisting is not shown

#### Scenario: Former key known to the device
- **WHEN** the device holds the pin of the former key
- **THEN** the dialog also shows when that key was first and last seen

#### Scenario: Key replaced before
- **WHEN** the recovery key of the settings is one the device knew before the key it saw last
- **THEN** Common:RecoveryKeyChangedReturned says that the key was replaced before and names the date the device last saw it, also when the dialog is opened again from the block

#### Scenario: New key
- **WHEN** the device never saw the recovery key of the settings
- **THEN** Common:RecoveryKeyChangedReturned is not shown

#### Scenario: Changed key met
- **WHEN** a user with a pinned recovery key unlocks the personal key in the Private section after the portal's recovery key changed
- **THEN** the dialog is shown once for that key with both fingerprints

#### Scenario: Trusted
- **WHEN** the user trusts the new key
- **THEN** the dialog closes and the block about the change is removed

#### Scenario: Issued files in the open list
- **WHEN** the user trusts the new key, on this page or elsewhere, while the open list shows files the organization issued with it
- **THEN** the list shows the decrypted names of these files without a page reload

#### Scenario: Not trusted
- **WHEN** the user does not trust the new key, or closes the dialog
- **THEN** the dialog is not raised again on this page on its own, and the block about the change stays

#### Scenario: Peer dialog open
- **WHEN** the key-change dialog of a peer is open when the recovery key is found changed
- **THEN** the recovery-key dialog waits for the user's answer to the open one

#### Scenario: New key only seen elsewhere
- **WHEN** the user's record names the new key as seen for the first time on another device or in the SDK
- **THEN** the dialog is shown on this device all the same

#### Scenario: What trusting means
- **WHEN** the dialog is shown
- **THEN** Common:RecoveryKeyChangedWarning says that, once the key is trusted, files the user adds while it is in use can also be opened by whoever holds it
