# Spec Delta

## REMOVED Requirements

### Requirement: Leave dialog closes after a refused leave of a private room
**Reason**: The requirement rested on the server refusing with 403 the leave of a member without keys. The server no longer asks for keys on a leave ("Key check only when access is first granted" of private-rooms/server-contract), and the client stopped treating a 403 of a leave apart in `173fc77d3ee`.
**Migration**: "A failed leave keeps the leave dialog open" below keeps the part that holds.

## ADDED Requirements

### Requirement: A failed leave keeps the leave dialog open
The system SHALL show the failure and keep the leave dialog open, with its buttons enabled, when the leave of a room fails, whatever the status of the answer, so the user can try again or cancel.

#### Scenario: Leave fails
- **WHEN** a member confirms leaving a private room and the request fails
- **THEN** the failure is shown and the dialog stays open with its buttons enabled

#### Scenario: Leave succeeds
- **WHEN** a member confirms leaving a private room and the request succeeds
- **THEN** the dialog closes

### Requirement: A member without a key is marked in the members list
The system SHALL mark with Common:NoKey, in the members list of a private room, each member who is a user and for whom the room's key list holds no key, with Common:NoEncryptionKeyMarkHint as the description of the mark. The mark SHALL be a text, not colour alone. The system SHALL NOT mark anybody before the key list has arrived, or when its read fails, and SHALL NOT mark a group or a link.

#### Scenario: Member who reset the key
- **WHEN** a member of a private room has reset the key and created no new one, and another member opens the members list
- **THEN** the row of that member carries Common:NoKey

#### Scenario: Member with a key
- **WHEN** the key list holds a key of a member
- **THEN** the row carries no mark

#### Scenario: Key list not read
- **WHEN** the read of the room's key list fails or has not arrived
- **THEN** no row is marked and no error is shown

#### Scenario: Room that is not private
- **WHEN** the members list of a room that is not private is shown
- **THEN** no mark is shown and no key list is read

### Requirement: The header button of a private room follows the portal's setting of links
The system SHALL NOT show the header button that copies the link of a room (Files:ShareRoom) for a private room while the portal setting for external links of private rooms is off, and SHALL follow a change of the setting without a reload.

#### Scenario: Portal forbids the links
- **WHEN** the owner opens a private room that has a link while the portal setting is off
- **THEN** the header shows no Files:ShareRoom button

#### Scenario: Portal allows the links
- **WHEN** the setting is on and the owner opens a private room that has a link
- **THEN** the button is shown and copies the link as before

#### Scenario: Setting turned off while the room is open
- **WHEN** an administrator turns the setting off while the room is open
- **THEN** the button disappears without a reload

### Requirement: The password switch of a link that must have a password is disabled
The system SHALL show the password switch of the link panel turned on and disabled for a new link of a private room or of a folder inside one, which cannot be made without a password, and SHALL NOT draw it as a control that answers a click.

#### Scenario: New link of a private room
- **WHEN** a room manager opens the panel of a new link of a private room
- **THEN** the password switch is on and disabled, and a click on it changes nothing

#### Scenario: New link of an encrypted file
- **WHEN** a room manager opens the panel of a new link of an encrypted file
- **THEN** the password switch can be turned on and off

### Requirement: The search list of the invite panel marks a person without a key
The system SHALL show Common:NoKey next to a person who has no registered encryption key in the list the search field of the invite panel of a private room opens, decided by the same route as the mark of the people list. It SHALL show no mark before the answer arrives or when the request fails, and the person SHALL stay selectable.

#### Scenario: Person without a key found
- **WHEN** the inviter types a name in the search field of the invite panel of a private room and a person without a key is listed
- **THEN** the row of that person carries Common:NoKey

#### Scenario: Request fails
- **WHEN** the request for the keys of the listed people fails
- **THEN** no row is marked and a person can still be selected

#### Scenario: Room that is not private
- **WHEN** the search list opens for a room that is not private
- **THEN** no mark is shown and no key is read
