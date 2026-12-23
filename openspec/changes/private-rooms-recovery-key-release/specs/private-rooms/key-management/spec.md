# Spec Delta

## ADDED Requirements

### Requirement: Keys management says what the recovery key means for the user
The system SHALL show in the block of the recovery key in Keys management (Common:RecoveryKeyBlockLimits) that whoever holds the words of the key can open every file prepared for recovery, earlier files included where the user or another member allowed it, that access returned through the portal is recorded in the audit trail and the record does not prevent it, and that disabling the key takes nothing back from those who opened a file with it.

#### Scenario: Portal with a recovery key
- **WHEN** a user opens Keys management on a portal with an active recovery key
- **THEN** Common:RecoveryKeyBlockLimits is shown in the block, whether or not the personal key is locked

#### Scenario: Portal without a recovery key
- **WHEN** a user opens Keys management on a portal without an active recovery key
- **THEN** the text MUST NOT be shown, and no request is sent to learn of the key

### Requirement: The dialog of disabling says what it does not take back
The system SHALL say in the dialog that disables the organization key (Common:OrganizationKeyDisableLimits) that files somebody has already opened with the key stay readable to them, because disabling does not change the keys of the files.

#### Scenario: Dialog opened
- **WHEN** the portal owner or a recovery administrator opens the dialog of Common:OrganizationKeyDisable
- **THEN** Common:OrganizationKeyDisableLimits is shown before the field of the password

#### Scenario: Other dialogs of the key
- **WHEN** the dialog that enables the key again is opened
- **THEN** Common:OrganizationKeyDisableLimits is not shown

### Requirement: The tab of the organization key leads to the administrator guide
The system SHALL show in the tab of the organization key a link (Common:LearnMore) that opens the administrator guide in a new browser tab, to everybody the tab is shown to and in every state of the key, while the external resources of the portal name an address for it. Without that address it SHALL show no link, and SHALL NOT lead to another page in its place.

#### Scenario: Address configured
- **WHEN** the tab is opened on a portal whose external resources name the address of the guide
- **THEN** Common:LearnMore is shown and opens that address in a new browser tab

#### Scenario: Before the key is created
- **WHEN** the portal owner opens the tab of a portal without a recovery key
- **THEN** the link is shown, so that the guide can be read before the 24 words are

#### Scenario: Address not configured
- **WHEN** the external resources name no address of the guide
- **THEN** no link is shown

## MODIFIED Requirements

### Requirement: The change asks whether the words may be known to others
The system SHALL ask in the first step of the change for the reason: an ordinary change (Common:OrganizationKeyReplaceOrdinary) or words that may be known to others (Common:OrganizationKeyReplaceExposed), with neither chosen beforehand. The second SHALL say (Common:OrganizationKeyReplaceExposedText) that returned files their users have not opened yet stay closed until they are returned again, that the files keep their keys and that the choice cannot be taken back.

#### Scenario: Nothing chosen
- **WHEN** the step is opened
- **THEN** neither answer is chosen, and the step of the words is unavailable

#### Scenario: Ordinary change
- **WHEN** the caller chooses the ordinary change
- **THEN** the request carries no mark

#### Scenario: Words may be known
- **WHEN** the caller chooses the second answer and passes the steps
- **THEN** the request carries the mark, and the tab shows the people whose returned files are closed

#### Scenario: Panel closed
- **WHEN** the caller closes the panel at this step
- **THEN** no request is sent and no words are made
