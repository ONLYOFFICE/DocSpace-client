# Spec Delta

## MODIFIED Requirements

### Requirement: Section empty state
The system SHALL show the section empty state when the unfiltered list is empty and the user holds a key, is a guest, or the key list is not known, titled EmptyView:EmptyRootPrivateRoomsTitle, with the empty room illustration. Users who may create rooms SHALL see Common:PrivateRoomsListEmptyDescription and one action, Common:CreatePrivateRoom; others SHALL see EmptyView:EmptyRootPrivateRoomsUserDescription and no action. An empty filtered list SHALL show the nothing-found view.

#### Scenario: Room admin without private rooms
- **WHEN** a room admin opens an empty Private list
- **THEN** the empty state shows EmptyView:EmptyRootPrivateRoomsTitle, Common:PrivateRoomsListEmptyDescription and Common:CreatePrivateRoom as its only option, with no invite, import or AI entry

#### Scenario: User without private rooms
- **WHEN** a user of type User opens an empty Private list
- **THEN** the empty state shows EmptyView:EmptyRootPrivateRoomsUserDescription and no create button

#### Scenario: Illustration of the section
- **WHEN** any user opens an empty Private list
- **THEN** the illustration is the one of an empty private room, not the one of the Rooms section

#### Scenario: Rooms section unchanged
- **WHEN** a room admin opens an empty Rooms list
- **THEN** the illustration, the texts and the options of the Rooms empty state are shown as before

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:PrivateRoomsListEmptyDescriptionWithRecoveryKey is shown in the place of Common:PrivateRoomsListEmptyDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:PrivateRoomsListEmptyDescription is shown, word for word as before this change

### Requirement: Apps catalog titles the E2E rooms app Private
The system SHALL title the E2E rooms app Common:Private in the apps catalog, the same label as the sidebar section. Its description stays Common:DashboardE2eRoomsDescription. The name "Rooms E2E" SHALL NOT appear anywhere in the client.

#### Scenario: Catalog on a standalone portal
- **WHEN** an administrator of a standalone portal opens the apps settings
- **THEN** the E2E rooms app is listed as Common:Private with its description, and can be switched off and on

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:DashboardE2eRoomsDescriptionWithRecoveryKey is shown in the place of Common:DashboardE2eRoomsDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:DashboardE2eRoomsDescription is shown, word for word as before this change

### Requirement: Dashboard shows a card of private rooms
The system SHALL show among the apps of the dashboard a card of private rooms to every user who is shown the sidebar item of the section, and as a disabled card to a user who can switch apps while the E2E rooms app is off. The card SHALL carry the icon of that item, the title Common:Private and the description Common:DashboardE2eRoomsDescription, and SHALL stand after the Forms card and before the AI Workspace card. The card SHALL offer no onboarding tour.

#### Scenario: Section available
- **WHEN** a user who sees the Private item in the sidebar opens the dashboard
- **THEN** the apps show a card titled Common:Private with Common:DashboardE2eRoomsDescription, after Forms

#### Scenario: Section not available
- **WHEN** the section is not available to a user who cannot switch apps
- **THEN** the dashboard shows no card of private rooms

#### Scenario: App switched off on a standalone portal
- **WHEN** an administrator of a standalone portal opens the dashboard while the E2E rooms app is off
- **THEN** the card is shown as disabled and its button, Common:GoToSettings, leads to the apps settings
- **AND** a user who cannot switch apps on is shown no card

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:DashboardE2eRoomsDescriptionWithRecoveryKey is shown in the place of Common:DashboardE2eRoomsDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:DashboardE2eRoomsDescription is shown, word for word as before this change

### Requirement: Private list says that its files are encrypted
The system SHALL show in the header of the Private list the line Common:PrivateRoomsSectionNote with an encryption mark. The line SHALL speak about the files, not about everything in the section: the names of rooms and their members are not encrypted. The line SHALL NOT be shown in the header of a room or of a folder inside one.

#### Scenario: Private list
- **WHEN** the user opens the Private list or its Archive
- **THEN** the header shows Common:PrivateRoomsSectionNote

#### Scenario: Inside a room
- **WHEN** the user opens a private room
- **THEN** the header shows no such line

#### Scenario: Narrow window
- **WHEN** the header has no room for the whole line
- **THEN** the line is cut with an ellipsis or dropped, and the title and the header actions stay whole

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:PrivateRoomsSectionNoteWithRecoveryKey is shown in the place of Common:PrivateRoomsSectionNote

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:PrivateRoomsSectionNote is shown, word for word as before this change

### Requirement: An empty section invites a user without a key to create one
The system SHALL show, when the unfiltered section list is empty and the user's key list is known to hold no key, an empty state with an illustration, the title Common:EncryptedRoomsNoKeyTitle, the sentences Common:EncryptedRoomsNoKeyDescription and Common:EncryptedRoomsNoKeyStart, and one action, Common:KeySetupTitle, which opens key setup. It SHALL NOT be shown to a guest, while the key list is not known, or while the list holds a room. It SHALL NOT carry a link to a help page.

#### Scenario: User without a key and without rooms
- **WHEN** a user who holds no key opens an empty list of the section
- **THEN** the empty state shows the title, both sentences and Common:KeySetupTitle, and no create-room action

#### Scenario: Key created from the empty state
- **WHEN** the user presses Common:KeySetupTitle and completes key setup
- **THEN** the empty state of "Section empty state" replaces this one without a page reload

#### Scenario: Key setup closed
- **WHEN** the user presses Common:KeySetupTitle and closes key setup before its last step
- **THEN** the empty state stays as it was and no key is registered

#### Scenario: User without a key in a room
- **WHEN** a user who holds no key opens the list of the section and it holds a room
- **THEN** the list is shown and this empty state is not

#### Scenario: Key list not known
- **WHEN** the list of the section is empty and the user's key list has not loaded or failed to load
- **THEN** this empty state is not shown

#### Scenario: Guest
- **WHEN** a guest opens an empty list of the section
- **THEN** this empty state is not shown and no action creates a key

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:EncryptedRoomsNoKeyDescriptionWithRecoveryKey is shown in the place of Common:EncryptedRoomsNoKeyDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:EncryptedRoomsNoKeyDescription is shown, word for word as before this change
