# Spec Delta

## MODIFIED Requirements

### Requirement: Recover with the recovery phrase
The system SHALL let the user restore access on this device by entering the 24-word phrase (Common:UseRecoveryPhrase) and then set a new passphrase; success is confirmed with Common:RecoveryPhraseRestored. A wrong phrase SHALL report Common:InvalidRecoveryPhrase. Once the key is sealed under the new passphrase the system SHALL remove the remembered record of this device, as a passphrase change does.

#### Scenario: Recovery
- **WHEN** the user enters the correct phrase and a new passphrase
- **THEN** the identity is unlocked and sealed under the new passphrase

#### Scenario: Recovery on a remembered device
- **WHEN** the user recovers with the phrase on a device that is remembered
- **THEN** the remembered record is removed from this device, and after the key is locked the next encrypted operation asks for the new passphrase or a passkey

#### Scenario: Recovery that fails to store the key
- **WHEN** the server refuses the key sealed under the new passphrase
- **THEN** the remembered record is kept
