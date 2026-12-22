# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A recovery key without wraps is replaced through the same steps`
- TO: `### Requirement: The recovery key is changed through the steps of the creation`

## MODIFIED Requirements

### Requirement: The recovery key is changed through the steps of the creation
The system SHALL let the portal owner and recovery administrators change the recovery key, with or without files wrapped for it, through the three steps of the creation, with the answer whether the words of the former key may be known to others. A change whose answer does not arrive SHALL be sent again with the same public key, and the answer that the portal already has that key SHALL end it as a success. It SHALL report a refusal with its cause and leave the published key as it is.

#### Scenario: Key replaced
- **WHEN** the caller confirms new words and the server accepts the change
- **THEN** the id of the new key is returned and the files settings carry the new key

#### Scenario: Files already wrapped for the key
- **WHEN** files are wrapped for the current key when it is changed
- **THEN** the change is accepted, and those files go on resting on the former key until they are carried over or prepared again

#### Scenario: Change not ended
- **WHEN** the server refuses the change because an earlier one has not ended
- **THEN** the refusal is reported with that cause and the published key stays

#### Scenario: Answer to a replacement lost
- **WHEN** the answer to a change does not arrive and the same public key is sent again
- **THEN** the answer carrying that public key ends the change as a success with its id, and no new words are generated

#### Scenario: Replacement before confirmation
- **WHEN** a change is asked for a generated key whose words were not confirmed
- **THEN** it is refused and no request is sent

### Requirement: A file key issued by the organization opens only with the pinned recovery key

The system SHALL treat a version 2 wrap whose sender is the id of a recovery key the device pinned, or of a current or former one in the files settings the page holds, as issued by the organization, and SHALL open it only with the public key the device pinned under that very id and whose trust is confirmed. It SHALL NOT use a key the server lists under that id, SHALL NOT pin a key under that id as a peer, and SHALL NOT ask the peer key-change question for it.

#### Scenario: Wrap of the pinned key
- **WHEN** a user's entry of a file was issued with the recovery key the device pinned and the trust of that pin is confirmed
- **THEN** the file key is released

#### Scenario: Pin seen for the first time
- **WHEN** the entry was issued with the recovery key the device pinned at first sight, and the trust was not confirmed since
- **THEN** the file key MUST NOT be released by that pin alone

#### Scenario: Key listed under the same id
- **WHEN** the entry names the id of the recovery key as its sender, and the keys of the room or of the file hold a public key under that id
- **THEN** that key MUST NOT be tried, and nothing is pinned under that id

#### Scenario: Wrap of a key that is not pinned
- **WHEN** the entry opens with no public key the device pinned for the recovery key
- **THEN** the file key is not released and the file does not open

#### Scenario: Recovery key changed and not confirmed
- **WHEN** the entry was issued with the recovery key of the settings while the device pins the former key and the change is not confirmed
- **THEN** the file does not open until the user confirmed the change

#### Scenario: Every reader
- **WHEN** such an entry is read by the list, the viewer, a download, a copy, an invitation, a link creation, the member re-wrap or the pass
- **THEN** the same check applies before the file key is used

#### Scenario: Wrap that names another pinned key
- **WHEN** the device pinned two recovery keys and an entry names the id of one but opens with the other
- **THEN** the file key MUST NOT be released

#### Scenario: Key deleted from the portal
- **WHEN** the files settings carry no recovery key any more, and the entry names a key the device pinned and the user confirmed
- **THEN** the file opens

#### Scenario: Key deleted, device without the pin
- **WHEN** the files settings carry no recovery key and the device holds no confirmed pin under the id the entry names
- **THEN** the file does not open and no dialog about the recovery key is shown

#### Scenario: Former key the user confirmed
- **WHEN** the entry names a former key without the mark of known words, which the device pinned and the user confirmed
- **THEN** the file opens

#### Scenario: Former key on a device without its pin
- **WHEN** the entry names a former key of the files settings and the device holds no confirmed pin under that id
- **THEN** the file does not open, no dialog about the recovery key is shown, and nothing is pinned under that id

### Requirement: Trust in the recovery key ends with its conditions

The system SHALL stop writing entries for the recovery key the moment the files settings carry no key, the key is not active, the key differs from the trusted one, or the personal key is locked: on upload, creation and copy, and in the pass before its next write. Files issued with a key the user confirmed on the device SHALL go on opening, unless the words of that key may be known to others.

#### Scenario: Key removed from the settings
- **WHEN** the files settings read again carry no recovery key
- **THEN** the next upload writes no entry for the former key

#### Scenario: Key no longer active
- **WHEN** the recovery key of the settings comes with a state other than active
- **THEN** no entry is written for it and the pass stops

#### Scenario: Personal key locked during the pass
- **WHEN** the personal key is locked while the pass runs
- **THEN** no further batch is written, and the page holds no trusted recovery key

#### Scenario: Personal key unlocked again
- **WHEN** the personal key is unlocked again
- **THEN** trust is decided anew from the pin and the record

#### Scenario: Key disabled during the pass
- **WHEN** the key is disabled on another screen while the pass or a recovery runs
- **THEN** the pass and the recovery stop before their next write

#### Scenario: Issued file while the key is disabled
- **WHEN** a device with a confirmed pin reads an issued file while the key is disabled
- **THEN** the file opens

#### Scenario: Key enabled again
- **WHEN** the portal owner enables the key and the device pinned it before
- **THEN** entries for new files are written again with no dialog, and the pass covers the files uploaded meanwhile

#### Scenario: Key changed during the pass
- **WHEN** the key is changed on another screen while the pass or a recovery runs
- **THEN** both stop before their next write

### Requirement: The private half of the recovery key is held by one recovery session
The system SHALL derive the private half of a recovery key only from words that derive its published key, and SHALL keep it inside one session that serves one operation: a recovery of one user, a hand-out to one member of one room, a check of the stored entries, or carrying files over. The session SHALL give its holder no way to read the key or a file key. It SHALL be closed, and the key zeroed, when the operation ends, when it is stopped and when the page is closed or hidden for unloading.

#### Scenario: Words of another key
- **WHEN** the words derive a public key other than the published one
- **THEN** no session is opened and nothing derived is kept

#### Scenario: Stopped
- **WHEN** the administrator presses the stop control during a recovery, a hand-out or a check
- **THEN** the session is closed, and no further file key can be issued or checked without the words

#### Scenario: Recovery ended
- **WHEN** the recovery of the user ends, with a result or with an error
- **THEN** the session is closed

#### Scenario: Page closed
- **WHEN** the tab is closed or reloaded during a recovery, a hand-out or a check
- **THEN** the key is zeroed before the page goes, and the page opened again asks for the words

#### Scenario: Next user
- **WHEN** the administrator starts the recovery of another user
- **THEN** the words are asked for again

#### Scenario: Entry checked
- **WHEN** the session checks a stored entry against the header of its file
- **THEN** its holder learns whether the entry opens the file and gets neither the file key nor the name of the file

#### Scenario: Files carried over
- **WHEN** files are carried over from the former key
- **THEN** the session holds the private half of the former key only, and the new words are checked against the current key and dropped before the first request for an entry

### Requirement: The recovery private key lives for one operation
The system SHALL hold no reference to the private half of a recovery key or to its words once its operation has ended, and SHALL zero every buffer of key material it created or got from the crypto library, on success or failure. One recovery, one hand-out, one check of the entries and one run that carries files over are one operation each. Neither SHALL enter the personal key cache, a remembered-device record, a passkey record, browser storage, an error text or a log. Erasing is best effort.

#### Scenario: Operation ends
- **WHEN** an operation that derived the recovery key ends, with a result or with an error
- **THEN** the buffers the operation held are zeroed and no later call can use the key without the words

#### Scenario: Error raised
- **WHEN** an operation with the recovery key fails
- **THEN** the text of the error carries neither a word of the secret nor a byte of the key

#### Scenario: Browser storage after an operation
- **WHEN** a recovery key was registered or checked, or a recovery, a hand-out or a check of the stored entries was run, on a device that remembers the user's personal key and has a passkey enrolled
- **THEN** IndexedDB, localStorage and sessionStorage hold nothing derived from the recovery secret

#### Scenario: Page reloaded
- **WHEN** the page is reloaded after an operation with the recovery key
- **THEN** the next operation needs the 24 words again

#### Scenario: Personal key locked or unlocked
- **WHEN** the user's personal key is locked, unlocked or expires while a recovery key operation runs
- **THEN** neither key affects the other

#### Scenario: Recovery of one user
- **WHEN** a recovery administrator returns access to the files of one user
- **THEN** the words are typed once for that recovery, and the key is gone when it ends

#### Scenario: Hand-out after a recovery
- **WHEN** a recovery administrator hands file keys to a member of a room right after a recovery of a user
- **THEN** the words are asked for again

#### Scenario: Personal key cache
- **WHEN** the modules that cache the personal key, remember a device or hold a passkey are inspected
- **THEN** none of them imports the module that holds the private half of the recovery key

#### Scenario: Run that carries files over
- **WHEN** the run ends, is stopped or fails
- **THEN** the former key is gone, and the next run asks for both phrases again

### Requirement: An interrupted check goes on from where it stopped
The system SHALL keep in the browser, per user and recovery key, the position of a running check: the id of the room, the last file id, the counts and the bad entries with their authors. A check started again SHALL ask for the words and go on from the first listed room whose id is not below the saved one; the position SHALL be dropped when the check ends, and one kept for another recovery key or saved more than 24 hours ago SHALL be ignored. It SHALL hold no word, no key and no name of a file.

#### Scenario: Page reloaded during a check
- **WHEN** the page is reloaded in the middle of a check and the check is started again
- **THEN** the words are asked for again, the rooms already read are not read again, and the saved room is read after the saved file

#### Scenario: Saved room no longer listed
- **WHEN** the room of the kept position was removed meanwhile
- **THEN** the check goes on with the next listed room of a higher id

#### Scenario: Recovery key replaced meanwhile
- **WHEN** the kept position belongs to another recovery key than the settings carry
- **THEN** it is dropped and the check starts from the first room

#### Scenario: What the position holds
- **WHEN** the storage of the browser is inspected during a check
- **THEN** it holds ids and counts only, and nothing derived from the recovery secret

#### Scenario: Position older than a day
- **WHEN** a check is started more than 24 hours after the last position was saved
- **THEN** the position is dropped and the check starts from the first room

#### Scenario: Position without a time
- **WHEN** the kept position names no time
- **THEN** it is dropped like an old one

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

## ADDED Requirements

### Requirement: A former key whose words may be known opens no issued file
The system SHALL release no file key issued with a former recovery key that the files settings mark as possibly known to others, whatever pin the device holds, in the client, in the editor and in the SDK. A device that read the mark SHALL keep it with the pin for good. An entry the user's own client has already put in the place of an issued one SHALL go on opening.

#### Scenario: Marked key
- **WHEN** an entry names a marked former key that the device pinned and the user confirmed
- **THEN** the file key MUST NOT be released, and no dialog offers to trust that key

#### Scenario: Mark missing later
- **WHEN** a device that read the mark gets files settings without it
- **THEN** the file key MUST NOT be released

#### Scenario: Page open during the change
- **WHEN** the key is changed with the mark while a room is open
- **THEN** the settings are read again, and an issued file opened after that stays closed

#### Scenario: Own entry
- **WHEN** the user opened the issued file before the change and the own entry took its place
- **THEN** the file opens

#### Scenario: Issued again
- **WHEN** an administrator returned the file with the current key and the user confirmed that key
- **THEN** the file opens

### Requirement: Files are carried over from the former key with both phrases
The system SHALL carry files over only after the words of the former key derive its public key and the words of the current key derive the public key of the files settings. It SHALL then go through the rooms of the portal that have files resting on the former key only, archived ones included, open each entry with the session of the former key, wrap the file key for the current recovery key as a version 3 wrap made by the administrator, and write the entries in batches per room.

#### Scenario: All files carried over
- **WHEN** a run ends without a refusal and without a bad entry
- **THEN** no file rests on the former key only, and every file that was prepared can be recovered with the new words

#### Scenario: New words of another key
- **WHEN** the new words do not derive the public key of the files settings
- **THEN** no entry is requested and nothing is written

#### Scenario: Former words of another key
- **WHEN** the former words do not derive the public key of the former key
- **THEN** no entry is requested and nothing is written

#### Scenario: Administrator who is no member
- **WHEN** the administrator is a member of none of the rooms
- **THEN** the files are carried over all the same, and the administrator gets no entry of any file

#### Scenario: Room refused
- **WHEN** the server refuses a request for one room
- **THEN** the room is named as not finished and the run goes on with the next one

#### Scenario: Another key during the run
- **WHEN** the server answers that the current key is another one
- **THEN** the run stops before its next write

### Requirement: An entry of the former key is compared with its file before it is carried over
The system SHALL compare the file key of each entry of the former key with the header of its file before it writes. A file whose entry does not open, or whose key does not decrypt the name in the header, SHALL NOT be written and SHALL be counted as bad with the author of the entry. A file whose header holds no name SHALL be carried over and counted as not checked. A failed request for headers SHALL leave the room not finished.

#### Scenario: Entry with the key of another file
- **WHEN** the key from an entry does not decrypt the name in the header
- **THEN** no entry for the current key is written for the file, and the result names it as bad with its author

#### Scenario: Entry that does not open
- **WHEN** an entry does not open with the session of the former key
- **THEN** the same applies

#### Scenario: Header without a name
- **WHEN** the header of a file holds no name
- **THEN** the file is carried over and counted as not checked

#### Scenario: Headers not given
- **WHEN** the request for the headers fails
- **THEN** nothing of that batch is written, and none of its files is counted as bad

### Requirement: Carrying over goes on from what the server still lists
The system SHALL keep no progress of a run in the browser. A run started again SHALL ask for both phrases and read only the files the server still lists as resting on the former key. A file that got an entry for the current key from somebody else meanwhile SHALL count as done.

#### Scenario: Interrupted run
- **WHEN** the page is closed in the middle of a run and the run is started again
- **THEN** files carried over before are not read again, and no storage of the browser holds a mark of the first run

#### Scenario: Member and administrator at the same time
- **WHEN** a member uploads or prepares a file for the current key while the run carries it over
- **THEN** one entry for the current key is stored, the file counts as done, and the entry of the former key is still there

#### Scenario: Two administrators
- **WHEN** two administrators run it at the same time
- **THEN** neither run fails and every file has one entry for the current key

### Requirement: Carrying over deletes nothing and writes nothing for a user
The system SHALL NOT, while it carries files over, ask the server to delete an entry of the former key, and SHALL NOT write or replace an entry of a user or a link. An entry issued to a user with the former key SHALL be issued anew only by a recovery of that user, with the fingerprint of the user's key compared as in every recovery.

#### Scenario: Run ended
- **WHEN** a run has carried every file over
- **THEN** every entry of the former key is still stored, and no request named a user as a recipient

#### Scenario: Issued entry
- **WHEN** a user holds an entry issued with the former key
- **THEN** it is unchanged after the run

### Requirement: A key changed without the former words is covered by the members
The system SHALL let the key be changed when the former words are lost. The files SHALL then get entries for the new key from the browsers of the members who hold their keys, by the pass over existing files, once each member trusts the new key and allows existing files. A file no such member holds a key for SHALL stay without one.

#### Scenario: Member who allowed existing files
- **WHEN** a member who allowed existing files accepts the new key
- **THEN** the pass covers the files of the rooms the member may create in, those resting on the former key included

#### Scenario: Member who did not accept the new key
- **WHEN** a member refused the new key or did not answer
- **THEN** no entry is written by that member for either key, and the files stay in the number of files not prepared

#### Scenario: Archived room
- **WHEN** a file resting on the former key lies in an archived room
- **THEN** no member prepares it until the room is restored

### Requirement: A change of the recovery key does not change the keys of the files
The system SHALL NOT give a file a new key when the recovery key is changed, and SHALL NOT claim that it does: whoever read the key of a file with the former words keeps it. The change protects the entries written after it, and the deletion of the entries of the former key ends their use.

#### Scenario: File after a change
- **WHEN** the recovery key is changed and the file is carried over
- **THEN** the content of the file and the entries of its members are unchanged

#### Scenario: What the dialog says
- **WHEN** the caller says that the former words may be known to others
- **THEN** the dialog says that the files keep their keys and that the entries of the former key should be deleted soon

### Requirement: A new device cannot prove that the key it is shown is the latest
The system SHALL NOT claim to a user on a device without a pin that the recovery key it is shown is the latest one of the organization: a server that returns earlier settings together with an earlier record of the user is not told apart from one that is up to date. The fingerprint and the date of the key, compared outside the portal, are the only means.

#### Scenario: Earlier settings and record
- **WHEN** a device without a pin is given an earlier recovery key and an earlier record that names it
- **THEN** the key is pinned as the record says, and Keys management shows its fingerprint and its date

#### Scenario: Device that knows a later record
- **WHEN** a device that opened a later record is given the earlier ones
- **THEN** the earlier record is ignored, and the pin MUST NOT be replaced without the user
