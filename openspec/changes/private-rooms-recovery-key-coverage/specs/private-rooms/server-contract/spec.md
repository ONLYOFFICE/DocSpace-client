# Spec Delta

## ADDED Requirements

### Requirement: The portal owner replaces a recovery key that has no wraps
The server SHALL replace the recovery key of a self-hosted portal with a new 32-byte X25519 public key sent by the portal owner, only while no file-key entry is stored under the id of the current key, and SHALL answer 200 with the new key under a new id, issued as at creation. An entry written at the same moment SHALL NOT be left under the former id. The server SHALL announce the new id to open pages.

#### Scenario: Key without wraps replaced
- **WHEN** the owner sends a new public key while no file has an entry for the current recovery key
- **THEN** the server answers 200 with a new id, that public key and the active state, and the files settings carry the new key

#### Scenario: Key with wraps
- **WHEN** the owner sends a new public key while a file has an entry for the current recovery key
- **THEN** the server answers 409 and the stored key stays as it was

#### Scenario: No key to replace
- **WHEN** the request is sent on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Replacement by somebody else or on SaaS
- **WHEN** anybody but the portal owner sends the request, or it is sent on a SaaS portal
- **THEN** the server answers 403 and replaces nothing

#### Scenario: Public key refused
- **WHEN** the public key is one the creation refuses
- **THEN** the server answers 400 and replaces nothing

#### Scenario: The public key the portal already has
- **WHEN** the owner sends the public key of the current recovery key
- **THEN** the server answers 200 with the current key and changes nothing

### Requirement: Files of a room without an entry for the recovery key are reported
The server SHALL report, to a member who may create in an active private room of a self-hosted portal, the ids of the files of the room, subfolders included, that hold an entry of the caller and none for the active recovery key, in ascending order, page by page after a given file id, with a mark that more follow. It SHALL refuse an archived room and answer an empty list while the portal has no active recovery key, and SHALL leave the report of missing member keys as it is.

#### Scenario: Uncovered file the caller holds a key for
- **WHEN** a member with create rights asks for a room that holds such a file
- **THEN** the answer lists its id, and no longer lists it once the entry for the recovery key is written

#### Scenario: File the caller holds no key for
- **WHEN** a file of the room has no entry for the recovery key and none for the caller
- **THEN** the answer does not list it

#### Scenario: Next page
- **WHEN** the caller asks again with the last id of the previous page
- **THEN** the answer goes on after that id, and covered files falling out of the selection cause no file to be left out

#### Scenario: Page size over the limit
- **WHEN** the caller asks for more files in one page than the limit
- **THEN** the server answers 400

#### Scenario: Viewer or outsider
- **WHEN** a viewer of the room or a user who is not a member asks
- **THEN** the server answers 403

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server answers 403

#### Scenario: No active key
- **WHEN** the portal has no active recovery key
- **THEN** the server answers 200 with an empty list

#### Scenario: Report on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Room that is not private
- **WHEN** the id names a room that is not private, or a folder inside a room
- **THEN** the server answers 400

#### Scenario: Unknown room
- **WHEN** the id names no room
- **THEN** the server answers 404

### Requirement: The coverage of the portal is summarised for its owner
The server SHALL answer the owner of a self-hosted portal with the number of encrypted files of private rooms and the number of those without an entry for the active recovery key, for the portal and, page by page, for each room that has such files, with the room's id and title, whether it is archived, the id of its owner and whether that owner was removed. It SHALL NOT return a file id, a key or a wrap.

#### Scenario: Portal with uncovered files
- **WHEN** the owner asks for the summary
- **THEN** the totals count every private room, and the list holds only rooms with uncovered files, each with its id and its title

#### Scenario: After a pass
- **WHEN** every member who may create has covered the files they hold keys for
- **THEN** the number of uncovered files is the number of files no such member holds a key for

#### Scenario: Summary for somebody else or on SaaS
- **WHEN** anybody but the portal owner asks, or the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Summary without a recovery key
- **WHEN** the owner asks on a portal without a recovery key
- **THEN** the server answers 404

### Requirement: A user's pin record of the recovery key is stored as an opaque value
The server SHALL store for a signed-in user of a self-hosted portal one value the user's browser sends, as base64 of at most 1024 bytes, and SHALL return it to that user only, whether or not the portal has a recovery key and whether or not the private rooms application is on. It SHALL NOT interpret the value, SHALL answer an empty object when none is stored, and SHALL remove it with the user's settings when the user is removed.

#### Scenario: Value written and read
- **WHEN** a user writes a value and reads it back
- **THEN** the server answers 200 with that value both times

#### Scenario: Nothing stored
- **WHEN** a user who never wrote a value reads it
- **THEN** the server answers 200 with an empty object

#### Scenario: Value too long or not base64
- **WHEN** the value is missing, empty, not canonical base64 or decodes to more than 1024 bytes
- **THEN** the server answers 400 and keeps the value stored before

#### Scenario: Another user's value
- **WHEN** a second user reads after the first one wrote a value
- **THEN** the second user gets an empty object, and no request reads or writes the value of another user

#### Scenario: Link visitor
- **WHEN** the request comes with the key of an external link and no session
- **THEN** the server answers 401

#### Scenario: Pin record on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Portal without a recovery key
- **WHEN** a signed-in user writes and reads a value on a portal without a recovery key, or with the private rooms application off
- **THEN** the server stores and returns it as on any portal

## MODIFIED Requirements

### Requirement: The portal owner creates the recovery key from its public half
The server SHALL create the recovery key of a self-hosted portal from a 32-byte X25519 public key sent by the portal owner, SHALL assign it an id that names no user, group, link or stored file-key entry, and SHALL answer 201 with the key as the files settings carry it. It SHALL take no private key and no secret, SHALL refuse a public key with which the X25519 exchange gives an all-zero result, and SHALL create nothing on any other request.

#### Scenario: Owner creates the key
- **WHEN** the owner of a self-hosted portal without a recovery key sends a 32-byte public key
- **THEN** the server answers 201 with the id it assigned, that public key and the active state, and the files settings carry the key from then on

#### Scenario: Key already exists
- **WHEN** the owner sends a public key while the portal has a recovery key, active or waiting for its removal
- **THEN** the server answers 409 and the stored key stays as it was

#### Scenario: Not the owner
- **WHEN** a DocSpace admin, a room admin, a user or a guest sends the request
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

### Requirement: A change of the recovery key is announced to open pages
The server SHALL announce the creation of the recovery key, its replacement and every change of its state to the open pages of the portal's signed-in users. The announcement carries the id and the state of the key only, never its public key. A page that receives it SHALL read the files settings again and take the key from that answer.

#### Scenario: Key created
- **WHEN** the owner creates the recovery key while another user has a page open
- **THEN** that page receives the id and the state of the key
- **AND** it reads the files settings again to get the public key

#### Scenario: Key replaced
- **WHEN** the owner replaces a recovery key that has no wraps while another user has a page open
- **THEN** that page receives the new id and reads the files settings again

### Requirement: The entry of the recovery key is written once per file
The server SHALL store the file-key entry of the active recovery key only when the file has none, and SHALL keep a stored one without failing the request or the entries of the other recipients. It SHALL accept that entry only as a version 3 wrap whose maker's id is the caller's and whose key id is the id of the recovery key. While the portal has no active recovery key, an entry for that id SHALL be skipped as one for an unknown recipient.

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
- **THEN** no entry is stored under the former id, that id is reported as skipped and the other entries are stored; a replacement that comes after the entry was stored is refused with 409

#### Scenario: Caller without create rights
- **WHEN** a viewer of the room writes an entry for the recovery key
- **THEN** the server answers 403 and stores nothing

### Requirement: File keys of several files are written in one request
The server SHALL take the file-key entries of several files with numeric ids in one request on a self-hosted portal, apply to each file the rules of the write for one file and a limit of entries per file, and answer one item per file in the order sent: the skipped ids and the ids already stored, or the status code and the message of the refusal of that file. A refused file SHALL NOT fail the others, and a failure of the storage SHALL be told from a refusal of the caller.

#### Scenario: Files of several rooms
- **WHEN** a member writes entries for files of two private rooms in which the member can create
- **THEN** the entries of both files are stored and each file has its item in the answer

#### Scenario: One file refused
- **WHEN** one file of the request is unreadable to the caller, lies in an archived private room or lies outside a private room
- **THEN** its item carries the refusal, nothing is stored for it, and the entries of the other files are stored

#### Scenario: Entry for the recovery key in a batch
- **WHEN** a batch carries an entry for the recovery key of a file that already has one
- **THEN** the stored entry keeps its value and the item of that file names the recovery key among the entries already stored

#### Scenario: Too many files
- **WHEN** the request names more files than the limit
- **THEN** the server answers 400 and stores nothing

#### Scenario: File named twice
- **WHEN** the request names one file in two items
- **THEN** the server answers 400 and stores nothing

#### Scenario: Empty batch write
- **WHEN** the request names no file
- **THEN** the server answers 200 with an empty list

#### Scenario: Batch write on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403 and stores nothing

#### Scenario: Too many entries for one file
- **WHEN** one item carries more entries than the limit of entries per file
- **THEN** the item of that file carries a refusal with status 400, and the other files are stored

#### Scenario: Storage fails for one file
- **WHEN** the storage fails while the entries of one file are written
- **THEN** the item of that file carries a refusal with status 500, which a client may send again later, and the other files are stored
