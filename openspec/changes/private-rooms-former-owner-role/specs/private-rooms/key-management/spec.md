## MODIFIED Requirements

### Requirement: A recovery administrator assigns an owner to a private room from the tab

The system SHALL offer the action Common:OrganizationKeyRoomAssignOwner on every private room, archived or not, for a person chosen among the active DocSpace admins and room admins, with a confirmation (Common:OrganizationKeyRoomAssignOwnerText). When the server refuses a person who is no member or lacks file keys, it SHALL say so and offer the action that adds the person as a member and hands over the keys.

#### Scenario: Owner assigned
- **WHEN** the administrator assigns a member who holds the keys of the files of the room
- **THEN** the row shows the new owner and loses the mark Common:OrganizationKeyRoomOwnerGone

#### Scenario: Person who is no member
- **WHEN** the server refuses the person because they are no member of the room
- **THEN** Common:OrganizationKeyRoomAssignOwnerNotMember is shown with the action Common:OrganizationKeyRoomAddMember for that person, and the owner is unchanged

#### Scenario: What the confirmation says
- **WHEN** the confirmation is shown
- **THEN** it names the person and the room and says that the history of the room gets an entry

#### Scenario: Member without a personal key
- **WHEN** the server refuses a member who holds no personal key
- **THEN** Common:OrganizationKeyRoomAssignOwnerNoKey is shown and the owner is unchanged

#### Scenario: Room with an acting owner
- **WHEN** the owner of the room is an active user and the administrator chooses another person
- **THEN** the confirmation says that the present owner stays in the room and gets an email, without naming a role (Common:OrganizationKeyRoomAssignOwnerActingText), and the row shows the new owner afterwards

#### Scenario: Archived room whose owner is gone
- **WHEN** an archived room has an owner who is disabled or removed
- **THEN** the action is offered on it, and Common:OrganizationKeyRoomAddMember is not

#### Scenario: Caller who is the acting owner
- **WHEN** the caller owns the room and chooses another person
- **THEN** the confirmation says that the caller becomes a room manager (Common:OrganizationKeyRoomAssignOwnerActingSelfText) and promises no email

#### Scenario: Archived room, person who is no member
- **WHEN** the server refuses the person for an archived room because they are no member
- **THEN** Common:OrganizationKeyRoomArchivedRefused is shown, and no addition is offered

#### Scenario: Users and guests are not offered as owners
- **WHEN** the administrator chooses the new owner
- **THEN** users of the user type and guests are not among the people offered

#### Scenario: Person without the keys
- **WHEN** the server refuses the person because they do not hold the keys of the files
- **THEN** Common:OrganizationKeyRoomAssignOwnerNeedsKeys is shown with the action that hands the keys to that member, and the owner is unchanged

#### Scenario: Files that rest on the former key
- **WHEN** the server refuses the person for the keys of the files, and the row of the room counts files prepared with the former key only
- **THEN** Common:OrganizationKeyRoomAssignOwnerFormerKey says to carry the files over first and then hand over the keys, the action that hands them over is offered, and the owner is unchanged

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

#### Scenario: The present owner is not offered
- **WHEN** the administrator chooses the new owner
- **THEN** the present owner is not among the people offered
