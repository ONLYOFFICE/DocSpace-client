# Spec Delta

## ADDED Requirements

### Requirement: First sight of the recovery key is announced once
The system SHALL show one notice (Common:RecoveryKeyFirstSeenNotice) with the fingerprint of the recovery key, in the groups Keys management uses, when the key is pinned at first sight, or when the user's record says the key was pinned without a notice. The notice SHALL NOT stop the user's work or ask for an answer. Once shown it SHALL be marked in the record and SHALL NOT be shown again, on this device or on another.

#### Scenario: First sight
- **WHEN** the recovery key is pinned at first sight after the user unlocked the personal key
- **THEN** Common:RecoveryKeyFirstSeenNotice is shown once with the fingerprint, and the operation the user started goes on

#### Scenario: Next unlock
- **WHEN** the user unlocks the key again with the same recovery key pinned
- **THEN** no notice is shown

#### Scenario: Other device
- **WHEN** another device of the user reads a record that names the recovery key of the settings and says the notice was shown
- **THEN** no notice is shown there

#### Scenario: Key pinned without a notice
- **WHEN** the user's record says the key was pinned where no notice is shown, and the user unlocks the personal key in the client
- **THEN** the notice is shown once, and the record is written again with the mark that it was shown

### Requirement: Coverage of existing files is asked in one dialog
The system SHALL ask the user once, in a dialog (Common:RecoveryKeyCoverageTitle, Common:RecoveryKeyCoverageDescription) that shows the fingerprint of the key and the advice Common:RecoveryKeyCoverageVerifyHint, whether the organization may open the files made earlier. It SHALL raise the dialog in the Private section only, while the key is unlocked and trusted and no decision is recorded, at most once per page. Closing it SHALL record nothing.

#### Scenario: Asked in the Private section
- **WHEN** a user with a trusted recovery key and no recorded decision opens the Private section with an unlocked key
- **THEN** the dialog is shown with the fingerprint in groups

#### Scenario: Allowed
- **WHEN** the user presses Common:RecoveryKeyCoverageAccept
- **THEN** the decision is recorded and the dialog is not raised again on any device of the user

#### Scenario: Declined
- **WHEN** the user presses Common:RecoveryKeyCoverageDecline
- **THEN** the decision is recorded, Common:RecoveryKeyCoverageDeclinedHint says where it can be changed, and the dialog is not raised again on its own

#### Scenario: Closed without an answer
- **WHEN** the user closes the dialog with Escape or the close control
- **THEN** no decision is recorded, no existing file is covered, and the dialog is not raised again on this page

#### Scenario: Outside the Private section
- **WHEN** the same user works in another section
- **THEN** the dialog is not raised

### Requirement: Recovery-key change dialog
The system SHALL show a dialog (Common:RecoveryKeyChangedTitle) when the recovery key differs from the user's pin and no record settles it, with both fingerprints, Common:RecoveryKeyChangedWarning, Common:RecoveryKeyChangedVerify and the actions to trust or not. To a user who allowed existing files it SHALL say that trusting also covers them with the new key (Common:RecoveryKeyChangedCoversExisting). It SHALL request no user profile and SHALL NOT answer on the user's behalf.

#### Scenario: User who allowed existing files
- **WHEN** the dialog is shown to a user whose record holds the decision allowed
- **THEN** Common:RecoveryKeyChangedCoversExisting is shown, and trusting the key raises no further question

#### Scenario: User who did not allow existing files
- **WHEN** the dialog is shown to a user who declined or gave no decision
- **THEN** Common:RecoveryKeyChangedCoversExisting is not shown

#### Scenario: Former key known to the device
- **WHEN** the device holds the pin of the former key
- **THEN** the dialog also shows when that key was first and last seen

#### Scenario: Changed key met
- **WHEN** a user with a pinned recovery key unlocks the personal key in the Private section after the portal's recovery key changed
- **THEN** the dialog is shown once for that key with both fingerprints

#### Scenario: Trusted
- **WHEN** the user trusts the new key
- **THEN** the dialog closes and the block about the change is removed

#### Scenario: Not trusted
- **WHEN** the user does not trust the new key, or closes the dialog
- **THEN** the dialog is not raised again on this page on its own, and the block about the change stays

#### Scenario: Peer dialog open
- **WHEN** the key-change dialog of a peer is open when the recovery key is found changed
- **THEN** the recovery-key dialog waits for the user's answer to the open one

### Requirement: A recovery-key change that waits is reported by a block in a private room
The system SHALL show a block (Common:RecoveryKeyChangedBarTitle, Common:RecoveryKeyChangedBarText) with an action (Common:RecoveryKeyReview) that opens the recovery-key change dialog, above the file list of a private room, or of a folder inside one, while a changed recovery key waits for the user. The block SHALL NOT be shown while the personal key is locked, to a user without a key, or on a portal without a recovery key.

#### Scenario: Change waits
- **WHEN** a user who did not trust a changed recovery key opens a private room
- **THEN** the block is shown above the file list, and files open, upload and download as before

#### Scenario: Review from the block
- **WHEN** the user presses Common:RecoveryKeyReview
- **THEN** the recovery-key change dialog opens

#### Scenario: Key locked
- **WHEN** the personal key is locked
- **THEN** the block of the locked key is shown and the block about the recovery key is not

### Requirement: Keys management shows the recovery key of the organization
The system SHALL show in Keys management, on a portal with an active recovery key, a block (Common:RecoveryKeyBlockTitle, Common:RecoveryKeyBlockText) with the fingerprint of the key in the groups of the user's own fingerprint, whether or not the personal key is locked. While the key is unlocked the block SHALL also show the user's decision about existing files with an action (Common:RecoveryKeyReview) that opens the matching dialog again.

#### Scenario: Decision shown
- **WHEN** the personal key is unlocked and a decision is recorded
- **THEN** the block shows Common:RecoveryKeyCoverageAllowed or Common:RecoveryKeyCoverageNotAllowed

#### Scenario: Change waits
- **WHEN** a changed recovery key waits for the user
- **THEN** Common:RecoveryKeyReview opens the recovery-key change dialog

#### Scenario: Portal with a recovery key
- **WHEN** a user opens Keys management on a portal with an active recovery key
- **THEN** the block shows the fingerprint of 64 characters as eight groups of eight

#### Scenario: Decision changed later
- **WHEN** a user who declined presses Common:RecoveryKeyReview and allows
- **THEN** the block shows Common:RecoveryKeyCoverageAllowed and the pass over existing files may start

#### Scenario: Key locked
- **WHEN** the personal key is locked
- **THEN** the fingerprint is shown, and the decision and its action are not

#### Scenario: Portal without a recovery key
- **WHEN** the portal has no active recovery key
- **THEN** the block is absent

### Requirement: Texts about who can open the files have a wording for a portal with a recovery key
The system SHALL show every text that names the type of encryption of private rooms or says who can read their files in a second wording while the files settings the page holds carry an active recovery key: it calls the files encrypted on the device, not end-to-end encrypted, and says that the organization's recovery key can open them. Otherwise it SHALL show the former text. Each second wording SHALL have its own key, chosen by a literal call, with no request to learn of the key.

#### Scenario: Room description with a recovery key
- **WHEN** the tooltip of a private room's title is shown on a portal with an active recovery key
- **THEN** it reads Common:PrivateRoomDescriptionWithRecoveryKey in the place of Common:PrivateRoomDescription

#### Scenario: Disclosure with a recovery key
- **WHEN** the disclosure of the private surface is shown on a portal with an active recovery key
- **THEN** its body reads Common:PrivateRoomDisclosureBodyWithRecoveryKey in the place of Common:PrivateRoomDisclosureBody

#### Scenario: Each affected text
- **WHEN** one of Common:EncryptedRoomsNoKeyDescription, Common:DashboardE2eRoomsDescription, Common:PrivateRoomPanelDescription, Common:PrivateRoomsListEmptyDescription, Common:PrivateRoomsSectionNote, Common:PrivateRoomDisclosureTitle, Common:PrivateRoomEmptyTitle, Common:KeySetupIntro or Common:KeysManagementIntro would be shown on a portal with an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: Empty private room with a recovery key
- **WHEN** an empty private room is shown on a portal with an active recovery key
- **THEN** its title reads Common:PrivateRoomEmptyTitleWithRecoveryKey in the place of Common:PrivateRoomEmptyTitle

#### Scenario: Second wording read
- **WHEN** any second wording is shown
- **THEN** it does not call the rooms or the files end-to-end encrypted, and it names the recovery key of the organization

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link, whose files settings carry no recovery key
- **THEN** the former text is shown

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no active recovery key, or the page holds no files settings
- **THEN** every one of these texts is the former one, byte for byte, and no request is made for the settings

#### Scenario: Key appears while the page is open
- **WHEN** the portal announces a recovery key to an open page of the client
- **THEN** the texts follow the key the page holds after it read the settings again

### Requirement: Recovery-key texts name no brand and change nothing without a key
The system SHALL pass every brand and product name into the texts about the recovery key as a variable, and SHALL NOT change any text shown on a portal without a recovery key.

#### Scenario: Texts on a portal without a recovery key
- **WHEN** the pages of the Private section and Keys management are rendered on a portal without a recovery key
- **THEN** every text is the one rendered before this change

## MODIFIED Requirements

### Requirement: Keys management opens with an introduction
The system SHALL show at the top of Keys management the sentence Common:KeysManagementIntro, which says what the encryption key, the passphrase and the recovery phrase are for. The sentence SHALL be shown whether the user holds a key or not.

#### Scenario: User with a key
- **WHEN** a user who holds a key opens Keys management
- **THEN** Common:KeysManagementIntro stands above the key

#### Scenario: User without a key
- **WHEN** a user who holds no key opens Keys management
- **THEN** Common:KeysManagementIntro stands above the empty state

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:KeysManagementIntroWithRecoveryKey is shown in the place of Common:KeysManagementIntro

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:KeysManagementIntro is shown, word for word as before this change

### Requirement: Key setup names its introduction and its steps
The system SHALL title the introduction of key setup Common:KeySetupTitle, open it with the sentence Common:KeySetupIntro and label its action Common:KeySetupStart. It SHALL title the passphrase step Common:CreatePassphrase with the action Common:ContinueButton, and the recovery phrase step Common:KeySetupRecoveryStepTitle with the confirming action Common:GenerateNewKey.

#### Scenario: Introduction
- **WHEN** key setup opens
- **THEN** the dialog is titled Common:KeySetupTitle, shows Common:KeySetupIntro above the three terms and offers Common:KeySetupStart

#### Scenario: Last step
- **WHEN** the recovery phrase step is open
- **THEN** the dialog is titled Common:KeySetupRecoveryStepTitle and its confirming action reads Common:GenerateNewKey

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:KeySetupIntroWithRecoveryKey is shown in the place of Common:KeySetupIntro

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:KeySetupIntro is shown, word for word as before this change
