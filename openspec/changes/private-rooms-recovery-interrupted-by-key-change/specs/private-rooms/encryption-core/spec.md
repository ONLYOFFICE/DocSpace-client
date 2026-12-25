## MODIFIED Requirements

### Requirement: Access is returned to a user from the organization's entries

The system SHALL, in a recovery, read room by room the files that need access and have an entry for the recovery key, open each entry with the session, compare its key with the header of the file, wrap it for the user's active key, chosen as the user's own client chooses it, as a version 2 wrap whose sender is the recovery key, and write one entry per file in batches per room. Its state SHALL live on the server only. A file with a bad entry SHALL NOT be written and SHALL be counted apart.

#### Scenario: Files returned
- **WHEN** a recovery ends without interruption
- **THEN** the user opens the returned files with the personal key they hold now

#### Scenario: User with several keys
- **WHEN** the user holds more than one key pair
- **THEN** every entry is written for the pair the user's own client unlocks, and for no other

#### Scenario: File of an author who replaced the key
- **WHEN** the user's entry of a file was written by an author who has replaced the own key since
- **THEN** the file is returned like any other

#### Scenario: Interrupted recovery
- **WHEN** a recovery is interrupted and started again
- **THEN** the words are asked for again, and only the files not yet returned are read

#### Scenario: Entry that does not open
- **WHEN** the organization's entry of a file does not open with the session
- **THEN** the file is counted as not returned, and the recovery goes on with the next file

#### Scenario: Wrap for the user's key fails
- **WHEN** the file key cannot be wrapped for the user's key
- **THEN** nothing is written for that file, and it is counted as not returned

#### Scenario: Batch sent twice
- **WHEN** a write is repeated after its answer was lost and the server answers that the files need no access
- **THEN** those files count as returned, and the recovery goes on

#### Scenario: Key changed during a recovery
- **WHEN** the server answers 409 for a file, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, the files of that batch do not count as returned, and nothing more is written

#### Scenario: Key changed before the entries were read
- **WHEN** an entry does not open with the session, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, nothing is written for that batch, and none of its files counts as returned

#### Scenario: Key changed before the files were carried over
- **WHEN** a room ends with fewer files returned than the server had counted as recoverable, because the server lists or gives no entry for them any more, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, and no further room is read

#### Scenario: Entry gone while the key stays
- **WHEN** the server gives no entry for a file it has listed, and the settings read again name the key of the session
- **THEN** the file is counted as not returned, and the recovery goes on with the next room

#### Scenario: Nothing kept in the browser
- **WHEN** a recovery ended on a device that remembers the administrator's personal key and has a passkey enrolled
- **THEN** IndexedDB, localStorage and sessionStorage hold nothing derived from the recovery secret and no mark of the recovery

#### Scenario: Entry with the key of another file
- **WHEN** the entry opens and its key does not decrypt the name in the header of the file
- **THEN** nothing is written for the file, and it is counted as having a bad entry

#### Scenario: Header without a name, or not given
- **WHEN** the header of a file holds no name, or the server gives none for it
- **THEN** the file is returned and counted among those not checked

#### Scenario: Header request failed
- **WHEN** the request for the header bytes of a batch fails
- **THEN** no file of the batch is counted as bad; the room is reported as not finished

#### Scenario: One room fails
- **WHEN** the server refuses a room in the middle of a recovery
- **THEN** the recovery goes on with the next room, and its end names the rooms that were not finished

#### Scenario: Archived room
- **WHEN** the user has files to return in an archived room
- **THEN** they are returned like those of any other room

#### Scenario: Own access
- **WHEN** a recovery administrator returns the access to themselves
- **THEN** the returned files open on the page without a reload

#### Scenario: User who lost one of the rooms during the write
- **WHEN** the server refuses the entries of a room because the user stopped reading it during the write
- **THEN** these files are counted as not returned, and the recovery goes on with the next room
