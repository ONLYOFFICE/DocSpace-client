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

#### Scenario: Decision taken back and given again
- **WHEN** the user declines existing files and allows them again on the same page
- **THEN** the pass runs once more, for the files uploaded meanwhile too

### Requirement: Upload, creation and copy write an entry for the trusted recovery key

The system SHALL add one version 3 entry for the recovery key to a file it uploads, creates or copies into a private room, while that key is active, pinned and no change waits: recipient id and key id are the id of the recovery key, and the maker inside the wrap is the uploader. The entry SHALL be sent apart from the uploader's own entry, once more after a failure that may pass, and its failure SHALL NOT fail or remove the upload.

#### Scenario: Upload with a trusted recovery key
- **WHEN** a member uploads a file into a private room on a portal whose recovery key the member's browser trusts
- **THEN** the file gets the entries of the uploader, the members and the covering links as before, and one version 3 entry for the recovery key

#### Scenario: Creation and copy
- **WHEN** a member creates a file in a private room or copies one into it
- **THEN** the new file gets one entry for the recovery key, as an uploaded file does

#### Scenario: Entry skipped or already stored
- **WHEN** the answer names the id of the recovery key among the skipped ids or among the entries already stored
- **THEN** the upload is a success and nothing is reported to the user

#### Scenario: Entry refused
- **WHEN** the server refuses the entry for the recovery key, or its second write fails too
- **THEN** the uploaded file stays with the entries of the uploader and the members, and the upload is a success

#### Scenario: Entry sent again
- **WHEN** the first write of the entry gets no answer, or an answer with 429 or 5xx
- **THEN** it is sent once more, and not a third time

#### Scenario: Key no longer trusted before the entry is sent again
- **WHEN** the first write failed and the recovery key stopped being trusted meanwhile
- **THEN** the entry is not sent again

#### Scenario: Key not trusted
- **WHEN** the recovery key is not active, not pinned, or a change of it waits for the user
- **THEN** no entry for it is written and the requests of the upload are those of a portal without a recovery key

#### Scenario: Public key the wrap refuses
- **WHEN** the public key of the recovery key is one the key exchange refuses
- **THEN** no entry is written and no file key is sent anywhere for it

#### Scenario: Upload while the trust is being decided
- **WHEN** an upload ends while the trust of the recovery key is still being decided, right after the personal key was unlocked
- **THEN** the entry waits for that decision for five seconds at most and is written when the key is trusted; the shares of the members do not wait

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

#### Scenario: Another key in the settings
- **WHEN** the settings come with another key than the trusted one, and the decision about it is still running
- **THEN** no entry is written for the former key

### Requirement: An announced recovery key the settings do not show yet is read again
The system SHALL, when the portal announces a recovery key whose id or state the files settings read afterwards do not carry, read the settings again with pauses until both appear, the key the client held is gone from them, or five minutes have passed. A later announcement SHALL supersede the waiting one. Meanwhile the client SHALL hold the key of the last settings it read.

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

#### Scenario: Key deleted
- **WHEN** the key the client holds is announced and a read carries no key
- **THEN** the client holds no key and stops reading

#### Scenario: Earlier read that answers later
- **WHEN** a settings read that started earlier answers after a later one
- **THEN** the client keeps the key of the later read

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

#### Scenario: Confirmed in another tab
- **WHEN** the user confirms the key in another tab or on another device while the dialog is open
- **THEN** the dialog closes, the file opens, and this page writes no second record
