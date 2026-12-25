# Spec Delta

## ADDED Requirements

### Requirement: The words of the recovery key open every covered file
The system SHALL NOT limit by cryptography what a holder of the 24 words can open: the words, together with the stored entries and files, open every file that has an entry for the recovery key. The list of recovery administrators decides who may act through the portal and whose name the audit trail carries. It is no protection against a person who knows the words and has the stored data.

#### Scenario: Administrator taken off the list
- **WHEN** a recovery administrator who knows the words is removed from the list
- **THEN** the portal refuses their recovery actions, and the words still fit the recovery key until it is changed

### Requirement: Disabling the recovery key takes nothing back
The system SHALL NOT claim that disabling or deleting the recovery key ends the access somebody already obtained with it. The deletion removes the stored entries of the recovery key; the keys of the files stay the same, so whoever took the key of a file from such an entry can still open that file.

#### Scenario: Key deleted after a recovery
- **WHEN** access was returned to a user, the user's own entry replaced the issued one, and the recovery key is then disabled and deleted
- **THEN** the user still opens the file

### Requirement: No protection against a recipient key substituted in a recovery
The system SHALL NOT protect a recovery against a server that presents a key of its own as the key of the user access is returned to. The fingerprint shown before the words are asked is the only means to compare that key with its owner outside the portal. The comparison is left to the recovery administrator, and the system SHALL NOT report a recipient as verified.

#### Scenario: Fingerprint not compared
- **WHEN** a recovery administrator goes on without comparing the fingerprint
- **THEN** the file keys are wrapped for the key the server named, and nothing says that the recipient was verified

### Requirement: The recovery key does not resist a quantum computer
The system SHALL NOT claim that the entries of the recovery key stay closed to somebody with a quantum computer. The key agreement of the entries gives no such protection, and one recovery key opens every covered file. The version and the suite named in an entry leave room for another suite later.

#### Scenario: Entry of another version or suite
- **WHEN** an entry carries a version or a suite the client does not know
- **THEN** it does not open, and it is not read as an entry of the present one

### Requirement: A checked entry is not proof that the content opens
The system SHALL NOT present an entry that passed the check of the prepared files as proof that the content of the file can be recovered: the check compares the entry with the name in the header of the file and reads no content. A file without such a name is returned to a user without this comparison.

#### Scenario: Result of the check
- **WHEN** the check ends
- **THEN** the good entries are named as entries that passed the check, and nothing says that the content of their files was read

### Requirement: The words of the recovery key are entered on a page the server delivers
The system SHALL NOT protect the 24 words against the code of the page they are entered on: the page comes from the portal's server, as every page of private rooms does. It SHALL keep to what a page can keep: nothing of the words is sent or stored, and the private half lives for one operation.

#### Scenario: Words entered for an operation
- **WHEN** a recovery administrator enters the 24 words
- **THEN** no request carries them, and nothing derived from them is left in the storage of the browser

### Requirement: A former key whose words may be known is not accepted again
The system SHALL accept no recovery key of the files settings that the device pinned and marked as a former one whose words may be known to others, by its id or by its public half. It SHALL ask nobody about that key, SHALL write nothing for it, neither an entry nor a pin nor the user's record, and no record of the user SHALL settle it, in the client and in the SDK. Files SHALL go on opening, uploading and downloading by the user's own entries.

#### Scenario: Marked key in the settings
- **WHEN** the files settings name a marked key as the recovery key, and it is the key the device saw last
- **THEN** new files get no entry for it, the pass over existing files does not start, and no dialog offers to trust it

#### Scenario: Record that confirms the marked key
- **WHEN** a newer record of the user names the marked key as confirmed
- **THEN** the key MUST NOT be accepted

#### Scenario: Marked key under another id
- **WHEN** the settings name the public half of a marked key under a new id
- **THEN** the key MUST NOT be accepted

#### Scenario: Another key after it
- **WHEN** the administrator replaces the marked key with a new one
- **THEN** the new key is met as any changed key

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

#### Scenario: Files settings not read yet
- **WHEN** a page of the client, of the SDK or of the editor reads such an entry while its files settings are being read
- **THEN** the check waits for that read and decides by the keys it names

#### Scenario: Files settings not read
- **WHEN** the files settings were not asked for yet or their read failed, and the entry names a key the device pinned
- **THEN** the file key MUST NOT be released, the answer is that the check is unavailable, and nobody is asked about the key

### Requirement: A new device cannot prove that the key it is shown is the latest
The system SHALL NOT claim to a user on a device without a pin that the recovery key it is shown is the latest one of the organization: a server that returns earlier settings together with an earlier record of the user is not told apart from one that is up to date. The same holds for the mark of a former key whose words may be known. The fingerprint, compared outside the portal, is the only means; the date shown with it comes from the server and proves nothing.

#### Scenario: Earlier settings and record
- **WHEN** a device without a pin is given an earlier recovery key and an earlier record that names it
- **THEN** the key is pinned as the record says, and Keys management shows its fingerprint and its date

#### Scenario: Device that knows a later record
- **WHEN** a device that opened a later record is given the earlier ones
- **THEN** the earlier record is ignored, and the pin MUST NOT be replaced without the user

#### Scenario: Earlier settings without a record
- **WHEN** a device without a pin is given an earlier recovery key and no record of the user
- **THEN** the key is pinned as first seen, and the notice shows its fingerprint

### Requirement: A change of the recovery key does not change the keys of the files
The system SHALL NOT give a file a new key when the recovery key is changed, and SHALL NOT claim that it does: whoever read the key of a file with the former words keeps it. The change protects the entries written after it. The deletion of the entries of the former key ends their use on the portal and does not reach copies of its database made earlier, which the former words still open.

#### Scenario: File after a change
- **WHEN** the recovery key is changed and the file is carried over
- **THEN** the content of the file and the entries of its members are unchanged

#### Scenario: What the dialog says
- **WHEN** the caller says that the former words may be known to others
- **THEN** the dialog says that the files keep their keys and that the entries of the former key should be deleted soon

#### Scenario: Copy of the database made before the deletion
- **WHEN** somebody has the former words and a copy of the database and the storage from before the entries of the former key were deleted
- **THEN** they open the files that had an entry for the former key in that copy

### Requirement: Stored entries of the recovery key are checked against the files
The system SHALL, in a check run by a recovery administrator, read room by room the entries stored for the key of the session, named in every read, with the header bytes of their files, and decrypt the name in each header with the file key from the entry. An entry that opens and decrypts the name is good; one that does not open, or whose key fails on the name, is bad. A file whose header holds no name, or cannot be read, SHALL be counted as not checked and SHALL NOT be counted as bad.

#### Scenario: Entry made with the key
- **WHEN** an entry holds the file key of its file, wrapped for the recovery key
- **THEN** it is counted as good

#### Scenario: Entry with another file key
- **WHEN** an entry opens with the session and its key does not decrypt the name of the file
- **THEN** it is counted as bad, with the id of the user who wrote it

#### Scenario: Entry that does not open
- **WHEN** an entry does not open with the session
- **THEN** it is counted as bad, with the id of the user who wrote it

#### Scenario: Header without a name
- **WHEN** the header of a file holds no encrypted name
- **THEN** the file is counted as not checked

#### Scenario: Name that does not fit
- **WHEN** the encrypted name of a file is longer than the header bytes the server gives hold
- **THEN** the file is counted as not checked

#### Scenario: Nothing kept of the files
- **WHEN** an entry was checked
- **THEN** the file key is wiped, and the page keeps neither the key nor the decrypted name

#### Scenario: Key replaced while the check reads
- **WHEN** the recovery key is replaced while a check of the former one runs
- **THEN** no entry stored for the new key is read by that check or counted as bad

### Requirement: The check deletes nothing on its own
The system SHALL NOT ask the server to delete an entry of the recovery key during the check. It SHALL delete the entries it found bad only after the recovery administrator confirmed the deletion in a separate step that names their number and takes the password of the administrator's own account, and SHALL NOT delete a good entry or one it did not check.

#### Scenario: Check ended with bad entries
- **WHEN** a check ends and found bad entries
- **THEN** no request has deleted anything

#### Scenario: Deletion confirmed
- **WHEN** the administrator confirms the deletion with the password of the own account
- **THEN** the bad entries are deleted room by room, at most 200 of a room in one request, and their files are reported as files without an entry for the recovery key again

#### Scenario: Deletion not confirmed
- **WHEN** the administrator closes the result without confirming
- **THEN** every entry stays as it was

#### Scenario: Password refused
- **WHEN** the server refuses the password sent with the deletion, or answers that further attempts are blocked, each told by the type of the error and not by its text
- **THEN** the whole deletion stops, no further request is sent, and every entry not deleted yet stays as it was

#### Scenario: Room refused in a deletion
- **WHEN** the server refuses the deletion for one room for another reason than the password
- **THEN** the entries of that room stay, and the deletion goes on with the next room

#### Scenario: Deletion names the key of the check
- **WHEN** the client asks the server to delete entries a check found bad
- **THEN** every request names the recovery key the check was made for

#### Scenario: Entry stored again since the check
- **WHEN** an entry the check found bad was stored again or removed before the deletion is confirmed
- **THEN** no request names its file, and it is no longer listed as bad

### Requirement: The client shows a pass that writes as an operation
The system SHALL show, in the client, a run of the pass that writes entries in the panel of operations with the text Common:ReEncryptingFiles, as the re-wrap for invited members is shown, and SHALL show nothing for a run with nothing to write.

#### Scenario: Pass with files to write
- **WHEN** a run of the pass writes its first batch
- **THEN** the panel of operations shows Common:ReEncryptingFiles with the share of the rooms done, until the run ends

#### Scenario: Nothing to write
- **WHEN** the reports of every room name no file
- **THEN** no operation is shown

#### Scenario: Pass that did not reach every file
- **WHEN** a run that wrote entries was stopped, by a lock of the personal key, a change of the recovery key or a refused write, or could not read a room, or the server refused or did not store a file
- **THEN** the operation ends as one with an error, not as one done

### Requirement: A replaced recovery key stops being active at once
The system SHALL stop counting a recovery key as active as soon as the files settings carry another key, and SHALL count the new key as active only once its fingerprint is computed. When the server names the id of the recovery key among the recipients it skipped in a file-key write, the system SHALL read the files settings again. Ids of the recovery key SHALL be compared without regard to case.

#### Scenario: Fingerprint of the new key not computed
- **WHEN** the settings carry another key and its fingerprint cannot be computed
- **THEN** no key is active, and the former key MUST NOT stay active

#### Scenario: Key id among the skipped
- **WHEN** a file-key write answers with the id of the recovery key among the skipped recipients
- **THEN** the files settings are read again, and the file is not counted as covered

#### Scenario: Id in another case
- **WHEN** the server names the id of the key in another letter case than the settings
- **THEN** it is the same key

#### Scenario: Key id among the skipped in a batch of the pass
- **WHEN** the answer to a batch of the pass names the id of the recovery key among the skipped recipients of its files
- **THEN** the files settings are read again once for the batch, and the pass stops with no further write

### Requirement: An earlier trust decision does not replace a later state
The system SHALL NOT publish the outcome of a trust decision that started before the user answered a dialog, saw the notice or gave the decision about existing files on that page, and SHALL NOT write a pin record from it. Once the files settings name another recovery key, an answer, a notice or a decision about the key before it SHALL NOT end the trust decision about the new key, and the first-sight notice SHALL name only the key the trust decision was made for.

#### Scenario: Change refused while a read is running
- **WHEN** the user refuses a changed key while an earlier read of the record is still running
- **THEN** the refusal stands for the page, and the dialog is not raised again by that read

#### Scenario: Decision given while a read is running
- **WHEN** the user declines existing files while an earlier read is still running and returns the decision allowed
- **THEN** the page holds the decision declined, and no pass starts

#### Scenario: Another key in the settings while the page answers for the one before it
- **WHEN** the files settings name another recovery key while the shown notice, a decision or an answer about the key before it is being recorded
- **THEN** the page comes to the trust state of the new key, and no notice names the new key as seen for the first time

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

### Requirement: An interrupted check goes on from where it stopped

The system SHALL keep in the browser, per user and recovery key, the position of a running check: the room, the last file, the counts, and the bad entries with their authors and digests. A check started again SHALL ask for the words and go on from the first listed room whose id is not below the saved one. The position SHALL be dropped when the check ends, unless its time could not be saved, and ignored when over 24 hours old or of another recovery key. It SHALL hold no word, key or file name.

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
- **THEN** it holds ids, counts and digests of the stored bad entries only, and nothing derived from the recovery secret

#### Scenario: Position older than a day
- **WHEN** a check is started more than 24 hours after the last position was saved
- **THEN** the position is dropped and the check starts from the first room

#### Scenario: Position without a time
- **WHEN** the kept position does not name when it was saved or when its check began
- **THEN** it is dropped like an old one

#### Scenario: Check started in a second tab
- **WHEN** a check is started while another tab of the user runs one
- **THEN** it starts from the first room, and neither reads nor writes the kept position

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

### Requirement: The time of the check is written only after a full pass

The system SHALL ask the server to record a check, with the id of its recovery key, only when it read every private room, archived ones included, to its end without a refused request, and no damaged entry it found is left. The time sent SHALL be the one the server named with the first page of rooms the check read, unchanged, also after an interruption. Any other check SHALL record no time. When the server does not record the time, the position of the check SHALL stay for the next run.

#### Scenario: Full pass
- **WHEN** a check read every room to its end and found no damaged entry
- **THEN** one request records the time the check began

#### Scenario: Check gone on with after an interruption
- **WHEN** an interrupted check is started again and reads the remaining rooms
- **THEN** the time recorded is the one its first run began at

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

#### Scenario: Damaged entry found
- **WHEN** a check read every room to its end and found an entry that does not open its file
- **THEN** no time is recorded while such an entry is left

#### Scenario: Damaged entries deleted
- **WHEN** every damaged entry such a check found was deleted
- **THEN** one request records the time the check began, and no room is read again for it

#### Scenario: Time that could not be saved
- **WHEN** the server fails to record the time of a full check, and the check is started again within 24 hours
- **THEN** no room read before the saved position is read again, and the time is asked for once more

### Requirement: The pass does not rewrite entries issued by the organization
The system SHALL write, in the pass, entries for the recovery key only, and SHALL leave every entry of a user or a link as it is. It SHALL open a user's entry issued by the organization under the same check as every reader. An entry the pass opened counts as opened for its replacement by the user's own entry, which is a write apart from the pass.

#### Scenario: Batch written by the pass
- **WHEN** the pass writes a batch
- **THEN** every entry in it is a version 3 entry for the recovery key, and no entry of a user or a link is sent

#### Scenario: Entry issued with the former key
- **WHEN** the recovery key was changed, and the user's entry of a file was issued with the former key, which the user confirmed on the device
- **THEN** the pass covers the file for the present key

#### Scenario: Entry issued with a former key that was not confirmed
- **WHEN** the device holds no confirmed pin of the former key that issued the entry
- **THEN** the pass writes nothing for the file and goes on with the next one

### Requirement: An opened issued entry is replaced by the user's own entry
The system SHALL, in the client, after it opened entries issued by the organization, write the user's own entry in their place, several files in one read and one write, with the personal key taken from its cache. An entry the server does not let the user replace SHALL stay issued and keep opening by the pin, with no error and no new attempt on that page. An issued entry that nothing opened SHALL NOT be rewritten, and an entry that is already the user's own SHALL NOT be written or counted.

#### Scenario: List of a room opened
- **WHEN** the names of fifty files with issued entries are decrypted for a list
- **THEN** their own entries are written in one request, not one per file

#### Scenario: Entry replaced
- **WHEN** an issued entry was replaced
- **THEN** the file opens with the user's own entry, and its entry for the recovery key stays as it is

#### Scenario: Personal key locked
- **WHEN** the personal key is locked before the write
- **THEN** nothing is written, and no unlock is asked for

#### Scenario: Member without the right to add content
- **WHEN** the server refuses the replacement because the user may not add content to the room
- **THEN** the file still opens with the issued entry, no error is shown, and the write is not sent again on this page

#### Scenario: File never opened
- **WHEN** a file with an issued entry is opened neither by the user nor by the pass
- **THEN** no write names it, and the entry stays issued

#### Scenario: File opened by the pass
- **WHEN** the pass opened an issued entry to prepare the file for the present recovery key
- **THEN** the user's own entry is written in its place, as after an opening by the user

#### Scenario: Same file opened in two tabs
- **WHEN** two tabs of the user open the same issued file and the first has replaced its entry
- **THEN** the second writes nothing for that file and does not count it
