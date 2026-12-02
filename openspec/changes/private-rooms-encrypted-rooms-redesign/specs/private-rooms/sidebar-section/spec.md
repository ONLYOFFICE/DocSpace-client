# Spec Delta

## ADDED Requirements

### Requirement: The section and its rooms are called encrypted
The system SHALL name the section "Encrypted rooms" and a room of it an "encrypted room" in every text the interface shows, in each language by its translation: the value of Common:Private, the titles, the create entries, the warnings and the errors. No text of the interface SHALL call the section or its rooms private. The addresses of the section SHALL stay as "Section addresses" gives them.

#### Scenario: Sidebar and header
- **WHEN** the section is available and the user opens it
- **THEN** the sidebar item, the header of the list, the browser tab and the breadcrumb root read "Encrypted rooms" in English

#### Scenario: Create entry
- **WHEN** a room admin opens the list of the section
- **THEN** the create button, the value of Common:NewPrivateRoom, reads "New encrypted room" in English

#### Scenario: No text says private
- **WHEN** the English texts of the interface are searched for "private room"
- **THEN** none is found

#### Scenario: Address unchanged
- **WHEN** the user opens the section from the sidebar
- **THEN** the list opens at `/private/filter`

### Requirement: An empty section invites a user without a key to create one
The system SHALL show, when the unfiltered section list is empty and the user's key list is known to hold no key, an empty state with an illustration, the title Common:EncryptedRoomsNoKeyTitle, the sentences Common:EncryptedRoomsNoKeyDescription and Common:EncryptedRoomsNoKeyStart, and one action, Common:CreateEncryptionKey, which opens key setup. It SHALL NOT be shown to a guest, while the key list is not known, or while the list holds a room. It SHALL NOT carry a link to a help page.

#### Scenario: User without a key and without rooms
- **WHEN** a user who holds no key opens an empty list of the section
- **THEN** the empty state shows the title, both sentences and Common:CreateEncryptionKey, and no create-room action

#### Scenario: Key created from the empty state
- **WHEN** the user presses Common:CreateEncryptionKey and completes key setup
- **THEN** the empty state of "Section empty state" replaces this one without a page reload

#### Scenario: Key setup closed
- **WHEN** the user presses Common:CreateEncryptionKey and closes key setup before its last step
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

## MODIFIED Requirements

### Requirement: Section empty state
The system SHALL show the Private section empty state when the unfiltered section list is empty and the user holds an encryption key, is a guest, or the user's key list is not known, with the title EmptyView:EmptyRootPrivateRoomsTitle and the illustration of an empty private room. Users who may create rooms SHALL see Common:PrivateRoomsListEmptyDescription and one action, Common:CreatePrivateRoom; other users SHALL see EmptyView:EmptyRootPrivateRoomsUserDescription and no action. An empty filtered list SHALL show the standard nothing-found view.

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
