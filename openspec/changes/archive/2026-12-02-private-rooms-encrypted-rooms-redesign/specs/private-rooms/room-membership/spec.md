# Spec Delta

## ADDED Requirements

### Requirement: A selected invitee without a key carries the reason under the name
The system SHALL show, in the list of selected invitees of the invite panel of a private room, under the name of each person who has no registered encryption key, a line with a warning icon, Common:NoKey and the e-mail of the person, before the invitation is sent and without a hover. Common:NoEncryptionKeyMarkHint SHALL be the description of the line. The line SHALL NOT be told by colour alone and SHALL NOT promise an e-mail or later access. What follows the sending is unchanged.

#### Scenario: Person without a key selected
- **WHEN** the inviter adds a person who has no registered key to the list of the invite panel of a private room
- **THEN** the row shows the line with Common:NoKey and the e-mail under the name, described by Common:NoEncryptionKeyMarkHint

#### Scenario: Person with a key selected
- **WHEN** the inviter adds a person who holds a key
- **THEN** the row shows no such line

#### Scenario: Sent with a person without a key
- **WHEN** the inviter sends the invitation with such a person in the list
- **THEN** the person is left out and named with Common:EncryptedInviteNoKey, as before this change

#### Scenario: Room that is not private
- **WHEN** the invite panel opens for a room that is not private
- **THEN** no such line is shown and no key is read
