# Spec Delta

## ADDED Requirements

### Requirement: Links are named when a member who knew them leaves
The system SHALL, when a member who could copy the addresses of the room's links is removed, leaves or loses the manager role, name those links with the item each belongs to, say that the member still knows their addresses, and offer to revoke them in the same step. It SHALL NOT revoke them without that choice. It SHALL use the confirmation the action has, and a lowered role, which has none, SHALL be confirmed only while the room holds links.

#### Scenario: Manager removed
- **WHEN** the owner removes a room manager from a private room that holds links
- **THEN** the confirmation lists the links and offers to revoke them, and the removal goes on whatever is chosen

#### Scenario: Manager role taken away
- **WHEN** the owner gives a room manager a role below room manager in a private room that holds links
- **THEN** the confirmation of the change lists the links and offers to revoke them, and the role changes whatever is chosen

#### Scenario: Manager leaves the room
- **WHEN** a room manager leaves a private room that holds links
- **THEN** the confirmation of leaving lists the links and offers to revoke them, and the manager leaves whatever is chosen

#### Scenario: Links kept
- **WHEN** the confirmation is accepted without choosing to revoke
- **THEN** every link keeps working and keeps its address

#### Scenario: Room without links
- **WHEN** the same is done in a private room that holds no link
- **THEN** no notice about links is shown, and a lowered role changes at once with no confirmation

#### Scenario: Links cannot be listed
- **WHEN** the links of the room cannot be read when the confirmation opens
- **THEN** the confirmation says that the room may hold links the member knows, and the action goes on as without links
