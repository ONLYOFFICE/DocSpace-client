## MODIFIED Requirements

### Requirement: Existing files are covered by a pass in the background

The system SHALL, once the recovery key is active and pinned, existing files are allowed and the personal key is unlocked, go through the private rooms the user may create in: per room, read the files without an entry for the recovery key page by page, read the user's own entries of a page in one request, wrap in the browser, and write the entries in one request. Its state SHALL live on the server only.

#### Scenario: Rooms covered without being opened
- **WHEN** the pass has ended without interruption
- **THEN** the report of every room the user may create in lists no file the user holds a key for, and the user opened none of those rooms

#### Scenario: Decision missing or declined
- **WHEN** existing files are not allowed
- **THEN** no report is requested and nothing is written

#### Scenario: Room where the user cannot create
- **WHEN** the user is a viewer of a private room
- **THEN** no request of the pass names that room

#### Scenario: Archived room
- **WHEN** a private room of the user is archived
- **THEN** no request of the pass names that room

#### Scenario: File refused by the server
- **WHEN** the item of a file carries a refusal with status 403 or 400
- **THEN** that file is not sent again in this run, and the other files of the batch are covered

#### Scenario: File the server could not store
- **WHEN** the item of a file carries a refusal with status 500
- **THEN** that file is tried again later, and MUST NOT be counted as refused for good

#### Scenario: Entry already stored
- **WHEN** the item of a file names the recovery key among the entries already stored
- **THEN** the file counts as covered

#### Scenario: Own entry that does not open
- **WHEN** the user's own entry of a file does not open
- **THEN** the file is left as it is, no dialog is shown, and the pass goes on with the next file

#### Scenario: Interrupted pass
- **WHEN** the page is closed in the middle of a room and opened again
- **THEN** the pass starts from the report of each room, and no mark of progress is kept on the device

#### Scenario: Recovery key changes during the pass
- **WHEN** the recovery key of the settings stops being the pinned one while the pass runs
- **THEN** the pass stops before the next write

#### Scenario: Entry the user wrote
- **WHEN** the user's own entry of a file was written by the user
- **THEN** the file is covered with no request for its content

#### Scenario: Entry somebody else wrote
- **WHEN** the user's own entry was written by another member, and its key decrypts the name in the header of the file
- **THEN** the file is covered

#### Scenario: Entry of somebody else that does not fit the file
- **WHEN** the key from the entry does not decrypt the name in the header
- **THEN** no entry for the recovery key is written for the file, and the pass goes on

#### Scenario: Header that cannot be read
- **WHEN** the header bytes of the file cannot be read or hold no name
- **THEN** the file is left for the next run and MUST NOT be reported as damaged

#### Scenario: Room with nothing to cover
- **WHEN** the report of a room names no file
- **THEN** no other request of the pass names that room

#### Scenario: Key trusted while an earlier run is ending
- **WHEN** the user trusts the changed recovery key, or the key is enabled or the personal key unlocked again, before the run that stops for it has ended
- **THEN** the pass runs once more after that run, for the key trusted now

### Requirement: A registration whose answer is lost is settled from the files settings
The system SHALL, when the answer to the registration of a recovery key does not arrive or has a status of 5xx, read the files settings again and decide by the public key they carry: the same key is a success, no key means the same public key is sent again, and another key is reported to the portal owner as a key that is not the one just shown. It SHALL NOT generate new words to repeat a registration.

#### Scenario: Settings carry the same public key
- **WHEN** the answer is lost and the settings read again carry the public key that was sent
- **THEN** the creation ends as a success with the id of the settings

#### Scenario: Settings carry no key
- **WHEN** the answer is lost and the settings read again carry no recovery key
- **THEN** the same public key is sent again, and the words the owner confirmed stay the secret of the key

#### Scenario: Settings carry another key
- **WHEN** the answer is lost and the settings read again carry a different public key
- **THEN** the owner is told that the portal has another recovery key and that the words shown do not belong to it, and nothing is sent again

#### Scenario: Answer of 5xx
- **WHEN** the registration is answered with a status of 5xx and the settings read again carry the public key that was sent
- **THEN** the creation ends as a success with the id of the settings

#### Scenario: Pressed again after the key was stored
- **WHEN** the first request of a registration is answered 409 and the settings carry the public key that was sent
- **THEN** the creation ends as a success, and nobody else is named as the creator of the key

#### Scenario: Settings that cannot be read
- **WHEN** the answer is lost and a read of the settings fails too
- **THEN** the read counts as one that found no key, the same public key is sent again, and the owner is told of a failure only when the requests are used up

### Requirement: An announced recovery key the settings do not show yet is read again
The system SHALL, when the portal announces a recovery key whose id or state the files settings read afterwards do not carry, read the settings again with pauses until both appear or five minutes have passed. A later announcement SHALL supersede the waiting one. Meanwhile the client SHALL hold the key of the last settings it read.

#### Scenario: Id appears on a later read
- **WHEN** the announced id is missing from the first read and present in a later one
- **THEN** the client holds the key of that later read and stops reading

#### Scenario: Id never appears
- **WHEN** five minutes pass and no read carried the announced id
- **THEN** the reads stop and the client holds what the last read gave

#### Scenario: Newer announcement
- **WHEN** another announcement arrives while the client is still reading for an earlier one
- **THEN** the reads go on for the newer id only

#### Scenario: State appears on a later read
- **WHEN** the key is announced as disabled or enabled and the first read carries its id with the state before
- **THEN** the settings are read again, and the client holds the announced state once a read carries it
