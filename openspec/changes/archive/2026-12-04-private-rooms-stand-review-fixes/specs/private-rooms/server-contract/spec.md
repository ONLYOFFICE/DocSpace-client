# Spec Delta

## ADDED Requirements

### Requirement: A past end date in a link change keeps the stored end date
The server SHALL leave the stored end date of an existing external link as it is when a request that changes the link carries an end date in the past: a link with a later end date keeps it, a link past its end date stays past it, and a link without an end date stays without one. A new link requested with a past end date SHALL get no end date. An end date in the future SHALL be stored as sent.

#### Scenario: Settings of an expired link sent back unchanged
- **WHEN** a user who manages links sends the settings of a link that is past its end date back with the same end date
- **THEN** the link keeps that end date and is still refused as expired

#### Scenario: Past date sent for a link that is still valid
- **WHEN** a request changes a link whose end date is in the future and carries an end date in the past
- **THEN** the link keeps its stored end date

#### Scenario: New end date in the future
- **WHEN** a request changes a link and carries an end date in the future
- **THEN** that end date is stored

#### Scenario: New link with a past date
- **WHEN** a request creates a link and carries an end date in the past
- **THEN** the link is created without an end date

### Requirement: What a private item holds waits for the proof
The server SHALL answer the read of a link of a private item with no value in id, title, type, isRoom, entityId, entityTitle and entityType while the link still asks for its proof and the caller is no member of the room. It SHALL give these fields to a member of the room, and to any caller once a proof opened the session of the link.

#### Scenario: Visitor before the proof
- **WHEN** a caller who is no member of the room reads a link of a private item without a proof, with or without the id of a folder or a file inside
- **THEN** the status asks for the password and id, title, type, isRoom, entityId, entityTitle and entityType are null

#### Scenario: Member of the room before the proof
- **WHEN** a member of the room reads a link of a file or a folder inside it without a proof
- **THEN** the answer names the item by id, title and type

#### Scenario: After the proof
- **WHEN** a caller reads the link in the session a valid proof opened
- **THEN** the answer names the item by id, title and type
