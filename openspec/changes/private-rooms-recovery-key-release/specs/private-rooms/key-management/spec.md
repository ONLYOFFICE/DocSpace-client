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

### Requirement: The tab of the organization key stays open while the key changes elsewhere
The system SHALL keep an open tab of the organization key, with its open panel, while another administrator creates, changes, disables or deletes the key, also until the fingerprint of the new key is ready. The panel then closes with its own message, once, and the tab shows the key of the settings. Until that fingerprint is ready the tab SHALL offer no action to create a key.

#### Scenario: Panel of the creation open
- **WHEN** another administrator creates a key while the words are shown in the panel
- **THEN** Common:OrganizationKeyCreatedByOther is shown once, the panel closes, and the tab shows the fingerprint of that key

#### Scenario: Panel of the change open
- **WHEN** another administrator changes the key while the panel of the change is open
- **THEN** Common:OrganizationKeyStateChanged is shown once, the panel closes, and the tab shows the fingerprint of the new key

#### Scenario: Administrator outside the list with the tab open
- **WHEN** the key is changed while a DocSpace administrator the list does not name has the tab open
- **THEN** the tab stays open and shows the new fingerprint

## MODIFIED Requirements

### Requirement: The change asks whether the words may be known to others
The system SHALL ask in the first step of the change for the reason: an ordinary change (Common:OrganizationKeyReplaceOrdinary) or words that may be known to others (Common:OrganizationKeyReplaceExposed), with neither chosen beforehand. The second SHALL say what it closes and what it does not change (Common:OrganizationKeyReplaceExposedText).

#### Scenario: Nothing chosen
- **WHEN** the step is opened
- **THEN** neither answer is chosen, and the step of the words is unavailable

#### Scenario: What the second answer says
- **WHEN** the step is opened
- **THEN** Common:OrganizationKeyReplaceExposedText says that returned files stay closed until they are returned again if their users have not opened them yet or cannot add files to the room, that the files keep their keys, and that the choice cannot be taken back

#### Scenario: Ordinary change
- **WHEN** the caller chooses the ordinary change
- **THEN** the request carries no mark

#### Scenario: Words may be known
- **WHEN** the caller chooses the second answer and passes the steps
- **THEN** the request carries the mark, and the tab shows the people whose returned files are closed

#### Scenario: Panel closed
- **WHEN** the caller closes the panel at this step
- **THEN** no request is sent and no words are made

### Requirement: Texts about who can open the files have a wording for a portal with a recovery key
The system SHALL show every text that names the type of encryption of private rooms or says who can read their files in a second wording while the files settings the page holds carry a recovery key, active or disabled: it calls the files encrypted on the device, not end-to-end encrypted, and says that the organization's recovery key can open them. Otherwise it SHALL show the former text. Each second wording SHALL have its own key, chosen by a literal call, with no request to learn of the key.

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

#### Scenario: Key disabled and not deleted yet
- **WHEN** one of these texts is shown while the files settings carry a disabled recovery key
- **THEN** the second wording is shown, while the texts that say access cannot be restored are the former ones

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link, whose files settings carry no recovery key
- **THEN** the former text is shown

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no recovery key, or the page holds no files settings
- **THEN** every one of these texts is the former one, byte for byte, and no request is made for the settings

#### Scenario: Key appears while the page is open
- **WHEN** the portal announces a recovery key to an open page of the client
- **THEN** the texts follow the key the page holds after it read the settings again
