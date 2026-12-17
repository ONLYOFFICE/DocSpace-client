# Spec Delta

## ADDED Requirements

### Requirement: A pin record says how the recovery key came to be trusted
The system SHALL write into every pin record of the recovery key the origin of its trust: seen for the first time, or confirmed by the user with the fingerprint shown. A record that carries no origin SHALL be read as seen for the first time. A device that holds the pin of another key SHALL follow only a record whose origin is confirmed; a device without a pin SHALL follow a record of either origin.

#### Scenario: Record written at first sight
- **WHEN** the recovery key is pinned at first sight, in the client or in the SDK
- **THEN** the record names the origin seen for the first time

#### Scenario: Record written after the user's confirmation
- **WHEN** the user trusts a key in a dialog that shows its fingerprint
- **THEN** the record names the origin confirmed

#### Scenario: Record of the earlier format
- **WHEN** a record written before this change opens
- **THEN** its key, decision, notice mark and time are read as before, and its origin is seen for the first time

#### Scenario: Pinned device and a record seen for the first time elsewhere
- **WHEN** a device with the pin of one key opens a record that names the key of the settings with the origin seen for the first time
- **THEN** the key of the settings is a changed key, the dialog is due, and the pin MUST NOT be replaced

#### Scenario: Origin that is neither value
- **WHEN** a record opens whose origin is no known value
- **THEN** it counts as no record

### Requirement: A pin record older than the last one the device knows is ignored
The system SHALL remember on the device the time of writing of the last pin record it opened and took or wrote itself, and SHALL treat a record with an earlier time as no record. A device that remembers no such time SHALL use the last sight of its pinned key in its place. A record the device writes SHALL NOT carry a time earlier than the one it remembers.

#### Scenario: Earlier record returned
- **WHEN** the record the server returns was written before the last record this device opened or wrote
- **THEN** its key, its decision and its notice mark are not applied, and the pass over existing files MUST NOT start from it

#### Scenario: Earlier record that allowed existing files
- **WHEN** the device last wrote a record with the decision declined and then reads an earlier record with the decision allowed
- **THEN** the decision stays declined

#### Scenario: Device pinned before this change
- **WHEN** a device whose pin holds no remembered time reads a record
- **THEN** the record is compared with the last sight of the pinned key

#### Scenario: Clock behind
- **WHEN** the device's clock is behind the time it remembers
- **THEN** the record it writes carries a time later than the remembered one

### Requirement: A newer record that names another key is answered by reading the settings again
The system SHALL, when the device's pin equals the recovery key of the settings and a pin record that is not older than the last one the device knows names another key, read the files settings again and SHALL NOT write the record. While the settings still carry the pinned key it SHALL keep trusting it for new files by the device's pin.

#### Scenario: Settings moved on
- **WHEN** the settings read again carry the key the record names
- **THEN** trust is decided anew for that key, by the record

#### Scenario: Settings unchanged
- **WHEN** the settings read again still carry the pinned key
- **THEN** the key stays trusted for new files, and the record is not overwritten

#### Scenario: Two devices with different keys
- **WHEN** two devices of one user hold the pins of different keys and both pages are open
- **THEN** neither writes the record in answer to the other's

### Requirement: Trust in the recovery key ends with its conditions
The system SHALL stop trusting the recovery key on the page the moment the files settings carry no key, the key is not active, the key differs from the trusted one, or the personal key is locked. From that moment it SHALL NOT write an entry for the key on upload, creation or copy, and the pass SHALL stop before its next write.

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

### Requirement: An earlier trust decision does not replace a later state
The system SHALL NOT publish the outcome of a trust decision that started before the user answered a dialog, saw the notice or gave the decision about existing files on that page, and SHALL NOT write a pin record from it.

#### Scenario: Change refused while a read is running
- **WHEN** the user refuses a changed key while an earlier read of the record is still running
- **THEN** the refusal stands for the page, and the dialog is not raised again by that read

#### Scenario: Decision given while a read is running
- **WHEN** the user declines existing files while an earlier read is still running and returns the decision allowed
- **THEN** the page holds the decision declined, and no pass starts

### Requirement: The pass asks for the decision before every batch
The system SHALL, before every batch of the pass over existing files, check that the recovery key is still the trusted one, that the pin record was read and that existing files are allowed, and SHALL end the run otherwise. A write the server refuses as a whole SHALL end the run. A page of the report that is empty or whose last id is not greater than the id asked after SHALL end the room.

#### Scenario: Decision withdrawn during the pass
- **WHEN** the user declines existing files on another device while the pass runs
- **THEN** no batch is written after the record was read again

#### Scenario: Write refused
- **WHEN** the server refuses a batch write as a whole
- **THEN** no further request of the pass is made in this run

#### Scenario: Report that does not move on
- **WHEN** a page of the report ends with an id that is not greater than the id it was asked after
- **THEN** the pass leaves that room and goes on with the next

### Requirement: A file key issued by the organization opens only with the pinned recovery key
The system SHALL treat a version 2 wrap whose sender is the id of the recovery key the device pinned, or of the recovery key in the files settings the page holds, as issued by the organization, and SHALL open it only with a public key the device pinned for the recovery key. It SHALL NOT use a key the server lists under that id, SHALL NOT pin a key under that id as a peer, and SHALL NOT ask the peer key-change question for it.

#### Scenario: Wrap of the pinned key
- **WHEN** a user's entry of a file was issued with the recovery key the device pinned
- **THEN** the file key is released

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

### Requirement: A device without a pin takes an issued file key by the user's record or a confirmation
The system SHALL, on a device that holds no pin of the recovery key, open a file key issued by the organization only after the key was pinned: by the user's own pin record that opens and names the key of the settings, or by the user's confirmation in a dialog that shows the fingerprint of that key. Without either the file SHALL NOT open. The dialog SHALL be raised by the client only.

#### Scenario: Own record names the key
- **WHEN** the device has no pin and the user's record opens and names the recovery key of the settings
- **THEN** the key is pinned and the file opens with no dialog

#### Scenario: No record
- **WHEN** the device has no pin and no record opens
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: Confirmed
- **WHEN** the user trusts the key in that dialog
- **THEN** the key is pinned, the record names the origin confirmed, and the file opens

#### Scenario: Not confirmed
- **WHEN** the user does not trust the key or closes the dialog
- **THEN** the file does not open, nothing is pinned, and the page does not ask again on its own

#### Scenario: Several files at once
- **WHEN** several issued files are read while the dialog is open
- **THEN** one dialog is shown, and its answer settles all of them

### Requirement: An opened issued entry is replaced by the user's own entry
The system SHALL, in the client, after it opened entries issued by the organization, write the user's own entry for the user's current key in their place, several files in one read and one write, with the personal key taken from its cache. An entry the server does not let the user replace SHALL stay issued and keep opening by the pin, with no error shown and no further attempt on that page. The system SHALL NOT rewrite an issued entry the user did not open.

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
- **WHEN** a file with an issued entry is never opened by the user
- **THEN** no request names it, the pass included, and the entry stays issued

### Requirement: A recipient whose entry the caller may not replace keeps it
The system SHALL treat a recipient the server names as refused in the answer of a file-key write, of one file or of a batch, as a recipient that already holds its entry: the upload, the invitation, the link creation and the re-wrap SHALL complete for the other recipients, SHALL NOT count that recipient as left without access, SHALL NOT report a failure for it and SHALL NOT send that recipient's entry again in the same operation. No interface SHALL be shown for it.

#### Scenario: Upload with a refused recipient
- **WHEN** the write of an upload answers with one member among the refused recipients
- **THEN** the upload succeeds, the other members get their entries, and no error is shown

#### Scenario: Invitation with a refused recipient
- **WHEN** the re-wrap after an invitation answers with a refused recipient for some files
- **THEN** the invitation completes and the re-wrap is not repeated for that recipient

#### Scenario: Answer without the list
- **WHEN** the answer of a write carries no list of refused recipients
- **THEN** the operation behaves as before this change

### Requirement: The private half of the recovery key is held by one recovery session
The system SHALL derive the private half of the recovery key only from words whose derived public key equals the published key of the portal, and SHALL keep it inside one session that serves one recovery of one user. The session SHALL give its holder no way to read the key. It SHALL be closed, and the key zeroed, at the end of the recovery, when the administrator stops it and when the page is closed or hidden for unloading.

#### Scenario: Words of another key
- **WHEN** the words derive a public key other than the published one
- **THEN** no session is opened and nothing derived is kept

#### Scenario: Stopped
- **WHEN** the administrator presses the stop control during a recovery
- **THEN** the session is closed, and no further file key can be issued without the words

#### Scenario: Recovery ended
- **WHEN** the recovery of the user ends, with a result or with an error
- **THEN** the session is closed

#### Scenario: Page closed
- **WHEN** the tab is closed or reloaded during a recovery
- **THEN** the key is zeroed before the page goes, and the page opened again asks for the words

#### Scenario: Next user
- **WHEN** the administrator starts the recovery of another user
- **THEN** the words are asked for again

### Requirement: Access is returned to a user from the organization's entries
The system SHALL, in a recovery, read room by room the files of the user that need access and have an entry for the recovery key, open each such entry with the session, wrap the file key for one current key of the user as a version 2 wrap whose sender is the recovery key, and write one entry per file in batches per room. Its state SHALL live on the server only. A file whose wrap could not be made SHALL be left out of the write and counted as not returned.

#### Scenario: Files returned
- **WHEN** a recovery ends without interruption
- **THEN** the user opens the returned files with the personal key they hold now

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

### Requirement: Issued file keys use the member wrap format unchanged
The system SHALL NOT change the version 2 wrap of a member or the secret of a link for the recovery, and SHALL NOT add the recovery session, the check for an issued file key or any use of version 3 to the library built for the Document Server.

#### Scenario: Issued wrap inspected
- **WHEN** a wrap issued in a recovery is inspected
- **THEN** it is a version 2 wrap of 102 bytes whose sender id is the id of the recovery key

#### Scenario: Library exports inspected
- **WHEN** the library built for the Document Server is built after this change
- **THEN** its exports are those before this change

## MODIFIED Requirements

### Requirement: The pin of the recovery key is recorded for the user's other devices
The system SHALL keep the pin as a record sealed to the user's own key and stored on the server for that user: the id and the public key of the pinned recovery key, the origin of its trust, the decision about existing files, the mark of the first-sight notice and the time of writing. A missing record, or one that does not open with the user's key, SHALL be no record. The record SHALL be requested and written only on a portal with a recovery key and while the personal key is unlocked.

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
- **WHEN** the record is absent, malformed or does not open with the user's key
- **THEN** a device without a pin behaves as at first sight, and a device whose pin equals the key of the settings keeps trusting it with the decision it remembers

#### Scenario: Record older than the device's pin
- **WHEN** the device holds a pin of another key and the record naming the key of the settings was written before the last record the device opened or wrote
- **THEN** the record MUST NOT replace the pin, and the key is a changed key

#### Scenario: Record cannot be read
- **WHEN** the request for the record fails
- **THEN** a key equal to the device's pin stays trusted for new files, no first sight is declared, and the pass over existing files does not start

### Requirement: A changed recovery key is used only after the user confirms it
The system SHALL NOT write an entry for a recovery key that differs from the user's pin, on upload, creation, copy or in the pass, until the user accepted the change. An accepted key SHALL replace the pin and the record, and a change accepted on one device SHALL be honoured on another through a record whose origin is confirmed. A refused change SHALL stay refused for the page.

#### Scenario: Upload while a change waits
- **WHEN** a file is uploaded while a changed recovery key is not confirmed
- **THEN** the upload succeeds and no entry for the recovery key is written

#### Scenario: Change accepted
- **WHEN** the user accepts the changed key
- **THEN** the pin and the record name the new key, the record names the origin confirmed, and the next upload writes an entry for it

#### Scenario: Change refused
- **WHEN** the user refuses the changed key
- **THEN** the pin and the record are unchanged, and no entry is written for the new key

#### Scenario: Accepted on another device
- **WHEN** a device with a pin of the former key reads a record that names the key of the settings, has the origin confirmed and is not older than the last record the device knows
- **THEN** the new key is pinned and trusted without a dialog

#### Scenario: Seen for the first time on another device
- **WHEN** a device with a pin of the former key reads a record that names the key of the settings with the origin seen for the first time
- **THEN** no entry is written for that key until the user confirmed the change on this device

### Requirement: The recovery private key lives for one operation
The system SHALL hold no reference to the private half of a recovery key or to its words once the operation that asked for them has ended, and SHALL zero every buffer of key material it created or got from the crypto library, on success or failure. One recovery of one user is one operation. Neither SHALL enter the personal key cache, a remembered-device record, a passkey record, browser storage, an error text or a log. Erasing is best effort: copies inside the browser engine are out of reach.

#### Scenario: Operation ends
- **WHEN** an operation that derived the recovery key ends, with a result or with an error
- **THEN** the buffers the operation held are zeroed and no later call can use the key without the words

#### Scenario: Error raised
- **WHEN** an operation with the recovery key fails
- **THEN** the text of the error carries neither a word of the secret nor a byte of the key

#### Scenario: Browser storage after an operation
- **WHEN** a recovery key was registered or checked, or a recovery was run, on a device that remembers the user's personal key and has a passkey enrolled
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

### Requirement: The editor and the link visitor page take no part in recovery-key trust
The system SHALL NOT, in the editor or on the page of a link visitor, pin the recovery key, request or write its record, show a notice, a dialog or a block about it, write an entry for it, replace an issued entry or run the pass, whether or not the portal has a recovery key. Both SHALL open a file key issued by the organization by reading the device's pin only. On the page of a link visitor this holds by its address alone.

#### Scenario: Encrypted file opened in the editor
- **WHEN** a user opens an encrypted file in the editor on a portal with a recovery key that changed
- **THEN** the file opens as before, with no notice, dialog or request about the recovery key

#### Scenario: Link visitor
- **WHEN** a visitor opens the external link of a private item
- **THEN** no request names the recovery key or its record, and nothing about it is shown

#### Scenario: Issued file in the editor on a pinned device
- **WHEN** a user opens in the editor a file whose entry was issued with the recovery key the device pinned
- **THEN** the file opens, no entry is written and nothing about the recovery key is shown

#### Scenario: Issued file in the editor on a device without a pin
- **WHEN** a user opens such a file in the editor on a device that holds no pin of the recovery key
- **THEN** the file does not open, no dialog about the recovery key is shown, and no record is requested

#### Scenario: Link visitor signed in with an unlocked key
- **WHEN** a signed-in user with an unlocked personal key opens the page of a link visitor on a portal with a recovery key
- **THEN** no notice is shown, no pin record is requested and no pass starts

### Requirement: Nothing changes on a portal without a recovery key
The system SHALL NOT send a new request, show a new dialog or show a new text on a portal whose files settings carry no recovery key. The requests of an upload, a download, an invitation, a link and a re-wrap SHALL be the ones sent before this change. The one exception is the tab of the portal settings where the portal owner of a self-hosted portal creates the key.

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

#### Scenario: Accounts list without a recovery key
- **WHEN** the portal owner or an administrator opens the accounts list on a portal without a recovery key
- **THEN** no request names a recovery administrator, and the menu of a user holds no new entry

#### Scenario: File opened without a recovery key
- **WHEN** a member opens a file of a private room on a portal without a recovery key, on a device that holds no pin of one
- **THEN** the file key is released as before this change, with the same requests

#### Scenario: Portal settings without a recovery key
- **WHEN** an administrator who is not the portal owner opens the Security category of the portal settings on a portal without a recovery key
- **THEN** the tabs are those before this change
