# Spec Delta

## ADDED Requirements

### Requirement: The links of a private room are listed with their items
The server SHALL let the owner and the room managers of an active private room read every external link of the room and of the folders and files inside it that still works, each with the item it belongs to (its id and whether it is a file), in one request. It SHALL NOT give this list to a member with a lower role, and SHALL NOT include a revoked or expired link.

#### Scenario: Manager reads the links of the room
- **WHEN** a room manager asks for the links of a private room that has a link of the room, one of a folder and one of a file
- **THEN** the answer holds the three links, each with its item

#### Scenario: Member with a lower role
- **WHEN** a member with the access to view asks for the links of the room
- **THEN** the request is refused and no link is answered

#### Scenario: Link revoked
- **WHEN** a link of a file was revoked before the request
- **THEN** the answer does not hold it
