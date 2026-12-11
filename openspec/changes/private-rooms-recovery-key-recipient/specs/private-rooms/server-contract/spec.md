# Spec Delta

## ADDED Requirements

### Requirement: The files settings carry the recovery key of the portal
The server SHALL include in the answer of the files settings request the recovery key of the portal, with its id, its 32-byte public key and its state, for a signed-in user, a guest included, of a self-hosted portal that has one. It SHALL leave the field out when the portal has no recovery key, on SaaS, and for a visitor of an external link, so that their answer is what it was. It SHALL NOT return a fingerprint, a private key or a secret.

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

### Requirement: The portal owner creates the recovery key from its public half
The server SHALL create the recovery key of a self-hosted portal on a request of its owner that carries a 32-byte X25519 public key, SHALL assign the key an id that names no user, group, link or stored file-key entry, and SHALL answer 201 with the key as the files settings carry it. It SHALL accept no private key and no secret. It SHALL answer 409 while the portal has a recovery key, 403 to anybody but the owner and on SaaS, and 400 for a public key of another length.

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
- **WHEN** the public key does not decode to 32 bytes
- **THEN** the server answers 400 and creates nothing

### Requirement: A change of the recovery key is announced to open pages
The server SHALL announce the creation of the recovery key and every change of its state to the open pages of the portal's signed-in users. The announcement carries the id and the state of the key only, never its public key. A page that receives it SHALL read the files settings again and take the key from that answer.

#### Scenario: Key created
- **WHEN** the owner creates the recovery key while another user has a page open
- **THEN** that page receives the id and the state of the key
- **AND** it reads the files settings again to get the public key

### Requirement: The entry of the recovery key is written once per file
The server SHALL store a file-key entry whose recipient is the id of the active recovery key only when the file has none for that id, and SHALL leave a stored one unchanged without failing the request or the entries of the other recipients. It SHALL accept such an entry only as a 102-byte wrap of version 3 and refuse any other value. While the portal has no active recovery key, an entry for that id SHALL be skipped as an entry for an unknown recipient is.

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
- **THEN** the server refuses it and stores no entry for the recovery key

#### Scenario: No active recovery key
- **WHEN** a write names the id of a recovery key that does not exist or is not active
- **THEN** that id is reported as skipped and the other entries are stored

#### Scenario: Caller without create rights
- **WHEN** a viewer of the room writes an entry for the recovery key
- **THEN** the server answers 403 and stores nothing

### Requirement: File keys of several files are written in one request
The server SHALL take the file-key entries of several files with numeric ids in one request and apply to each file the checks and the rules of the write for one file. It SHALL answer 200 with one item per file that holds the skipped ids, the ids of entries already stored, or the reason this file was refused; a refused file SHALL NOT fail the others. A request over the limit of files SHALL be refused whole.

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

### Requirement: The caller's own file keys of several files are read in one request
The server SHALL answer a request that names several files with numeric ids with one item per file the caller can read, holding the wrapped file keys stored for the caller in the shape of the read for one file. It SHALL NOT return a wrap stored for another recipient, the recovery key included.

#### Scenario: Own keys of several files
- **WHEN** a member requests the keys of three files the member can read
- **THEN** the answer holds, per file, the wraps stored for that member and no other

#### Scenario: File with an entry for the recovery key
- **WHEN** one of the files has an entry for the recovery key
- **THEN** that entry is not in the answer

### Requirement: The recovery key is not listed among the recipients of a room or a file
The server SHALL NOT list the recovery key in the answer of the room member public keys, of the public keys of a file, or of the missing file keys of a room. Those answers SHALL keep their shape and their content, with or without a recovery key on the portal.

#### Scenario: Keys of a room on a portal with a recovery key
- **WHEN** a member reads the public keys of a private room, or of one of its files, on a portal with an active recovery key
- **THEN** the answer lists the members and the covering links as before, and the recovery key is not in it

#### Scenario: Missing keys with an uncovered file
- **WHEN** the owner asks for the missing file keys of a room that holds a file without an entry for the recovery key
- **THEN** the answer does not report the recovery key

## MODIFIED Requirements

### Requirement: No administrative recovery endpoints
The server SHALL NOT expose an endpoint that gives an administrator, the portal owner included, a user's private key, a file key or a wrapped file key stored for another recipient. The registration of the public half of a recovery key is not such an endpoint.

#### Scenario: Recovery requested
- **WHEN** a client calls an administrative recovery endpoint
- **THEN** the server answers 404 because no such route exists

#### Scenario: Recovery key registered
- **WHEN** the portal owner registers the public half of a recovery key
- **THEN** the answer holds the id, the public key and the state of that key, and no private key, file key or wrap

### Requirement: File access entries write
The server SHALL store the submitted entries of the listed users who can read the file, one entry per user and file, keeping every other user's entry, and SHALL answer the ids of the users it skipped because they cannot read the file, and the ids whose stored entry it kept. It SHALL do so only when the caller can read the file and create content in its parent room, which is private; otherwise it SHALL answer 403 and store nothing. Each listed user SHALL be checked on a fresh read of the file.

#### Scenario: Authorised write
- **WHEN** a room member with create rights submits entries for users who can all read the file
- **THEN** the submitted entries are stored for those users and no id is reported as skipped

#### Scenario: Non-private parent room
- **WHEN** the file's parent room is not private
- **THEN** the write is refused with 403

#### Scenario: Listed user cannot read the file
- **WHEN** one submitted entry names a user without read access to the file, listed before or after a member
- **THEN** the entries of the other users are stored, that user is reported as skipped, and no entry is stored for them

#### Scenario: Every listed user skipped
- **WHEN** no submitted entry names a user who can read the file
- **THEN** nothing is stored, every id is reported as skipped and no audit event is recorded

#### Scenario: User left out of the write
- **WHEN** a write does not list a user who already holds an entry on the file
- **THEN** that user's entry stays as it was

#### Scenario: Write that names members and links only
- **WHEN** a write carries no entry for the recovery key
- **THEN** every submitted entry of a user who can read the file replaces the stored one, and the list of entries already stored is empty

#### Scenario: Write that names the recovery key
- **WHEN** a write carries an entry for the id of the recovery key
- **THEN** that entry follows "The entry of the recovery key is written once per file" and the entries of the users are stored as before
