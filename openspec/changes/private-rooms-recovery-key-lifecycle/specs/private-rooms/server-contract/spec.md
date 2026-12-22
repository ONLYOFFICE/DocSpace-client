## ADDED Requirements

### Requirement: The recovery key is disabled, enabled and deleted

The server SHALL disable an active recovery key for a recovery administrator, and enable or delete a disabled one for the portal owner alone, each with the id of the key and the hash of the caller's password. It SHALL answer 409 for another id or a state the call does not fit, and 409 to enabling once the deletion date has come. A deletion SHALL remove every entry of the key before it answers 204.

#### Scenario: Disabled
- **WHEN** a listed recovery administrator disables the key
- **THEN** the answer carries the disabled state and a deletion date 7 days later

#### Scenario: Enabled by somebody else
- **WHEN** a listed recovery administrator enables or deletes the key
- **THEN** the server answers 403 and changes nothing

#### Scenario: Deleted
- **WHEN** the owner deletes the disabled key
- **THEN** no entry of the key is stored when the answer comes, the settings carry no key, and a new one can be created

#### Scenario: Key not disabled
- **WHEN** the owner deletes an active key
- **THEN** the server answers 409 and removes nothing

#### Scenario: SaaS
- **WHEN** any of the three is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: New key before the end
- **WHEN** a public key is sent to create or replace while the key is disabled
- **THEN** the server answers 409

### Requirement: A disabled recovery key takes and gives no entry

The server SHALL store no entry for a disabled recovery key, SHALL name its id among the skipped recipients, and SHALL answer 404 on every route that needs an active key. It SHALL go on giving users the entries issued with the key earlier.

#### Scenario: Upload while the key is disabled
- **WHEN** a file-key write names the disabled key next to a member
- **THEN** the member's entry is stored and the id of the key is among the skipped

#### Scenario: Rooms, summary, recovery
- **WHEN** a recovery administrator asks for the rooms, the summary or the files of a user
- **THEN** the server answers 404

### Requirement: The time the words were checked is stored for the portal

The server SHALL store, in UTC, the time a recovery administrator reports that the words of the key with the named id were checked, SHALL answer 409 for an id that is not the current key's, and SHALL give the time to recovery administrators in the files settings. It SHALL take no word.

#### Scenario: Time recorded
- **WHEN** a recovery administrator reports a check
- **THEN** the time is stored and the settings carry it

#### Scenario: Key that is not current
- **WHEN** the report names a replaced key
- **THEN** the server answers 409 and stores nothing

## MODIFIED Requirements

### Requirement: The files settings carry the recovery key of the portal

The server SHALL include in the answer of the files settings request the recovery key of the portal, with its id, its 32-byte public key and its state, active or disabled, for a signed-in user, a guest included, of a self-hosted portal that has one. It SHALL leave the field out when the portal has no recovery key or its key was deleted, on SaaS, and for a visitor of an external link. It SHALL NOT return a fingerprint, a private key or a secret.

#### Scenario: Portal with a recovery key
- **WHEN** a signed-in user of a self-hosted portal with an active recovery key reads the files settings
- **THEN** the answer holds the id, the public key and the active state of that key

#### Scenario: Portal without a recovery key
- **WHEN** a user reads the files settings of a portal that never created a recovery key
- **THEN** the answer has no recovery key field and is otherwise what it was before

#### Scenario: SaaS
- **WHEN** the files settings of a SaaS portal are read
- **THEN** the answer has no recovery key field

#### Scenario: Visitor of an external link
- **WHEN** the files settings are read with the key of an external link and no session
- **THEN** the answer has no recovery key field

#### Scenario: Disabled key
- **WHEN** the key is disabled and a recovery administrator, and then a user, read the files settings
- **THEN** both answers carry the disabled state, and only the first names who disabled it, when, and the date of the deletion

#### Scenario: Words checked
- **WHEN** the words were checked
- **THEN** the answer of a recovery administrator carries the time, and that of a user does not

### Requirement: The coverage of the portal is summarised for recovery administrators

The server SHALL answer a recovery administrator of a self-hosted portal with the number of encrypted files of private rooms, of those without an entry for the active recovery key and of those whose entry is not older than the last check, for the portal and, page by page, for each room that has such files, with the room's id and title, whether it is archived, the id of its owner and whether that owner was removed. It SHALL NOT return a file id, a key or a wrap.

#### Scenario: Portal with uncovered files
- **WHEN** the owner or a listed recovery administrator asks for the summary
- **THEN** the totals count every private room, and the list holds only rooms with uncovered files, each with its id and its title

#### Scenario: After a pass
- **WHEN** every member who may create has covered the files they hold keys for
- **THEN** the number of uncovered files is the number of files no such member holds a key for

#### Scenario: Summary for somebody else or on SaaS
- **WHEN** anybody but a recovery administrator asks, or the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Summary without a recovery key
- **WHEN** the owner asks on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Never checked
- **WHEN** no check of the current key was recorded
- **THEN** every file with an entry counts as not checked

#### Scenario: Entry stored in the second of the check
- **WHEN** an entry was stored in the same second as the last check
- **THEN** its file counts as not checked

### Requirement: A recovery administrator lists the private rooms of the portal

The server SHALL give a recovery administrator of a portal with an active recovery key the private rooms of the portal in pages by keyset, in ascending order of the room id: for each the id, the title, the owner, whether the owner is disabled or removed, whether it is archived, and the numbers of its encrypted, uncovered and not checked files. The answer SHALL carry once the number of private rooms and the time of the last finished check, and no file, member or entry.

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

### Requirement: A recovery administrator reads what a user needs returned

The server SHALL give a recovery administrator, for a user of the portal: the private rooms of the user that have files that need access, with their titles, the number of files that need access and the number of those that have an entry for the recovery key; the ids of such files of one room, page by page in ascending order; and the public keys of the user with their ids. A file needs access when the user holds no file-key entry made for a key of the user's current set.

#### Scenario: Rooms of a user
- **WHEN** a recovery administrator asks for the rooms of a user who replaced the personal key
- **THEN** every room the user can read, archived ones with their mark included, that has files that need access is named with its two counts

#### Scenario: Files of a room
- **WHEN** a recovery administrator asks for the files of one of those rooms after an id
- **THEN** the server answers the next ids of files that need access and have an entry for the recovery key

#### Scenario: Keys of a user
- **WHEN** a recovery administrator asks for the keys of a user
- **THEN** the server answers the public keys of the user's current set with their ids, and no private key

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server answers for its files as for any other room

### Requirement: A recovery administrator stores file keys for a user

The server SHALL store the file-key entries a recovery administrator sends for a user and one room, one entry per file and at most 200 per request, each for an encrypted file of a room the user may read and under a key id of the user's current set, and SHALL answer per element. It SHALL answer 409 for a file that needs no access. It SHALL record each request in the audit trail, SHALL NOT raise the event of a member writing file keys and SHALL announce nothing to the user.

#### Scenario: Entries stored
- **WHEN** a recovery administrator sends entries for files of the user under a current key id of the user
- **THEN** each is stored as the user's entry of that file, and the user reads it as an own entry

#### Scenario: Key id outside the user's set
- **WHEN** an element names a key id the user does not hold now
- **THEN** that element is refused and the others are stored

#### Scenario: File outside the room
- **WHEN** an element names a file that is no encrypted file of the room, among others
- **THEN** that element is refused and the others are stored

#### Scenario: File that needs no access
- **WHEN** an element names a file the user already holds an entry for under a current key, as in a batch sent twice
- **THEN** that element is answered 409 and the stored entry is unchanged

#### Scenario: No announcement
- **WHEN** entries were stored for a user whose page is open
- **THEN** no socket event about them reaches that page

#### Scenario: File without an entry for the recovery key
- **WHEN** an element names a file of the room that has no entry for the recovery key
- **THEN** that element is refused with 404 and the others are stored

#### Scenario: Archived room
- **WHEN** the room is archived and the user is its member
- **THEN** the entries are stored

#### Scenario: User removed meanwhile
- **WHEN** the user is removed from the room while the request is handled
- **THEN** the elements are refused with 403 and the user holds none of the entries

### Requirement: A recovery administrator assigns an owner to a private room

The server SHALL let a recovery administrator make a member of the room the owner of a private room, archived or not, whether or not the present owner is active, and only when that member already holds the file keys of every file of the room that has an entry for the recovery key. It SHALL write an entry into the history of the room and record the action in the audit trail.

#### Scenario: Owner assigned
- **WHEN** the owner of the room was removed and the named member holds the file keys
- **THEN** the member becomes the owner, and the history of the room names the assignment

#### Scenario: Archived room whose owner is gone
- **WHEN** the room is archived, its owner is disabled, and the named member holds the file keys
- **THEN** the member becomes the owner, and the room stays archived

#### Scenario: Acting owner
- **WHEN** the present owner of the room is an active user and the named member holds the file keys
- **THEN** the member becomes the owner, and the former owner becomes a room manager and gets an email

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

#### Scenario: Present owner named
- **WHEN** the named user is the present owner
- **THEN** the server answers 200 and changes nothing

### Requirement: A recovery administrator reads the entries of the recovery key of a room

The server SHALL give a recovery administrator the entries stored for the recovery key of the files of one private room, in pages in ascending order of the file id, each with the id of the user who wrote it. It SHALL give no entry stored for a user or a link, and SHALL record each page with entries in the audit trail before it answers.

#### Scenario: Page of entries
- **WHEN** a recovery administrator asks for the entries of a room after a file id
- **THEN** the answer holds the next entries in ascending order of the file id, each with its author

#### Scenario: Room without entries
- **WHEN** no file of the room has an entry for the recovery key
- **THEN** the answer is empty

#### Scenario: Audit
- **WHEN** entries were read
- **THEN** one audit record names the caller, the room and the files of the page, and an empty page leaves none

### Requirement: The recovery key and the list are changed with the caller's password

The server SHALL create, replace, disable, enable or delete the recovery key of a portal, and SHALL change the list of recovery administrators, only when the request carries the hash of the password of the caller's own account as the sign-in sends it, and the hash is that account's. It SHALL refuse a missing hash with one answer and a wrong password, also of a caller who signs in through SSO or LDAP and has set no password of the portal, with another, and SHALL store nothing in either case.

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

#### Scenario: Attempts from several addresses
- **WHEN** the caller sends wrong passwords from several addresses
- **THEN** they count together

### Requirement: The caller's own file keys of several files are read in one request

The server SHALL answer a request on a self-hosted portal that names several files with numeric ids with one item per file: the wrapped file keys stored for the caller in the shape of the read for one file with the address of the file's content, or the refusal of a file the caller cannot read. It SHALL NOT return a wrap stored for another recipient, the recovery key included.

#### Scenario: Own keys of several files
- **WHEN** a member requests the keys of three files the member can read
- **THEN** the answer holds, per file, the wraps stored for that member and no other

#### Scenario: File with an entry for the recovery key
- **WHEN** one of the files has an entry for the recovery key
- **THEN** that entry is not in the answer

#### Scenario: File the caller cannot read
- **WHEN** one of the files is unreadable to the caller
- **THEN** its item carries the refusal and no keys, and the items of the other files hold their keys

#### Scenario: File named twice in a read
- **WHEN** the request names one file twice
- **THEN** the answer has one item for it

#### Scenario: Batch read on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

## RENAMED Requirements

- FROM: `### Requirement: The coverage of the portal is summarised for its owner`
- TO: `### Requirement: The coverage of the portal is summarised for recovery administrators`
- FROM: `### Requirement: A recovery administrator assigns an owner to a private room whose owner is gone`
- TO: `### Requirement: A recovery administrator assigns an owner to a private room`
