# Spec Delta

## ADDED Requirements

### Requirement: The portal owner keeps a list of recovery administrators
The server SHALL keep for a self-hosted portal with an active recovery key a list of recovery administrators that only the portal owner changes and that only DocSpace administrators can be named in. The portal owner SHALL always be one without being stored. A person who stops being a DocSpace administrator, is disabled or is removed SHALL stop being one at once and SHALL be dropped from the list. The list SHALL be read by the portal owner and by the administrators it names.

#### Scenario: Owner writes the list
- **WHEN** the portal owner sends the whole list with DocSpace administrators only
- **THEN** the server stores it, and reading it gives those administrators

#### Scenario: Somebody who is no DocSpace administrator named
- **WHEN** the list names a user who is no DocSpace administrator
- **THEN** the server refuses the request and the stored list is unchanged

#### Scenario: Written by somebody else
- **WHEN** anybody but the portal owner writes the list
- **THEN** the server answers 403

#### Scenario: Read by an administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list reads it
- **THEN** the server answers 403

#### Scenario: A change of the list is announced
- **WHEN** the portal owner writes a list that differs from the stored one
- **THEN** the server sends `s:change-recovery-key-admins`, without a value, to the portal owner and to every user of the new and of the former list, and the same list written again sends nothing

#### Scenario: A list cut down is announced
- **WHEN** the stored list loses an administrator who was disabled, or one who was demoted when the list is next read
- **THEN** the server sends `s:change-recovery-key-admins` to the portal owner and to every user of the former list

#### Scenario: Administrator demoted or disabled
- **WHEN** a listed administrator is demoted or disabled and then calls a route of a recovery administrator
- **THEN** the server answers 403, and promoted again the person is no recovery administrator until the portal owner lists them again

#### Scenario: SaaS portal
- **WHEN** the list is read or written on a SaaS portal
- **THEN** the server answers 403

#### Scenario: No active key
- **WHEN** the list is read or written on a self-hosted portal without an active recovery key
- **THEN** the server answers 404

### Requirement: The files settings say whether the caller is a recovery administrator
The server SHALL carry, inside the recovery key of the files settings, a boolean that is true for the portal owner and for a DocSpace administrator of the list of recovery administrators, and SHALL leave it out for everybody else.

#### Scenario: Portal owner
- **WHEN** the portal owner reads the files settings of a portal with a recovery key
- **THEN** the boolean is true

#### Scenario: Listed administrator
- **WHEN** a listed DocSpace administrator reads them
- **THEN** the boolean is true

#### Scenario: Anybody else
- **WHEN** an administrator outside the list, a room administrator, a user or a guest reads them
- **THEN** the boolean is absent

### Requirement: Creating and replacing the recovery key needs the owner's password
The server SHALL create or replace the recovery key of a portal only when the request carries, next to the public key, the hash of the password of the portal owner's account as the sign-in sends it, and the hash is the account's. It SHALL refuse a missing hash with one answer and a wrong password, also of an owner who signs in through SSO or LDAP and has set no password of the portal, with another, and SHALL store nothing in either case.

#### Scenario: Password correct
- **WHEN** the portal owner creates or replaces the key with the hash of the account's password
- **THEN** the server answers as it does for the creation and the replacement

#### Scenario: Password missing or wrong
- **WHEN** the request comes without a password hash or with a wrong one
- **THEN** the server refuses it and the stored key is as it was

### Requirement: A recovery administrator reads what a user needs returned
The server SHALL give a recovery administrator, for a user of the portal: the private rooms of the user that have files that need access, with their titles, the number of files that need access and the number of those that have an entry for the recovery key; the ids of such files of one room, page by page in ascending order; and the public keys of the user with their ids. A file needs access when the user holds no file-key entry made for a key of the user's current set.

#### Scenario: Rooms of a user
- **WHEN** a recovery administrator asks for the rooms of a user who replaced the personal key
- **THEN** every room the user can read that is not archived and has files that need access is named with its two counts

#### Scenario: Files of a room
- **WHEN** a recovery administrator asks for the files of one of those rooms after an id
- **THEN** the server answers the next ids of files that need access and have an entry for the recovery key

#### Scenario: Keys of a user
- **WHEN** a recovery administrator asks for the keys of a user
- **THEN** the server answers the public keys of the user's current set with their ids, and no private key

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server refuses the request for its files

### Requirement: A recovery administrator is given the organization's entries of a user's files
The server SHALL give a recovery administrator the entries stored for the recovery key of the files of one room named in a request, at most 200 files, only when the named user may read the room, and only for files that still need access; any other file named SHALL be left out of the answer, and SHALL record each such request in the audit trail with the administrator, the user and the files. It SHALL NOT give an entry stored for any other recipient.

#### Scenario: Entries given
- **WHEN** a recovery administrator names files of a room the user may read and that need access
- **THEN** the server answers the entry of the recovery key of each file that has one

#### Scenario: Room the user may not read
- **WHEN** the room is archived or not the user's to read
- **THEN** the server refuses the request and gives no entry

#### Scenario: File that needs no access
- **WHEN** a named file already has an entry of the user for a current key, or is no encrypted file of the room
- **THEN** that file is left out of the answer, and the other files are answered

#### Scenario: Too many files
- **WHEN** the request names more than 200 files
- **THEN** the server refuses it

#### Scenario: Audit
- **WHEN** entries were given
- **THEN** the audit trail holds one event for the request, and the history of the room and of the files holds none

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

### Requirement: Routes of a recovery administrator are refused to everybody else
The server SHALL refuse every route of a recovery administrator on a SaaS portal, while the private rooms application is off, while the portal has no active recovery key, and to a caller who is neither the portal owner nor a listed DocSpace administrator. Being a member of the room SHALL NOT be needed and SHALL NOT be enough.

#### Scenario: DocSpace administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list calls such a route
- **THEN** the server answers 403

#### Scenario: Member of the room
- **WHEN** a member of the room who is no recovery administrator calls such a route
- **THEN** the server answers 403

#### Scenario: No recovery key
- **WHEN** such a route is called on a portal without an active recovery key
- **THEN** the server refuses it and gives nothing

### Requirement: A file-key write names the recipients whose entry the caller may not replace
The server SHALL, in the answer of the write of file keys for one file and in each element of the batch write, name the recipients whose stored entry the caller may not replace, apart from the skipped ones, and SHALL store the entries of the other recipients. A member with the right to add content SHALL replace the own stored entry; a member without that right SHALL write no entry, the own one included.

#### Scenario: Own entry replaced
- **WHEN** a member who may add content writes an entry for the own user id and current key id over a stored one
- **THEN** the stored entry is the new one

#### Scenario: Member without the right to add content
- **WHEN** a member who may only read writes an entry, the own one included
- **THEN** the server refuses it and the stored entry is unchanged

#### Scenario: Another member's entry
- **WHEN** a write holds an entry for a recipient whose stored entry the caller may not replace, among others
- **THEN** that recipient is named among the refused, and the other entries are stored

## MODIFIED Requirements

### Requirement: No administrative recovery endpoints
The server SHALL NOT expose an endpoint that gives an administrator, the portal owner included, a user's private key, a file key, or a wrapped file key stored for a user or a link. The registration of the public half of a recovery key is not such an endpoint. On a self-hosted portal with an active recovery key, a recovery administrator is given the entries stored for the recovery key and nothing else.

#### Scenario: Recovery requested
- **WHEN** a client calls an administrative recovery endpoint on a portal without a recovery key or on SaaS
- **THEN** the server refuses it and gives no key and no wrap

#### Scenario: Recovery key registered
- **WHEN** the portal owner registers the public half of a recovery key
- **THEN** the answer holds the id, the public key and the state of that key, and no private key, file key or wrap

#### Scenario: Entries of the recovery key
- **WHEN** a recovery administrator asks for the entries of a user's files
- **THEN** the answer holds entries stored for the recovery key only, and none stored for a user or a link
