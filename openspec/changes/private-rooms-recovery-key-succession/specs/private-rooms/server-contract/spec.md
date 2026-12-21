## RENAMED Requirements

- FROM: `### Requirement: The portal owner creates the recovery key from its public half`
- TO: `### Requirement: The recovery key is created from its public half by the owner or a recovery administrator`
- FROM: `### Requirement: The portal owner replaces a recovery key that has no wraps`
- TO: `### Requirement: A recovery key that has no wraps is replaced by the owner or a recovery administrator`
- FROM: `### Requirement: The portal owner keeps a list of recovery administrators`
- TO: `### Requirement: The portal keeps a list of recovery administrators`
- FROM: `### Requirement: Creating and replacing the recovery key needs the owner's password`
- TO: `### Requirement: The recovery key and the list are changed with the caller's password`

## MODIFIED Requirements

### Requirement: No administrative recovery endpoints
The server SHALL NOT expose an endpoint that gives an administrator, the portal owner included, a user's private key, a file key, or a wrapped file key stored for a user or a link. The registration of the public half of a recovery key is not such an endpoint. On a self-hosted portal with an active recovery key, a recovery administrator is given the entries stored for the recovery key and the header bytes of the files that have one, and nothing else of a file.

#### Scenario: Recovery requested
- **WHEN** a client calls an administrative recovery endpoint on a portal without a recovery key or on SaaS
- **THEN** the server refuses it and gives no key and no wrap

#### Scenario: Recovery key registered
- **WHEN** the portal owner or a recovery administrator registers the public half of a recovery key
- **THEN** the answer holds the id, the public key and the state of that key, and no private key, file key or wrap

#### Scenario: Entries of the recovery key
- **WHEN** a recovery administrator asks for the entries of a user's files or of a room
- **THEN** the answer holds entries stored for the recovery key only, and none stored for a user or a link

#### Scenario: Content of a file
- **WHEN** a recovery administrator who is no member of a room asks for bytes of its files
- **THEN** only the header bytes of files that have an entry for the recovery key are given, and never a chunk of content

### Requirement: Private rooms of others are not listed to administrators
The server SHALL NOT list a private room to a user who neither created it nor is a member of it, even in the administrator's view that otherwise lists every room in the portal. The one exception is the list a recovery administrator reads on a self-hosted portal with an active recovery key, which names each private room with its owner, marks and counts and gives no file and no member.

#### Scenario: Administrator not invited
- **WHEN** a DocSpace admin who was never invited requests the rooms list
- **THEN** private rooms created by other users are not returned, and other users' non-private rooms are

#### Scenario: Recovery administrator and the rooms list
- **WHEN** a recovery administrator who was never invited requests the rooms list
- **THEN** private rooms created by other users are not returned by that list either

### Requirement: The recovery key is created from its public half by the owner or a recovery administrator
The server SHALL create the recovery key of a self-hosted portal from a 32-byte X25519 public key sent by the portal owner or a recovery administrator, SHALL assign it an id that names no user, group, link or stored file-key entry, and SHALL answer 201 with the key as the files settings carry it. It SHALL take no private key and no secret, SHALL refuse a public key with which the X25519 exchange gives an all-zero result, and SHALL create nothing otherwise.

#### Scenario: Owner creates the key
- **WHEN** the owner of a self-hosted portal without a recovery key sends a 32-byte public key
- **THEN** the server answers 201 with the id it assigned, that public key and the active state, and the files settings carry the key from then on

#### Scenario: Recovery administrator creates the key
- **WHEN** a DocSpace administrator the list names sends a 32-byte public key on a portal without a recovery key
- **THEN** the server answers as it answers the owner

#### Scenario: Key already exists
- **WHEN** a public key is sent while the portal has a recovery key, active or waiting for its removal
- **THEN** the server answers 409 and the stored key stays as it was

#### Scenario: Not the owner
- **WHEN** a DocSpace admin outside the list, a room admin, a user or a guest sends the request
- **THEN** the server answers 403 and creates nothing

#### Scenario: SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Public key of another length
- **WHEN** the public key is missing, is not canonical base64 or does not decode to 32 bytes
- **THEN** the server answers 400 and creates nothing

#### Scenario: Public key the exchange refuses
- **WHEN** the public key is 32 bytes with which the X25519 exchange gives an all-zero result
- **THEN** the server answers 400 and creates nothing

### Requirement: A recovery key that has no wraps is replaced by the owner or a recovery administrator
The server SHALL replace the recovery key of a self-hosted portal with a new 32-byte X25519 public key sent by the portal owner or a recovery administrator, only while no file-key entry is stored under the id of the current key, and SHALL answer 200 with the new key under a new id, issued as at creation. An entry written at the same moment SHALL NOT be left under the former id. The server SHALL announce the new id to open pages.

#### Scenario: Key without wraps replaced
- **WHEN** the owner or a recovery administrator sends a new public key while no file has an entry for the current recovery key
- **THEN** the server answers 200 with a new id, that public key and the active state, and the files settings carry the new key

#### Scenario: Key with wraps
- **WHEN** a new public key is sent while a file has an entry for the current recovery key
- **THEN** the server answers 409 and the stored key stays as it was

#### Scenario: No key to replace
- **WHEN** the request is sent on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Replacement by somebody else or on SaaS
- **WHEN** anybody but the portal owner and the recovery administrators sends the request, or it is sent on a SaaS portal
- **THEN** the server answers 403 and replaces nothing

#### Scenario: Public key refused
- **WHEN** the public key is one the creation refuses
- **THEN** the server answers 400 and replaces nothing

#### Scenario: The public key the portal already has
- **WHEN** the public key of the current recovery key is sent
- **THEN** the server answers 200 with the current key and changes nothing

### Requirement: The portal keeps a list of recovery administrators
The server SHALL keep for a self-hosted portal, with or without a recovery key, a list of at most four recovery administrators that the portal owner and the listed change and that only DocSpace administrators can be named in. The portal owner SHALL always be one without being stored and cannot be removed. A person who stops being a DocSpace administrator, is disabled or is removed SHALL stop being one at once and SHALL be dropped from the list. The owner and the listed SHALL read it.

#### Scenario: Owner writes the list
- **WHEN** the portal owner sends the whole list with DocSpace administrators only
- **THEN** the server stores it, and reading it gives those administrators

#### Scenario: Listed administrator writes the list
- **WHEN** a recovery administrator sends the whole list, with or without the own id
- **THEN** the server stores it as it stores the owner's

#### Scenario: Somebody who is no DocSpace administrator named
- **WHEN** the list names a user who is no DocSpace administrator
- **THEN** the server refuses the request and the stored list is unchanged

#### Scenario: Written by somebody else
- **WHEN** anybody but the portal owner and the listed writes the list
- **THEN** the server answers 403

#### Scenario: Read by an administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list reads it
- **THEN** the server answers 403

#### Scenario: A change of the list is announced
- **WHEN** a list that differs from the stored one is written
- **THEN** the server sends `s:change-recovery-key-admins`, without a value, to the portal owner and to every user of the new and of the former list, and the same list written again sends nothing

#### Scenario: A list cut down is announced
- **WHEN** the stored list loses an administrator who was disabled, or one who was demoted when the list is next read
- **THEN** the server sends `s:change-recovery-key-admins` to the portal owner and to every user of the former list

#### Scenario: Administrator demoted or disabled
- **WHEN** a listed administrator is demoted or disabled and then calls a route of a recovery administrator
- **THEN** the server answers 403, and promoted again the person is no recovery administrator until somebody lists them again

#### Scenario: SaaS portal
- **WHEN** the list is read or written on a SaaS portal
- **THEN** the server answers 403

#### Scenario: No active key
- **WHEN** the list is read or written on a self-hosted portal without a recovery key
- **THEN** the server answers as it does with one

#### Scenario: Fifth person
- **WHEN** a list of five people besides the owner is sent
- **THEN** the server refuses it and the stored list is unchanged

#### Scenario: Longer list stored earlier
- **WHEN** the stored list holds more than four people
- **THEN** reading gives all of them, and only a list of four or fewer is stored in its place

### Requirement: The files settings say whether the caller is a recovery administrator
The server SHALL carry, inside the recovery key of the files settings, a boolean that is true for the portal owner and for a DocSpace administrator of the list of recovery administrators, and SHALL leave it out for everybody else. While the portal has no recovery key it SHALL carry the same boolean at the top level of the files settings, only for a listed active DocSpace administrator, and for nobody else.

#### Scenario: Portal owner
- **WHEN** the portal owner reads the files settings of a portal with a recovery key
- **THEN** the boolean is true

#### Scenario: Listed administrator
- **WHEN** a listed DocSpace administrator reads them
- **THEN** the boolean is true

#### Scenario: Anybody else
- **WHEN** an administrator outside the list, a room administrator, a user or a guest reads them
- **THEN** the boolean is absent

#### Scenario: Listed administrator without a recovery key
- **WHEN** a listed DocSpace administrator reads the files settings of a portal without a recovery key
- **THEN** the boolean at the top level of the settings is true and no recovery key is carried

#### Scenario: Portal owner without a recovery key
- **WHEN** the portal owner reads the files settings of a portal without a recovery key
- **THEN** no boolean is carried: the owner is known as the owner

#### Scenario: Anybody else without a recovery key
- **WHEN** anybody the list does not name, the owner aside, reads the files settings of a portal without a recovery key
- **THEN** the settings are those of a portal without a recovery key before this change

### Requirement: The recovery key and the list are changed with the caller's password
The server SHALL create or replace the recovery key of a portal, and SHALL change the list of recovery administrators, only when the request carries the hash of the password of the caller's own account as the sign-in sends it, and the hash is that account's. It SHALL refuse a missing hash with one answer and a wrong password, also of a caller who signs in through SSO or LDAP and has set no password of the portal, with another, and SHALL store nothing in either case.

#### Scenario: Password correct
- **WHEN** the portal owner or a recovery administrator creates or replaces the key with the hash of the own account's password
- **THEN** the server answers as it does for the creation and the replacement

#### Scenario: Password missing or wrong
- **WHEN** the request comes without a password hash or with a wrong one
- **THEN** the server refuses it and the stored key is as it was

#### Scenario: Password of another account
- **WHEN** a recovery administrator sends the hash of the password of the portal owner
- **THEN** the server refuses it as a wrong password

#### Scenario: Attempts blocked
- **WHEN** the attempts of the caller are blocked
- **THEN** the server answers 403 with an error type of its own, other than that of a wrong password, and stores nothing

#### Scenario: List changed
- **WHEN** the list is written with the hash of the caller's password
- **THEN** the server stores it, and without the hash or with a wrong one it refuses the write and the stored list is unchanged

### Requirement: Routes of a recovery administrator are refused to everybody else
The server SHALL refuse every route of a recovery administrator on a SaaS portal and to a caller who is neither the portal owner nor a listed DocSpace administrator, and every such route but those of the list and the creation of the key while the private rooms application is off or the portal has no active recovery key. Being a member of the room SHALL NOT be needed and SHALL NOT be enough. Every such route SHALL accept a browser session only.

#### Scenario: DocSpace administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list calls such a route
- **THEN** the server answers 403

#### Scenario: Member of the room
- **WHEN** a member of the room who is no recovery administrator calls such a route
- **THEN** the server answers 403

#### Scenario: No recovery key
- **WHEN** a route that reads or writes file keys, rooms or entries is called on a portal without an active recovery key
- **THEN** the server refuses it and gives nothing

#### Scenario: API key or token
- **WHEN** a route of the recovery key or of recovery, the coverage summary of the owner among them, is called with an API key or an application token
- **THEN** the server refuses it and changes nothing

#### Scenario: Routes that stay open to every sign-in
- **WHEN** the pin record, the report of the files of a room without an entry for the recovery key or the removal of the own entry is called with an API key or an application token
- **THEN** the server answers as it answers a browser session

#### Scenario: Routes of the rooms and of the check
- **WHEN** anybody but a recovery administrator lists the private rooms of the portal, adds a member, assigns an owner, reads entries or header bytes, deletes entries or records the time of a check
- **THEN** the server answers 403 and changes nothing

## ADDED Requirements

### Requirement: An entry for a key pair the user no longer holds counts as a missing file key
The server SHALL report, in the missing file keys of a room, a file whose stored entry of a member was written for a key pair that member no longer holds, as it reports a file without an entry. The shape of the answer SHALL stay as it is, and the entries of links and the check before a change of the owner SHALL NOT change.

#### Scenario: Member replaced the key
- **WHEN** a member replaced the personal key and the owner asks for the missing file keys of the room
- **THEN** the files whose entries were written for the former pair are listed for that member

#### Scenario: Entries written again
- **WHEN** the owner's client wrote entries for the member's current pair
- **THEN** the answer lists nothing for that member

#### Scenario: Released client
- **WHEN** a client that knows nothing of this change reads the answer
- **THEN** it finds the shape it knows, and writes an entry for the member's current pair wherever its own rules of trust in that member's key let it

### Requirement: A user removes the own file-key entry
The server SHALL let a user remove the own entry of one file of a private room the user can read, one call per file, and nobody else's. After the removal the file SHALL count as missing a key for that user, in the missing file keys of the room and among the files that need access returned.

#### Scenario: Own entry removed
- **WHEN** a member asks to remove the own entry of a file
- **THEN** the entry is gone, and the file is reported as missing a key for that member

#### Scenario: Entry of another user
- **WHEN** a request names another user's entry
- **THEN** nothing of that user is removed

#### Scenario: Room the caller cannot read
- **WHEN** the file lies in a room the caller cannot read, or in no private room
- **THEN** the server refuses the request

#### Scenario: Entry of the recovery key
- **WHEN** a member asks to remove the own entry of a file
- **THEN** the entry stored for the recovery key stays as it is

### Requirement: The keys of a user tell which pair is the active one
The server SHALL give a recovery administrator, with each key pair a user holds now, what the user's own client reads to choose the active pair, so that file keys are returned for the pair the user unlocks.

#### Scenario: User with two pairs
- **WHEN** a recovery administrator reads the keys of a user who holds two pairs
- **THEN** the answer lets the client choose the pair the user's own client chooses

### Requirement: A recovery administrator lists the private rooms of the portal
The server SHALL give a recovery administrator of a portal with an active recovery key the private rooms of the portal in pages by keyset, in ascending order of the room id: for each the id, the title, the owner, whether the owner is disabled or removed, whether it is archived, and the numbers of its encrypted files and of those without an entry for the recovery key. The answer SHALL carry once the number of private rooms and the time of the last finished check, and no file, member or entry.

#### Scenario: Room of an acting owner
- **WHEN** a recovery administrator who is no member reads the list
- **THEN** the room is named with its owner and both counts

#### Scenario: Room whose owner was removed
- **WHEN** the owner of a room was disabled or removed
- **THEN** the room carries that mark

#### Scenario: Archived room
- **WHEN** a private room is archived
- **THEN** it is listed with the mark of the archive

#### Scenario: Pages read one after another
- **WHEN** the list is read page by page, each page after the last room id of the one before
- **THEN** each room is named once, in ascending order of the room id

#### Scenario: Top of the answer
- **WHEN** any page is read
- **THEN** it carries the number of private rooms of the portal and one time of the last finished check, absent when none was reported

### Requirement: A recovery administrator adds a member to a private room
The server SHALL let a recovery administrator add one active user who holds a personal key, and is no guest, to a private room that is not archived, with a role of the room other than the owner's, whether or not the room has an acting owner. It SHALL write an entry into the history of the room, send an email to its acting owner, unless that is the caller, whatever the owner's notification settings, and record the action in the audit trail. It SHALL give that member no file key.

#### Scenario: Member added to a room with an acting owner
- **WHEN** a recovery administrator adds an active user with a personal key
- **THEN** the user is a member with that role, the history of the room names the addition by the organization, and the owner gets an email

#### Scenario: Files of the added member
- **WHEN** the member was added
- **THEN** the files of the room that have an entry for the recovery key count as files that need access returned to that member

#### Scenario: Guest, group or user without a personal key
- **WHEN** the request names a guest, a group, a disabled user or a user without a personal key
- **THEN** the server refuses it and adds nobody

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server refuses the request

#### Scenario: Role of the owner
- **WHEN** the request names the role of the owner
- **THEN** the server refuses it

#### Scenario: Letter to the owner
- **WHEN** the acting owner of the room switched the notifications off
- **THEN** the email is sent all the same, and it names the room by its link and not by its title

#### Scenario: Owner adds a member through this route
- **WHEN** the caller is the acting owner of the room
- **THEN** no email is sent, and the history of the room gets its entry

#### Scenario: Person who is a member already
- **WHEN** the request names a member of the room
- **THEN** the server answers 409, and the membership is unchanged

#### Scenario: Refusals told apart
- **WHEN** the server refuses a person without a personal key, a guest, an archived room or a member
- **THEN** each refusal can be told from the others by the answer

### Requirement: A recovery administrator assigns an owner to a private room whose owner is gone
The server SHALL let a recovery administrator make a member of the room the owner of a private room, archived or not, only while the present owner is disabled or removed, and only when that member already holds the file keys of every file of the room that has an entry for the recovery key. It SHALL write an entry into the history of the room and record the action in the audit trail.

#### Scenario: Owner assigned
- **WHEN** the owner of the room was removed and the named member holds the file keys
- **THEN** the member becomes the owner, and the history of the room names the assignment

#### Scenario: Archived room whose owner is gone
- **WHEN** the room is archived, its owner is disabled, and the named member holds the file keys
- **THEN** the member becomes the owner, and the room stays archived

#### Scenario: Acting owner
- **WHEN** the present owner of the room is an active user
- **THEN** the server answers 422

#### Scenario: Candidate who is a guest or a user
- **WHEN** the named member is a guest or of the user type, whatever their role in the room
- **THEN** the server refuses it with 403 without the type of a missing key, and the owner is unchanged

#### Scenario: Candidate who is no member
- **WHEN** the named user is no member of the room
- **THEN** the server answers 400, and the owner is unchanged

#### Scenario: Candidate without the file keys
- **WHEN** the named user lacks the key of a file that has an entry for the recovery key
- **THEN** the server answers 409, and the owner is unchanged

#### Scenario: Member without a personal key
- **WHEN** the named member holds no personal key
- **THEN** the server answers 403 with the error type of a missing key, and the owner is unchanged

#### Scenario: No list of members
- **WHEN** a recovery administrator who is no member of a room asks for its members
- **THEN** no route of a recovery administrator gives them

### Requirement: A recovery administrator reads the entries of the recovery key of a room
The server SHALL give a recovery administrator the entries stored for the recovery key of the files of one private room, in pages in ascending order of the file id, each with the id of the user who wrote it. It SHALL give no entry stored for a user or a link, and SHALL record nothing in the audit trail for the read.

#### Scenario: Page of entries
- **WHEN** a recovery administrator asks for the entries of a room after a file id
- **THEN** the answer holds the next entries in ascending order of the file id, each with its author

#### Scenario: Room without entries
- **WHEN** no file of the room has an entry for the recovery key
- **THEN** the answer is empty

#### Scenario: Audit
- **WHEN** entries were read
- **THEN** no audit record is written for the read

### Requirement: A recovery administrator reads the header bytes of files that have an entry
The server SHALL give a recovery administrator the first 4096 bytes of each named file of one private room, as base64, for at most 50 files per call and only for files that have an entry for the recovery key, and SHALL record each call in the audit trail with the room and the files.

#### Scenario: File with an entry
- **WHEN** the named file has an entry for the recovery key
- **THEN** its header bytes are given

#### Scenario: More files than the limit
- **WHEN** a call names more than 50 files
- **THEN** the server refuses it and gives nothing

#### Scenario: File without an entry
- **WHEN** the named file has no entry for the recovery key, or lies in another room
- **THEN** nothing is given for it

#### Scenario: Audit
- **WHEN** header bytes were given
- **THEN** one audit record names the caller, the room and the files

### Requirement: A recovery administrator deletes entries of the recovery key
The server SHALL let a recovery administrator delete the entries stored for the recovery key of at most 200 named files of one private room only when the body carries the hash of the password of the caller's own account, SHALL delete no entry of a user or a link, and SHALL record each call in the audit trail. A file whose entry was deleted SHALL be reported as a file without an entry for the recovery key again.

#### Scenario: Entries deleted
- **WHEN** a recovery administrator names files of a room
- **THEN** their entries for the recovery key are gone, and the report of uncovered files lists them

#### Scenario: Password missing or wrong
- **WHEN** the deletion comes without a password hash or with a wrong one
- **THEN** the server refuses it and deletes nothing

#### Scenario: Refusals told apart
- **WHEN** the server refuses a deletion for the password, or because further attempts are blocked, and another for the room
- **THEN** the first two are 403 with an error type of their own each, and the refusal of the room carries neither

#### Scenario: More files than the limit
- **WHEN** a deletion names more than 200 files
- **THEN** the server refuses it and deletes nothing

#### Scenario: Entries of members
- **WHEN** the entries of the recovery key of a file are deleted
- **THEN** the entries of the members and of the links of that file stay as they are

### Requirement: The time of a finished check is stored for the portal
The server SHALL store, in UTC, the time of a finished check a recovery administrator reports with the id of the recovery key checked, SHALL answer 409 for an id that is not the current key's, and SHALL give the last stored time to recovery administrators with the list of the rooms. It SHALL store nothing else of a check.

#### Scenario: Time recorded
- **WHEN** a recovery administrator reports a finished check
- **THEN** the time is stored, and the list of the rooms carries it

#### Scenario: Key that is not current
- **WHEN** the report names the id of a recovery key that was replaced
- **THEN** the server answers 409 and stores no time

#### Scenario: Never checked
- **WHEN** no check was reported
- **THEN** no time is given
