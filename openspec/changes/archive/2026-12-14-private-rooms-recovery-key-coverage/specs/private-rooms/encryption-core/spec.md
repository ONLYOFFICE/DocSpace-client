# Spec Delta

## ADDED Requirements

### Requirement: A recovery key is registered only after its words are confirmed
The system SHALL create the recovery key in three steps: generate the words and derive the public key, show the words and have some of them typed back, and only then send the public key. It SHALL register only a key its own generation step issued on this page, and only once the words of that key were confirmed. The private half SHALL be erased in the first step.

#### Scenario: Words generated
- **WHEN** the first step has run
- **THEN** the words and the fingerprint are available for display and no request has been sent

#### Scenario: Words typed back wrongly
- **WHEN** the words typed for the positions asked differ from the generated ones
- **THEN** the key is not confirmed and no request is sent

#### Scenario: Registration before confirmation
- **WHEN** registration is asked for a generated key whose words were not confirmed
- **THEN** it is refused and no request is sent

#### Scenario: Key the generation step did not issue
- **WHEN** registration is asked for anything but a key the generation step issued on this page
- **THEN** it is refused, so that MUST NOT become a way to register a key from words a caller supplies

#### Scenario: Words confirmed
- **WHEN** the words were confirmed and registration is asked
- **THEN** one request carries the 32-byte public key and nothing else, and the id the server issued is returned

### Requirement: A registration whose answer is lost is settled from the files settings
The system SHALL, when the answer to the registration of a recovery key does not arrive, read the files settings again and decide by the public key they carry: the same key is a success, no key means the same public key is sent again, and another key is reported to the portal owner as a key that is not the one just shown. It SHALL NOT generate new words to repeat a registration.

#### Scenario: Settings carry the same public key
- **WHEN** the answer is lost and the settings read again carry the public key that was sent
- **THEN** the creation ends as a success with the id of the settings

#### Scenario: Settings carry no key
- **WHEN** the answer is lost and the settings read again carry no recovery key
- **THEN** the same public key is sent again, and the words the owner confirmed stay the secret of the key

#### Scenario: Settings carry another key
- **WHEN** the answer is lost and the settings read again carry a different public key
- **THEN** the owner is told that the portal has another recovery key and that the words shown do not belong to it, and nothing is sent again

### Requirement: A recovery key without wraps is replaced through the same steps
The system SHALL let the portal owner replace a recovery key that no file is wrapped for yet, through the three steps of the creation. A replacement whose answer does not arrive SHALL be sent again with the same public key, and the answer that the portal already has that key SHALL end it as a success. It SHALL report a refusal with its cause and leave the published key as it is.

#### Scenario: Key replaced
- **WHEN** the owner confirms new words and the server accepts the replacement
- **THEN** the id of the new key is returned and the files settings carry the new key

#### Scenario: Files already wrapped for the key
- **WHEN** the server refuses the replacement because a file is wrapped for the current key
- **THEN** the refusal is reported with that cause and the published key stays

#### Scenario: Answer to a replacement lost
- **WHEN** the answer to a replacement does not arrive and the same public key is sent again
- **THEN** the answer carrying that public key ends the replacement as a success with its id, and no new words are generated

#### Scenario: Replacement before confirmation
- **WHEN** a replacement is asked for a generated key whose words were not confirmed
- **THEN** it is refused and no request is sent

### Requirement: An announced recovery key the settings do not show yet is read again
The system SHALL, when the portal announces a recovery key whose id the files settings read afterwards do not carry, read the settings again with pauses until that id appears or five minutes have passed. A later announcement SHALL supersede the waiting one. Meanwhile the client SHALL hold the key of the last settings it read.

#### Scenario: Id appears on a later read
- **WHEN** the announced id is missing from the first read and present in a later one
- **THEN** the client holds the key of that later read and stops reading

#### Scenario: Id never appears
- **WHEN** five minutes pass and no read carried the announced id
- **THEN** the reads stop and the client holds what the last read gave

#### Scenario: Newer announcement
- **WHEN** another announcement arrives while the client is still reading for an earlier one
- **THEN** the reads go on for the newer id only

### Requirement: The recovery key is pinned per user under a constant name
The system SHALL pin the recovery key of the portal per current user under one constant name, in the store that holds the pins of peers, and never under the id of the key. A recovery key that differs from the pin in its public key or its id SHALL be a changed key, never a first sight. The pin SHALL be made and compared only while the personal key is unlocked. A pin that cannot be read or stored SHALL leave the key untrusted.

#### Scenario: First sight
- **WHEN** an active recovery key is seen by a user who has no pin and no record of one
- **THEN** it is pinned before any entry is written for it

#### Scenario: Same key seen again
- **WHEN** the recovery key of the settings equals the pin
- **THEN** it is trusted without a notice or a dialog

#### Scenario: New id on the same portal
- **WHEN** the settings carry a recovery key with another id or another public key than the pin
- **THEN** it is a changed key and MUST NOT be pinned as first seen

#### Scenario: Pin store cannot be read
- **WHEN** the pin cannot be read or stored
- **THEN** the recovery key is not trusted and no entry is written for it

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** no pin is made, no record is requested and no notice or dialog about the recovery key is shown

### Requirement: The pin of the recovery key is recorded for the user's other devices
The system SHALL keep the pin as a record sealed to the user's own key and stored on the server for that user: the id and the public key of the pinned recovery key, the user's decision about existing files, whether the first-sight notice was shown, and the time of writing. It SHALL treat a missing record, or one that does not open with the user's key, as no record. It SHALL request and write the record only on a portal with a recovery key and only while the personal key is unlocked.

#### Scenario: Record written at first sight
- **WHEN** the recovery key is pinned at first sight
- **THEN** a record naming it, with no decision about existing files and with the mark of whether the notice was shown, is sealed and stored

#### Scenario: Second device
- **WHEN** a device without a pin reads a record that opens and names the recovery key of the settings
- **THEN** the key is pinned and trusted with no dialog, the decision of the record applies, and no notice is shown unless the record says none was shown yet

#### Scenario: Record names another key
- **WHEN** a device without a pin reads a record that opens and names another key than the settings carry
- **THEN** it is a changed key, not a first sight

#### Scenario: Record that does not open
- **WHEN** the record is absent, malformed or does not open with the user's key
- **THEN** a device without a pin behaves as at first sight, and a device whose pin equals the key of the settings keeps trusting it with the decision it remembers

#### Scenario: Record older than the device's pin
- **WHEN** the device holds a pin of another key and the record naming the key of the settings was written before the device last saw its pinned key
- **THEN** the record MUST NOT replace the pin, and the key is a changed key

#### Scenario: Record cannot be read
- **WHEN** the request for the record fails
- **THEN** a key equal to the device's pin stays trusted for new files, no first sight is declared, and the pass over existing files does not start

### Requirement: A record stored elsewhere is read again
The system SHALL, when the server announces that the user's record of the recovery key was stored, read the record again and decide the trust of the key anew, while the page holds a recovery key and the personal key is unlocked. It SHALL write the record only when what it would write differs from the record it read.

#### Scenario: Decision made in another tab or on another device
- **WHEN** the user allows existing files elsewhere while this page is open and unlocked
- **THEN** this page reads the record again, applies the decision, and the pass over existing files may start from it

#### Scenario: Change trusted elsewhere
- **WHEN** the user trusts a changed recovery key elsewhere while this page waits for the same change
- **THEN** this page reads the record again and trusts the new key without its dialog

#### Scenario: Announcement while locked or without a key
- **WHEN** the announcement comes while the personal key is locked or the page holds no recovery key
- **THEN** no request is made

#### Scenario: Own write announced back
- **WHEN** the page's own write of the record is announced to it
- **THEN** it reads the record once more and writes nothing

### Requirement: A changed recovery key is used only after the user confirms it
The system SHALL NOT write an entry for a recovery key that differs from the user's pin, on upload, creation, copy or in the pass, until the user accepted the change. An accepted key SHALL replace the pin and the record, and a change accepted on one device SHALL be honoured on another through the record. A refused change SHALL stay refused for the page.

#### Scenario: Upload while a change waits
- **WHEN** a file is uploaded while a changed recovery key is not confirmed
- **THEN** the upload succeeds and no entry for the recovery key is written

#### Scenario: Change accepted
- **WHEN** the user accepts the changed key
- **THEN** the pin and the record name the new key, and the next upload writes an entry for it

#### Scenario: Change refused
- **WHEN** the user refuses the changed key
- **THEN** the pin and the record are unchanged, and no entry is written for the new key

#### Scenario: Accepted on another device
- **WHEN** a device with a pin of the former key reads a record that names the key of the settings and was written after the device last saw its pinned key
- **THEN** the new key is pinned and trusted without a dialog

### Requirement: Existing files are covered only after one confirmation
The system SHALL NOT write an entry for the recovery key to a file that existed before, unless the user confirmed once that the organization may open the files made earlier. The decision SHALL be kept in the record, for every device of the user, and next to the device's pin. It SHALL carry over to a changed key the user accepts. Where no record opens, the decision the device remembers SHALL count, and only a device that remembers none SHALL ask.

#### Scenario: Not asked yet
- **WHEN** the recovery key is trusted and the user gave no decision
- **THEN** new files get the entry and no existing file does

#### Scenario: Allowed
- **WHEN** the user allows it
- **THEN** the record holds the decision and the pass over existing files may start

#### Scenario: Declined
- **WHEN** the user declines
- **THEN** the record holds the decision, the pass does not start, and the question is not raised again on its own

#### Scenario: Changed key accepted after allowing
- **WHEN** a user who allowed existing files accepts a changed recovery key
- **THEN** the record names the new key with the decision allowed, no question is raised, and the pass goes on with the new key

#### Scenario: Changed key accepted after declining
- **WHEN** a user who declined accepts a changed recovery key
- **THEN** the decision stays declined and no existing file is covered

#### Scenario: Changed key accepted with no record
- **WHEN** a user accepts a changed recovery key on a device that remembers the decision allowed, and no record opens at that moment
- **THEN** the decision allowed is carried to the new key and written into the new record, and no question is raised

#### Scenario: Device that remembers no decision
- **WHEN** no record opens on a device that holds no decision
- **THEN** new files get the entry, no existing file does, and the user is asked

#### Scenario: Decision changed on another device while no record opens
- **WHEN** the user changed the decision on another device and this device can open no record
- **THEN** this device acts on the decision it remembers, until a record opens

#### Scenario: Changed key not accepted yet
- **WHEN** a user who allowed existing files has not accepted a changed recovery key
- **THEN** no existing file gets an entry for the new key

### Requirement: Upload, creation and copy write an entry for the trusted recovery key
The system SHALL add one version 3 entry for the recovery key to a file it uploads, creates or copies into a private room, while that key is active, pinned and no change waits: recipient id and key id are the id of the recovery key, and the maker inside the wrap is the uploader. The entry SHALL be sent apart from the uploader's own entry, and its failure SHALL NOT fail or remove the upload.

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
- **WHEN** the write of the entry for the recovery key fails
- **THEN** the uploaded file stays with the entries of the uploader and the members, and the upload is a success

#### Scenario: Key not trusted
- **WHEN** the recovery key is not active, not pinned, or a change of it waits for the user
- **THEN** no entry for it is written and the requests of the upload are those of a portal without a recovery key

#### Scenario: Public key the wrap refuses
- **WHEN** the public key of the recovery key is one the key exchange refuses
- **THEN** no entry is written and no file key is sent anywhere for it

### Requirement: Invitation, link creation and member re-wrap write no entry for the recovery key
The system SHALL NOT add an entry for the recovery key when a member is invited, a link is created or files are re-wrapped for members. The recovery key SHALL NOT be treated as a member: no name is requested for its id, and it appears in no message about skipped or unreachable members.

#### Scenario: Member invited
- **WHEN** a member is invited into a private room on a portal with a trusted recovery key
- **THEN** the file-key writes of the invitation carry the entries of members and links only

#### Scenario: Link created
- **WHEN** a link is created for a private room or one of its items
- **THEN** the file-key writes carry no entry for the recovery key

#### Scenario: Id of the recovery key in an answer
- **WHEN** an answer names the id of the recovery key among skipped ids
- **THEN** no profile is requested for that id and no message names it as a member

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

### Requirement: The client shows a pass that writes as an operation
The system SHALL show, in the client, a run of the pass that writes entries in the panel of operations with the text Common:ReEncryptingFiles, as the re-wrap for invited members is shown, and SHALL show nothing for a run with nothing to write.

#### Scenario: Pass with files to write
- **WHEN** a run of the pass writes its first batch
- **THEN** the panel of operations shows Common:ReEncryptingFiles with the share of the rooms done, until the run ends

#### Scenario: Nothing to write
- **WHEN** the reports of every room name no file
- **THEN** no operation is shown

### Requirement: The pass takes the personal key anew for every batch
The system SHALL read the unlocked personal key from its cache for each batch of the pass and SHALL NOT keep it between batches, suspend the auto-lock or ask the user to unlock. A lock SHALL stop the pass at the boundary of a batch.

#### Scenario: Key locked during the pass
- **WHEN** the personal key is locked, by the user or by the auto-lock, while a batch is processed
- **THEN** no further batch is started, and no unlock dialog is raised by the pass

#### Scenario: Auto-lock during a long pass
- **WHEN** the pass runs longer than the auto-lock timeout with no user activity
- **THEN** the key locks as it would without the pass

#### Scenario: Key unlocked again
- **WHEN** the key is unlocked after a pass stopped
- **THEN** the pass starts again from the report

### Requirement: One tab runs the pass at a time
The system SHALL run the pass in one tab of the user per portal at a time, by a lock of the browser shared by the tabs of the origin. A tab that does not get the lock SHALL NOT run the pass and SHALL NOT queue for it. A browser without such a lock SHALL run no pass.

#### Scenario: Two tabs unlocked
- **WHEN** two tabs of the user fulfil the conditions of the pass at the same time
- **THEN** one of them sends the requests of the pass and the other sends none

#### Scenario: Tab with the lock closed
- **WHEN** the tab that runs the pass is closed
- **THEN** another tab may run it the next time its conditions are checked

### Requirement: The pass does not rewrite entries issued by the organization
The system SHALL NOT, in the pass of this change, open or rewrite a user's entry that was issued with the recovery key. The pass writes entries for the recovery key only and leaves every entry of a user as it is.

#### Scenario: Batch written by the pass
- **WHEN** the pass writes a batch
- **THEN** every entry in it is a version 3 entry for the recovery key, and no entry of a user or a link is sent

### Requirement: The editor and the link visitor page take no part in recovery-key trust
The system SHALL NOT, in the editor or on the page of a link visitor, pin the recovery key, request or write its record, show a notice, a dialog or a block about it, write an entry for it or run the pass, whether or not the portal has a recovery key.

#### Scenario: Encrypted file opened in the editor
- **WHEN** a user opens an encrypted file in the editor on a portal with a recovery key that changed
- **THEN** the file opens as before, with no notice, dialog or request about the recovery key

#### Scenario: Link visitor
- **WHEN** a visitor opens the external link of a private item
- **THEN** no request names the recovery key or its record, and nothing about it is shown

### Requirement: No protection against a recovery key substituted at first sight
The system SHALL NOT protect a user against a server that presents a recovery key of its own the first time that user's browser sees one: the key is pinned without a question, and the files uploaded afterwards get an entry for it. The fingerprint shown to the user is the only means to compare the key outside the portal. A server that withholds or returns an earlier record SHALL cause a question at most, never a silent change of a device's pin.

#### Scenario: Key supplied by the server at first sight
- **WHEN** the server presents, to a user with no pin and no record, a recovery key that is not the organization's
- **THEN** it is pinned as first seen, the notice shows its fingerprint, and new files get an entry for it

#### Scenario: Record withheld from a device with a pin
- **WHEN** the server returns no record to a device whose pin differs from the key of the settings
- **THEN** the key-change dialog is shown and no entry is written for the new key unless the user accepts it

## MODIFIED Requirements

### Requirement: The recovery key of the portal is read from the files settings
The system SHALL take the recovery key of the portal (its id, public key and state) from the files settings it already loads, and SHALL treat a portal whose settings carry none as having no recovery key. It SHALL compute the fingerprint of that key in the browser, as the fingerprint of a personal key. A key whose state is not active, or whose public key is not 32 bytes, SHALL NOT count as active. Being active is no statement of trust.

#### Scenario: Settings without the key
- **WHEN** the files settings carry no recovery key
- **THEN** the portal counts as having no recovery key

#### Scenario: Active key
- **WHEN** the files settings carry a recovery key in the active state
- **THEN** its id, public key and the fingerprint computed from the public key are available to the client

#### Scenario: State the client does not know
- **WHEN** the recovery key comes with a state other than active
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

### Requirement: Only the public half of the recovery key leaves the browser
The system SHALL send the server nothing of a recovery key but its public half. The 24 words, the private half and any sealed form of either SHALL NOT be sent, and no sealed form of either SHALL be kept on the server.

#### Scenario: Key registered
- **WHEN** a recovery key is created
- **THEN** new words are generated, the words and the fingerprint are given to the caller once, and after the words were confirmed the request carries the 32-byte public key derived from them and nothing else

#### Scenario: Registration refused
- **WHEN** the server refuses the registration
- **THEN** the refusal is reported with its cause, and nothing of the key stays in the browser

#### Scenario: Pin record
- **WHEN** the record of a user's pin is written
- **THEN** it holds the id and the public key of the recovery key and nothing of the words or the private half

### Requirement: Nothing changes on a portal without a recovery key
The system SHALL NOT send a new request, show a new dialog or show a new text on a portal whose files settings carry no recovery key. The requests of an upload, a download, an invitation, a link and a re-wrap SHALL be the ones sent before this change.

#### Scenario: Upload without a recovery key
- **WHEN** a member uploads a file into a private room on a portal without a recovery key
- **THEN** the requests sent, in their order and with their bodies' fields, are those of an upload before this change

#### Scenario: Page opened without a recovery key
- **WHEN** a user opens a private room on a portal without a recovery key
- **THEN** no request names the recovery key, and no dialog, notice or text about it is shown

#### Scenario: Key unlocked without a recovery key
- **WHEN** a user unlocks the personal key on a portal without a recovery key
- **THEN** no pin record is requested or written, no report of uncovered files is requested, and no pass runs

#### Scenario: Keys management without a recovery key
- **WHEN** a user opens Keys management on a portal without a recovery key
- **THEN** the page is the one shown before this change, with no block about a recovery key

### Requirement: No cross-device pin sync and no key transparency
The system SHALL NOT synchronise peer-key pins between devices and SHALL NOT consult a key-transparency log; each device builds its own pins. The pin of the recovery key of the portal is the one exception: it reaches the user's other devices as a record sealed to the user's own key.

#### Scenario: Key accepted on one device
- **WHEN** a changed peer key is accepted on device A
- **THEN** device B still shows the key-change dialog for the same peer

#### Scenario: Recovery key accepted on one device
- **WHEN** a changed recovery key is accepted on device A
- **THEN** device B, once it reads the record written by device A, trusts that key without a dialog

## REMOVED Requirements

### Requirement: File operations write no entry for the recovery key
**Reason**: Stage 1 wrote no entry for the recovery key by design and left coverage to this change. Upload, creation and copy now write one for a trusted key.
**Migration**: The behaviour is split into "Upload, creation and copy write an entry for the trusted recovery key" and "Invitation, link creation and member re-wrap write no entry for the recovery key". The unit case "Upload on a portal with a recovery key" is rewritten for a key that is not trusted (scenario "Key not trusted") and a new case covers a trusted key.
