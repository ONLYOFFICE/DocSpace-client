# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A recovery key that has no wraps is replaced by the owner or a recovery administrator`
- TO: `### Requirement: The recovery key is changed by the owner or a recovery administrator`

## MODIFIED Requirements

### Requirement: The recovery key is changed by the owner or a recovery administrator
The server SHALL change the recovery key of a self-hosted portal to a new 32-byte X25519 public key sent by the portal owner or a recovery administrator, whether or not files have entries for the current key, and SHALL answer 200 with the new key under a new id, issued as at creation. The key before it SHALL become a former key that keeps its entries. The request SHALL say whether the words of that key may be known to others. The server SHALL announce the new id to open pages.

#### Scenario: Key without wraps replaced
- **WHEN** the owner or a recovery administrator sends a new public key while no file has an entry for the current recovery key
- **THEN** the server answers 200 with a new id, that public key and the active state, the files settings carry the new key, and the change has ended with the answer

#### Scenario: Key with wraps
- **WHEN** a new public key is sent while files have entries for the current recovery key
- **THEN** the server answers 200 with the new key, every one of those entries is stored as before under the id of the former key, and those files count as files without an entry for the active key

#### Scenario: Change not ended
- **WHEN** a new public key is sent while an entry of a former key is stored, of a file outside the private rooms too
- **THEN** the server answers 409 and the stored keys stay as they were

#### Scenario: Entry written at the same moment
- **WHEN** an entry for the current key is written while the key is changed
- **THEN** it is stored under the former id before the change, or its id is among the skipped after it, and it is never stored under the new id

#### Scenario: No key to replace
- **WHEN** the request is sent on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Disabled key
- **WHEN** the request is sent while the key is disabled
- **THEN** the server answers 409 and changes nothing

#### Scenario: Replacement by somebody else or on SaaS
- **WHEN** anybody but the portal owner and the recovery administrators sends the request, or it is sent on a SaaS portal
- **THEN** the server answers 403 and replaces nothing

#### Scenario: Public key refused
- **WHEN** the public key is one the creation refuses
- **THEN** the server answers 400 and replaces nothing

#### Scenario: The public key the portal already has
- **WHEN** the public key of the current recovery key is sent, as after a lost answer
- **THEN** the server answers 200 with the current key and changes nothing

### Requirement: The entry of the recovery key is written once per file
The server SHALL store the file-key entry of the active recovery key only when the file has none for that key, and SHALL keep a stored one without failing the request or the entries of the other recipients. It SHALL accept that entry only as a version 3 wrap whose maker's id is the caller's and whose key id is the id of the recovery key. While the portal has no active recovery key, an entry for that id SHALL be skipped as one for an unknown recipient.

#### Scenario: First entry for the recovery key
- **WHEN** a room member with create rights writes entries for the members and one for the active recovery key of a file that has none
- **THEN** all of them are stored, and the recovery key is in neither list of the answer

#### Scenario: Entry already stored
- **WHEN** a write carries an entry for the recovery key of a file that already has one, with entries for members
- **THEN** the stored entry of the recovery key keeps its value, the entries of the members are stored, the request succeeds and the id of the recovery key is in the list of entries already stored

#### Scenario: Two writes at once
- **WHEN** two requests write an entry for the recovery key of the same file at the same time
- **THEN** one entry is stored and neither request fails

#### Scenario: Value that is no version 3 wrap
- **WHEN** the entry for the recovery key holds a version 2 wrap or a value that is not 102 bytes
- **THEN** the server answers 400 and stores no entry, for the recovery key or for anybody else

#### Scenario: Wrap that names another maker
- **WHEN** the entry for the recovery key is a version 3 wrap whose maker's id is not the id of the caller
- **THEN** the server answers 400 and stores no entry

#### Scenario: Key id that is not the recovery key's
- **WHEN** the entry for the recovery key names a key id other than the id of the recovery key
- **THEN** the server answers 400 and stores no entry, and in a batch the item of that file carries the refusal

#### Scenario: No active recovery key
- **WHEN** a write names the id of a recovery key that does not exist or is not active
- **THEN** that id is reported as skipped and the other entries are stored

#### Scenario: Key replaced since it was read
- **WHEN** the recovery key is replaced between the read of the files settings and a write of an entry for it
- **THEN** no entry is stored under the former id, that id is reported as skipped and the other entries are stored; an entry stored before the change stays under the former id

#### Scenario: Caller without create rights
- **WHEN** a viewer of the room writes an entry for the recovery key
- **THEN** the server answers 403 and stores nothing

#### Scenario: File with an entry of the former key
- **WHEN** a member writes an entry for the active recovery key of a file that has one for the former key only
- **THEN** it is stored, and the entry of the former key stays as it is

### Requirement: A recovery administrator reads what a user needs returned

The server SHALL give a recovery administrator, for a user of the portal: the private rooms of the user that have files that need access, with their titles, the number of files that need access and the number of those that have an entry for the recovery key; the ids of such files of one room, page by page in ascending order; and the public keys of the user with their ids. A file needs access when the user holds no entry for a key of the current set, or only one issued with a former recovery key.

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

#### Scenario: Entry issued with a former key
- **WHEN** the only entry of the user for a file names a former recovery key as its sender
- **THEN** the file needs access

#### Scenario: Entry issued with the current key
- **WHEN** the entry of the user names the current recovery key as its sender
- **THEN** the file does not need access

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
- **WHEN** an element names a file the user already holds an entry for under a current key that was not issued with a former recovery key, as in a batch sent twice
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

#### Scenario: Entry issued with a former key replaced
- **WHEN** an element names a file whose entry of the user was issued with a former recovery key
- **THEN** the entry sent takes its place in one step, and the user is at no moment without an entry

#### Scenario: User replaced the entry meanwhile
- **WHEN** the user's own client replaced the issued entry before the element is stored
- **THEN** that element is answered 409 and the user's own entry is unchanged

#### Scenario: Entry issued with a former key sent
- **WHEN** an element carries an entry issued with a former recovery key, as when the key was changed during a recovery
- **THEN** that element is answered 409 and not stored, and the others are stored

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

#### Scenario: Change of the key not ended
- **WHEN** the active key is sent to be disabled while an entry of a former key is stored
- **THEN** the server answers 409 and the key stays active

### Requirement: A recovery administrator assigns an owner to a private room

The server SHALL let a recovery administrator make a member of the room the owner of a private room, archived or not, whether or not the present owner is active, and only when that member already holds the file keys of every file of the room that has an entry for the recovery key or for the key replaced last. It SHALL write an entry into the history of the room and record the action in the audit trail.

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

## ADDED Requirements

### Requirement: The files settings name the date of the recovery key and the former keys
The server SHALL add to the recovery key of the files settings the time the key was created and the ids of the former keys of the portal, each with the mark that its words may be known to others when the change said so. For a recovery administrator alone it SHALL add the delay between disabling and deletion and, while entries of a former key are stored, the id and the public key of that key and the time of the change.

#### Scenario: Signed-in user
- **WHEN** a user who is no recovery administrator reads the files settings after a change
- **THEN** the answer names the time of the current key and the ids of the former keys with their marks, and neither the public key of a former key nor the delay

#### Scenario: Recovery administrator during a change
- **WHEN** a recovery administrator reads them while an entry of the former key is stored
- **THEN** the answer also carries the id and the public key of that key and the time of the change

#### Scenario: Change ended
- **WHEN** the last entry of the former key was deleted
- **THEN** the public key of the former key is given to nobody, and its id and its mark stay among the former keys

#### Scenario: Portal without a recovery key
- **WHEN** the portal has no recovery key
- **THEN** the answer is what it was before, and it names no former key

#### Scenario: Key stored without its time
- **WHEN** the portal holds a key stored without the time of its creation
- **THEN** the answer carries the key without that time

### Requirement: A mark of known words is given with the change and stays
The server SHALL store the mark that the words of a former key may be known to others only as the change of the key says it, SHALL keep it for as long as the portal exists, and SHALL offer no way to take it back or to give it later.

#### Scenario: Change with the mark
- **WHEN** the key is changed with the mark
- **THEN** every later answer of the files settings that carries a recovery key names that former key with the mark, after the end of the change too

#### Scenario: Repeated request
- **WHEN** the same public key is sent again with another mark
- **THEN** the stored mark is unchanged

### Requirement: The entries of a former key stay until the portal owner deletes them
The server SHALL keep the entries stored for a former key through every other write, and SHALL delete all of them for the portal owner alone, with the id of that key and the hash of the password of the owner's account. It SHALL answer 204 only when none is left; the change of the key has ended then. It SHALL delete no entry of the current key, of a user or of a link, and SHALL record the call in the audit trail and announce it.

#### Scenario: Deleted
- **WHEN** the owner sends the id of the former key and the right password
- **THEN** no entry of that key is stored when the answer comes, and the current key can be disabled or changed again

#### Scenario: Somebody else
- **WHEN** a listed recovery administrator sends the request
- **THEN** the server answers 403 and deletes nothing

#### Scenario: Password missing or wrong
- **WHEN** the request comes without a password hash or with a wrong one
- **THEN** the server refuses it as it refuses a change of the key, and deletes nothing

#### Scenario: Another id
- **WHEN** the id is not that of the key replaced last
- **THEN** the server answers 409 and deletes nothing

#### Scenario: Answer lost
- **WHEN** the owner repeats the call for the key replaced last after its entries were deleted
- **THEN** the server answers 204, and the audit trail gets no second record

#### Scenario: Deletion broken off
- **WHEN** a deletion fails
- **THEN** the change has not ended, every entry of the former key is still stored, and a repeated call deletes them

#### Scenario: Entries issued with the former key
- **WHEN** the entries of the former key are deleted
- **THEN** the entries the users got with it stay as they are

### Requirement: A recovery administrator reads what still rests on the former key
The server SHALL give a recovery administrator, for one private room, the entries of the former key of those files that have none for the current key, in pages in ascending order of the file id, each with the id of its author, and the first 4096 bytes of at most 50 such files per call. Archived rooms SHALL be served like any other. Each page with entries and each call for headers SHALL be recorded in the audit trail.

#### Scenario: Page of entries
- **WHEN** a recovery administrator asks for the entries of the former key in a room after a file id
- **THEN** the answer holds the next entries in ascending order of the file id

#### Scenario: File with both entries
- **WHEN** a file has an entry for the former key and one for the current key
- **THEN** it is not in the answer

#### Scenario: No former key
- **WHEN** no entry of a former key is stored on the portal, or the id is neither that of the former key nor that of the current one
- **THEN** the server answers 404

### Requirement: A recovery administrator writes entries for the current key in a room
The server SHALL store entries for the current recovery key that a recovery administrator sends for files of one private room, archived ones included, whether or not the administrator is a member: at most 200 per request, each only for a file that has an entry of the former key and none of the current one, and each a version 3 wrap that names the caller as its maker. It SHALL answer per element, SHALL keep the entries of the former key and SHALL record each request in the audit trail.

#### Scenario: Entries stored
- **WHEN** a recovery administrator sends entries for files that rest on the former key only
- **THEN** they are stored, and both entries of each file exist

#### Scenario: Entry written meanwhile
- **WHEN** a member wrote an entry for the current key of a file before the element is stored
- **THEN** that element is answered 409, the stored entry is unchanged and the others are stored

#### Scenario: File without an entry of the former key
- **WHEN** an element names a file of the room that has none
- **THEN** that element is answered 404 and nothing is stored for it

#### Scenario: File outside the room
- **WHEN** an element names a file that is no encrypted file of the room
- **THEN** that element is refused and the others are stored

#### Scenario: Wrap of another maker or format
- **WHEN** an element holds a value that is no version 3 wrap, or one that names another maker
- **THEN** that element is answered 400 and nothing is stored for it

#### Scenario: Another key id
- **WHEN** the request names an id that is not that of the current key
- **THEN** the server answers 409 and stores nothing

#### Scenario: Anybody else
- **WHEN** a member of the room who is no recovery administrator sends the request
- **THEN** the server answers 403 and stores nothing

### Requirement: The coverage counts the files that rest on the former key only
The server SHALL add to the summary of the coverage and to each room of the list of private rooms the number of encrypted files that have an entry for the former key and none for the current one. These files SHALL also count as files without an entry for the active key. The number SHALL be 0 while no entry of a former key is stored.

#### Scenario: Right after a change
- **WHEN** the key of a portal with prepared files was changed and nothing was written since
- **THEN** the number equals the number of files that were prepared

#### Scenario: File prepared for both
- **WHEN** a file has an entry for each of the two keys
- **THEN** it is counted as prepared and not among the files that rest on the former key

#### Scenario: Archived room
- **WHEN** such a file lies in an archived room
- **THEN** it is counted

### Requirement: The people who hold entries issued with a former key are listed
The server SHALL give a recovery administrator, in pages, the ids of the active users who hold a file-key entry that names a former recovery key as its sender, each with the number of such files in private rooms. It SHALL give no file id, no key and no entry.

#### Scenario: User with an issued entry
- **WHEN** a user holds an entry issued with a former key
- **THEN** the user is named with the number of files

#### Scenario: Entry replaced by the user
- **WHEN** the user's client replaced the last such entry by the user's own
- **THEN** the user is not named

#### Scenario: Anybody else
- **WHEN** a caller who is no recovery administrator asks
- **THEN** the server answers 403
