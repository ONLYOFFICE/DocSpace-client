# Private rooms key management: delta

## ADDED Requirements

### Requirement: The tab of the organization key follows the look of the key screens
The system SHALL show the organization key in its tab under a heading with a badge of its state, Common:Enabled on the green of the portal or Common:Disabled on the warning colour of the theme, and in a card with its date and fingerprint. The reminder of the words, the disabled key and the unfinished change SHALL be warning bars with an icon, and the action Common:OrganizationKeyDisable SHALL stand in a danger block of its own.

#### Scenario: Enabled key
- **WHEN** a recovery administrator opens the tab of an active key
- **THEN** the heading carries the badge Common:Enabled, the card holds the date and the fingerprint, and the danger block holds the action that disables the key

#### Scenario: Disabled key
- **WHEN** the owner or a recovery administrator opens the tab while the key is disabled
- **THEN** the heading carries the badge Common:Disabled, the state is told in a warning bar, and there is no danger block

#### Scenario: Unfinished change
- **WHEN** entries of a former key are stored
- **THEN** the change is told in a warning bar with its actions, and there is no danger block

#### Scenario: Portal without a key
- **WHEN** the owner or a recovery administrator opens the tab on a portal without a recovery key
- **THEN** there is neither the heading with a badge, nor a card, nor a danger block

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab of an active key
- **THEN** the heading with the badge and the card are shown, and no bar and no danger block

#### Scenario: Phone
- **WHEN** the tab is open on a phone
- **THEN** the date and the fingerprint stand under their labels, and nothing is cut or scrolled sideways

## MODIFIED Requirements

### Requirement: The date of the recovery key is shown with its fingerprint
The system SHALL show the date the recovery key was created next to its fingerprint: under the label Common:KeyCreatedOn in the tab of the organization key, and as Common:RecoveryKeyCreatedOn in Keys management, in the change dialog and in the dialog about an issued file. In Keys management it SHALL say that both are to be compared with the administrator on a new device (Common:RecoveryKeyCompareOnNewDevice). It SHALL NOT present the date as a proof.

#### Scenario: User on a new device
- **WHEN** a user opens Keys management on a new device after a change of the key
- **THEN** the fingerprint and the date of the current key are shown with Common:RecoveryKeyCompareOnNewDevice

#### Scenario: Changed key
- **WHEN** the change dialog is shown
- **THEN** it names the date of the new key next to its fingerprint

#### Scenario: Server that names no date
- **WHEN** the files settings carry no date of the key
- **THEN** the fingerprint is shown without one
