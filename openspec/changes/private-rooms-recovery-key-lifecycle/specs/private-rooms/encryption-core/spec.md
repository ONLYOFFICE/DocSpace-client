## ADDED Requirements

### Requirement: An own entry that does not open stays until the user decides

The system SHALL leave a user's own file-key entry on the server when it does not open, whatever the reason, and SHALL report the file as closed to that user. It SHALL send no request that removes the entry unless the user asked for it in the dialog made for that.

#### Scenario: Entry that opens with no sender key
- **WHEN** the user's entry for the unlocked pair opens with none of the keys pinned or listed for its sender
- **THEN** the file is reported as closed, and no request removes the entry

#### Scenario: Author with a new key, reader on a new device
- **WHEN** an author replaced the personal key and the reader opens the list on a device that never pinned the former one
- **THEN** no request removes the reader's entry

#### Scenario: Editor, link visitor and SDK
- **WHEN** such an entry is read in the editor, on the page of a link visitor or in the SDK
- **THEN** no request removes it

## MODIFIED Requirements

### Requirement: The device remembers how its pin of the recovery key came to be trusted

The system SHALL keep with every recovery key the device pinned the id of that key and the origin of its trust, seen for the first time or confirmed, and SHALL read a key without them as seen for the first time. A record that names a pinned key as confirmed SHALL raise the origin of that key alone; a record seen for the first time SHALL NOT lower it. A key pinned at first sight SHALL get entries for new files and in the pass as before.

#### Scenario: Pin made before this change
- **WHEN** a device holds a pin of the recovery key that carries no origin
- **THEN** it is read as seen for the first time

#### Scenario: Confirmed on another device
- **WHEN** a device that pinned the key at first sight opens a record that names that key with the origin confirmed
- **THEN** the device remembers the origin confirmed, and issued files open with no dialog

#### Scenario: Record seen for the first time read by a confirmed device
- **WHEN** a device whose pin is confirmed opens a record that names the same key with the origin seen for the first time
- **THEN** the device's origin stays confirmed

#### Scenario: New file on a device that only saw the key
- **WHEN** a file is uploaded on a device that pinned the key at first sight and did not confirm it
- **THEN** an entry for the recovery key is written as before

#### Scenario: Key confirmed after another
- **WHEN** the device confirmed one recovery key, and later pins its successor at first sight or confirms it
- **THEN** each key keeps an origin of its own

#### Scenario: Pins of several keys made before this change
- **WHEN** a device holds several pinned recovery keys and one id and origin for all of them
- **THEN** they count for the key pinned last, and the earlier ones are read as seen for the first time

### Requirement: A file key issued by the organization opens only with the pinned recovery key

The system SHALL treat a version 2 wrap whose sender is the id of a recovery key the device pinned, or of the one in the files settings the page holds, as issued by the organization, and SHALL open it only with the public key the device pinned under that very id and whose trust is confirmed. It SHALL NOT use a key the server lists under that id, SHALL NOT pin a key under that id as a peer, and SHALL NOT ask the peer key-change question for it.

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

### Requirement: An issued file key waits for a confirmed pin of the recovery key

The system SHALL, on a device that holds no confirmed pin of the recovery key that issued it, open a file key issued by the organization only after the trust was confirmed: by the user's own pin record that opens, names the key of the settings and has the origin confirmed, or by the user's confirmation in a dialog that shows the fingerprint of that key. Without either the file SHALL NOT open. The dialog SHALL be raised by the client only.

#### Scenario: Own record names the key
- **WHEN** the device has no confirmed pin and the user's record opens, names the recovery key of the settings and has the origin confirmed
- **THEN** the key is pinned as confirmed and the file opens with no dialog

#### Scenario: Own record of a key seen for the first time
- **WHEN** the user's record opens and names the recovery key of the settings with the origin seen for the first time
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: No record
- **WHEN** the device has no pin and no record opens
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: Pinned at first sight on this device
- **WHEN** the device pinned the key of the settings at first sight and reads an issued file key
- **THEN** the dialog with the fingerprint is shown, and new files go on getting an entry for the key whatever the answer

#### Scenario: Confirmed
- **WHEN** the user trusts the key in that dialog
- **THEN** the key is pinned, the device and the record name the origin confirmed, and the file opens

#### Scenario: Not confirmed
- **WHEN** the user does not trust the key or closes the dialog
- **THEN** the file does not open, the origin stays as it was, and the page does not ask again on its own

#### Scenario: Several files at once
- **WHEN** several issued files are read while the dialog is open
- **THEN** one dialog is shown, and its answer settles all of them

#### Scenario: Disabled key
- **WHEN** the recovery key of the settings is disabled and an issued file is read on a device without a confirmed pin
- **THEN** the same dialog is shown, and trusting the key opens the file and writes no entry for the key

### Requirement: The pin of the recovery key is recorded for the user's other devices

The system SHALL keep the pin as a record sealed to the user's own key and stored on the server: the id and the public key of the pinned key, the origin of its trust, the decision about existing files, the mark of the first-sight notice and the time of writing. A record that does not open SHALL give no trust and SHALL be replaced only by an answer of the user. The record SHALL be requested and written only on a portal with a recovery key and while the personal key is unlocked.

#### Scenario: Record written at first sight
- **WHEN** the recovery key is pinned at first sight
- **THEN** a record naming it, with the origin seen for the first time, no decision about existing files and the mark of whether the notice was shown, is sealed and stored

#### Scenario: Second device
- **WHEN** a device without a pin reads a record that opens and names the recovery key of the settings
- **THEN** the key is pinned and trusted with no dialog, the decision of the record applies, and no notice is shown unless the record says none was shown yet

#### Scenario: Record names another key
- **WHEN** a device without a pin reads a record that opens and names another key than the settings carry
- **THEN** it is a changed key, not a first sight

#### Scenario: Record that does not open
- **WHEN** the record is malformed or does not open with the user's key
- **THEN** a device without a pin behaves as at first sight, and a device whose pin equals the key of the settings keeps trusting it with the decision it remembers

#### Scenario: Record older than the device's pin
- **WHEN** the device holds a pin of another key and the record naming the key of the settings was written before the last record the device opened or wrote
- **THEN** the record MUST NOT replace the pin, and the key is a changed key

#### Scenario: Record cannot be read
- **WHEN** the request for the record fails
- **THEN** a key equal to the device's pin stays trusted for new files, no first sight is declared, and the pass over existing files does not start

#### Scenario: Record that does not open is kept
- **WHEN** the page starts, pins a key at first sight or shows the notice while the stored record does not open
- **THEN** no request writes a record

#### Scenario: User answers while the record does not open
- **WHEN** the user confirms the key or decides about existing files
- **THEN** a new record is written in place of the one that does not open

#### Scenario: No record
- **WHEN** the server holds no record for the user
- **THEN** a device without a pin behaves as at first sight and writes the record

### Requirement: The dialog for an issued file accepts no changed recovery key

The system SHALL NOT offer the dialog for an issued file, and SHALL NOT release the file key, while the key of the settings is a changed key for the device or for the user's record, or after the user refused the change on this page: a changed key is accepted by the change dialog only. The answer SHALL count for the key whose fingerprint was shown and for no other. A key this dialog pins on a device without a pin SHALL be recorded with no decision about existing files.

#### Scenario: Changed key and an issued file
- **WHEN** an issued file is read while the recovery key of the settings differs from the device's pin or from the key the user's record names
- **THEN** the dialog for an issued file is not shown, the file does not open, and the change dialog is the only way to accept the key

#### Scenario: Change refused
- **WHEN** the user refused the changed key on this page and then reads a file issued with it
- **THEN** no dialog is shown and the file does not open

#### Scenario: Key pinned by the dialog
- **WHEN** the user trusts the key in the dialog for an issued file on a device without a pin
- **THEN** the record carries no decision about existing files, so the pass does not start before the user answered that question

#### Scenario: Pinned key confirmed by the dialog
- **WHEN** the user confirms in that dialog the key the device already pinned at first sight
- **THEN** the decision about existing files and the notice mark the device remembers stay as they were

#### Scenario: Key changed while a dialog is open
- **WHEN** the recovery key of the settings changes, or the personal key is locked, while a dialog about the recovery key waits for the answer
- **THEN** the answer pins and records nothing, and the file does not open

#### Scenario: Request failed
- **WHEN** the dialog could not be shown or its answer not be stored because a request failed
- **THEN** this is no refusal, and the next issued file asks again

### Requirement: Trust in the recovery key ends with its conditions

The system SHALL stop writing entries for the recovery key the moment the files settings carry no key, the key is not active, the key differs from the trusted one, or the personal key is locked: on upload, creation and copy, and in the pass before its next write. Files issued with a key the user confirmed on the device SHALL go on opening.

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

### Requirement: The recovery key of the portal is read from the files settings

The system SHALL take the recovery key of the portal (its id, public key and state) from the files settings it already loads, and SHALL treat a portal whose settings carry none as having no recovery key. It SHALL compute the fingerprint of that key in the browser, as the fingerprint of a personal key. A key whose state is not active, or whose public key is not 32 bytes, SHALL NOT count as active. Being active is no statement of trust.

#### Scenario: Settings without the key
- **WHEN** the files settings carry no recovery key
- **THEN** the portal counts as having no recovery key

#### Scenario: Active key
- **WHEN** the files settings carry a recovery key in the active state
- **THEN** its id, public key and the fingerprint computed from the public key are available to the client

#### Scenario: State the client does not know
- **WHEN** the recovery key comes with a state other than active or disabled
- **THEN** the key is kept for display and MUST NOT count as active

#### Scenario: Malformed public key
- **WHEN** the public key of the recovery key does not decode to 32 bytes
- **THEN** the key MUST NOT count as active

#### Scenario: Key changed while the page is open
- **WHEN** the portal announces a change of its recovery key to an open page
- **THEN** the page reads the files settings again and holds their key, or no key, without a reload

#### Scenario: Settings read again with the same key
- **WHEN** the files settings are read again and carry the recovery key the client already holds as active
- **THEN** the active key stays available at every moment of the read, and MUST NOT be absent in between

#### Scenario: Disabled key
- **WHEN** the files settings carry the recovery key in the disabled state
- **THEN** the key does not count as active, its fingerprint is available to the tab of the organization key, and the page prepares no file for it

#### Scenario: Key deleted
- **WHEN** the files settings read again carry no recovery key
- **THEN** the portal counts as having no recovery key

### Requirement: Existing files are covered by a pass in the background

The system SHALL, once the recovery key is active and pinned, existing files are allowed and the personal key is unlocked, go through the private rooms the user may create in: per room, read the files without an entry for the recovery key page by page, read the user's own entries of a page in one request, wrap in the browser, and write the entries in one request. Its state SHALL live on the server only: an interrupted pass starts from the report again.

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

### Requirement: File keys are handed to a member the organization added

The system SHALL, after a recovery administrator added a member to a private room, hand that member the file keys of that room only, by the run of a recovery: the entries of the recovery key opened with the session, wrapped for the member's active key as version 2 wraps whose sender is the recovery key, one entry per file, by the same comparison with the file. A file without an entry for the recovery key and a file with a bad one SHALL be counted apart as not handed over.

#### Scenario: Keys handed over
- **WHEN** the hand-out ends without interruption
- **THEN** the member opens the files of the room that had an entry for the recovery key

#### Scenario: Other rooms of the member
- **WHEN** the member needs access to files of another room
- **THEN** the hand-out writes nothing for that room

#### Scenario: File without an entry for the recovery key
- **WHEN** a file of the room has no entry for the recovery key
- **THEN** it is counted as not handed over, and nothing is written for it

#### Scenario: Interrupted hand-out
- **WHEN** a hand-out is interrupted and started again
- **THEN** the words are asked for again, and only the files the member still lacks are read

#### Scenario: Bad entry
- **WHEN** the key from the entry of a file does not decrypt the name in its header
- **THEN** nothing is written for the file, and it is counted apart from the files without an entry

#### Scenario: Member of an archived room
- **WHEN** an administrator hands keys to a person who already is a member of an archived room
- **THEN** the keys are handed over, and no member is added

### Requirement: The time of the check is written only after a full pass

The system SHALL ask the server to record the time of a check, with the id of the recovery key it checked, only when the check has read every private room, archived ones included, to its end without a refused request. A stopped, interrupted or failed check SHALL record no time.

#### Scenario: Full pass
- **WHEN** a check read every room to its end
- **THEN** one request records the time

#### Scenario: Stopped check
- **WHEN** the administrator stops a check
- **THEN** no time is recorded

#### Scenario: Archived room
- **WHEN** the list names an archived room
- **THEN** its entries are checked like those of any other room

#### Scenario: Room refused
- **WHEN** the server refuses the entries or the headers of a room
- **THEN** the check goes on with the next room and records no time at its end

#### Scenario: Recovery key replaced during the check
- **WHEN** the server answers that the key the check names is not the current one
- **THEN** no time is recorded or shown, and the files settings are read again

## REMOVED Requirements

### Requirement: An own entry for the current key that does not open is removed

**Reason**: The entry of a user is removed by the user's own decision only.

**Migration**: Replaced by "An own entry that does not open stays until the user decides" here and by "A user asks for access to a file again" in key-management.
