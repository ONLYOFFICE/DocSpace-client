# Spec Delta

## MODIFIED Requirements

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

#### Scenario: Member invited while the list is open
- **WHEN** a member who holds a key is invited into the private room while its members list is open
- **THEN** the key list is read again and the row of the new member carries no mark
