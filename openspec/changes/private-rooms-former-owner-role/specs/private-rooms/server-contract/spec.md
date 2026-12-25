## MODIFIED Requirements

### Requirement: A recovery administrator assigns an owner to a private room

The server SHALL let a recovery administrator make a member of the room the owner of a private room, archived or not, whether or not the present owner is active, and only when that member already holds the file keys of every file of the room that has an entry for the recovery key or for the key replaced last. It SHALL write an entry into the history of the room and record the action in the audit trail.

#### Scenario: Owner assigned
- **WHEN** the owner of the room was removed and the named member holds the file keys
- **THEN** the member becomes the owner, and the history of the room names the assignment

#### Scenario: Archived room whose owner is gone
- **WHEN** the room is archived, its owner is disabled, and the named member holds the file keys
- **THEN** the member becomes the owner, and the room stays archived

#### Scenario: Acting owner
- **WHEN** the present owner of the room is an active DocSpace admin or room admin and the named member holds the file keys
- **THEN** the member becomes the owner, and the former owner becomes a room manager and gets an email

#### Scenario: Acting owner of the user type
- **WHEN** the present owner of the room is active and was made a user, and the named member holds the file keys
- **THEN** the member becomes the owner, and the former owner becomes a content creator and gets an email

#### Scenario: Candidate who is a guest or a user
- **WHEN** the named member is a guest or of the user type, whatever their role in the room
- **THEN** the server refuses it with 403 without the type of a missing key, and the owner is unchanged

#### Scenario: Candidate who is no member
- **WHEN** the named user is no member of the room
- **THEN** the server answers 400, and the owner is unchanged

#### Scenario: Candidate without the file keys
- **WHEN** the named user lacks the key of a file that has an entry for the recovery key
- **THEN** the server answers 409, and the owner is unchanged

#### Scenario: File that rests on the former key
- **WHEN** the named user lacks the key of a file whose only entry of the organization is for the key replaced last
- **THEN** the server answers 409, and the owner is unchanged

#### Scenario: Member without a personal key
- **WHEN** the named member holds no personal key
- **THEN** the server answers 403 with the error type of a missing key, and the owner is unchanged

#### Scenario: No list of members
- **WHEN** a recovery administrator who is no member of a room asks for its members
- **THEN** no route of a recovery administrator gives them

#### Scenario: Present owner named
- **WHEN** the named user is the present owner
- **THEN** the server answers 200 and changes nothing

### Requirement: The time of a finished check is stored for the portal
The server SHALL store, in UTC, the time of a finished check a recovery administrator reports with the id of the recovery key checked, SHALL answer 409 for an id that is not the current key's, and SHALL give the last stored time to recovery administrators with the list of the rooms. It SHALL store nothing else of a check. A time that is not later than the stored one SHALL change and record nothing.

#### Scenario: Time recorded
- **WHEN** a recovery administrator reports a finished check
- **THEN** the time is stored, and the list of the rooms carries it

#### Scenario: Key that is not current
- **WHEN** the report names the id of a recovery key that was replaced
- **THEN** the server answers 409 and stores no time

#### Scenario: Time not later than the stored one
- **WHEN** a recovery administrator reports a check that began when the stored one did, or before it
- **THEN** the server answers 200 with the stored time, and the audit trail gets no second record

#### Scenario: Never checked
- **WHEN** no check was reported
- **THEN** no time is given
