## MODIFIED Requirements

### Requirement: The question that closes key setup names key setup
The system SHALL title the confirmation asked when key setup is closed with Common:KeySetupDiscardTitle and SHALL label its confirming action Common:KeySetupDiscardConfirm. The other key dialogs SHALL keep Common:UnsavedChanges and SHALL label the confirming action Common:CloseButton.

#### Scenario: Closed on the recovery phrase step
- **WHEN** the user closes key setup while the recovery phrase is shown
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle, carries Common:KeySetupDiscardRecovery and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Closed on the passphrase step with typed input
- **WHEN** the user closes key setup on the passphrase step after typing
- **THEN** the confirmation is titled Common:KeySetupDiscardTitle and is confirmed with Common:KeySetupDiscardConfirm

#### Scenario: Passphrase change dialog
- **WHEN** the user closes the passphrase change dialog after typing
- **THEN** the confirmation is titled Common:UnsavedChanges and is confirmed with Common:CloseButton
