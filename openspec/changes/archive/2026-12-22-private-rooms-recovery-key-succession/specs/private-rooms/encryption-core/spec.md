## RENAMED Requirements

- FROM: `### Requirement: A device without a pin takes an issued file key by the user's record or a confirmation`
- TO: `### Requirement: An issued file key waits for a confirmed pin of the recovery key`

## MODIFIED Requirements

### Requirement: The recovery private key lives for one operation
The system SHALL hold no reference to the private half of a recovery key or to its words once its operation has ended, and SHALL zero every buffer of key material it created or got from the crypto library, on success or failure. One recovery, one hand-out to a member of a room and one check of the stored entries are one operation each. Neither SHALL enter the personal key cache, a remembered-device record, a passkey record, browser storage, an error text or a log. Erasing is best effort.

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

### Requirement: Nothing changes on a portal without a recovery key
The system SHALL NOT send a new request, show a new dialog or show a new text on a portal whose files settings carry no recovery key. The requests of an upload, a download, an invitation, a link and a re-wrap SHALL be the ones sent before this change. The one exception is the tab of the portal settings, shown on a self-hosted portal to the portal owner and to the recovery administrators the list names, where the key is created.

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
- **WHEN** an administrator who is neither the portal owner nor named in the list of recovery administrators opens the Security category of the portal settings on a portal without a recovery key
- **THEN** the tabs are those before this change

#### Scenario: Nobody appointed
- **WHEN** a portal has no recovery key and its list of recovery administrators is empty
- **THEN** nobody but the portal owner sees the tab, and nobody but the owner on that tab sends a request that names a recovery administrator

#### Scenario: Own entry that does not open without a recovery key
- **WHEN** a member's own entry of a file does not open on a portal without a recovery key
- **THEN** the file fails to open as before this change, and no request removes the entry

### Requirement: A file key issued by the organization opens only with the pinned recovery key
The system SHALL treat a version 2 wrap whose sender is the id of the recovery key the device pinned, or of the recovery key in the files settings the page holds, as issued by the organization, and SHALL open it only with a public key the device pinned for the recovery key and whose trust is confirmed. It SHALL NOT use a key the server lists under that id, SHALL NOT pin a key under that id as a peer, and SHALL NOT ask the peer key-change question for it.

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

### Requirement: An issued file key waits for a confirmed pin of the recovery key
The system SHALL, on a device whose pin of the recovery key is missing or was only seen for the first time, open a file key issued by the organization only after the trust was confirmed: by the user's own pin record that opens, names the key of the settings and has the origin confirmed, or by the user's confirmation in a dialog that shows the fingerprint of that key. Without either the file SHALL NOT open. The dialog SHALL be raised by the client only.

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

### Requirement: The editor and the link visitor page take no part in recovery-key trust
The system SHALL NOT, in the editor or on the page of a link visitor, pin the recovery key, request or write its record, show a notice, a dialog or a block about it, write an entry for it, replace or remove an issued entry or run the pass, whether or not the portal has a recovery key. Both SHALL open a file key issued by the organization by reading the device's confirmed pin only. On the page of a link visitor this holds by its address alone.

#### Scenario: Encrypted file opened in the editor
- **WHEN** a user opens an encrypted file in the editor on a portal with a recovery key that changed
- **THEN** the file opens as before, with no notice, dialog or request about the recovery key

#### Scenario: Link visitor
- **WHEN** a visitor opens the external link of a private item
- **THEN** no request names the recovery key or its record, and nothing about it is shown

#### Scenario: Issued file in the editor on a pinned device
- **WHEN** a user opens in the editor a file whose entry was issued with the recovery key the device pinned and confirmed
- **THEN** the file opens, no entry is written and nothing about the recovery key is shown

#### Scenario: Issued file in the editor on a device without a pin
- **WHEN** a user opens such a file in the editor on a device that holds no pin of the recovery key
- **THEN** the file does not open, no dialog about the recovery key is shown, and no record is requested

#### Scenario: Issued file in the editor on a device that only saw the key
- **WHEN** a user opens such a file in the editor on a device that pinned the key at first sight and did not confirm it
- **THEN** the file does not open and no dialog about the recovery key is shown

#### Scenario: Link visitor signed in with an unlocked key
- **WHEN** a signed-in user with an unlocked personal key opens the page of a link visitor on a portal with a recovery key
- **THEN** no notice is shown, no pin record is requested and no pass starts

#### Scenario: Link visitor reads an issued file
- **WHEN** a signed-in user reads on the page of a link visitor a file whose own entry was issued by the organization
- **THEN** no entry is written in its place and no entry is removed

### Requirement: An opened issued entry is replaced by the user's own entry
The system SHALL, in the client, after it opened entries issued by the organization, write the user's own entry in their place, several files in one read and one write, with the personal key taken from its cache. An entry the server does not let the user replace SHALL stay issued and keep opening by the pin, with no error and no new attempt on that page. An issued entry the user did not open SHALL NOT be rewritten, and an entry that is already the user's own SHALL NOT be written or counted.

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

#### Scenario: Same file opened in two tabs
- **WHEN** two tabs of the user open the same issued file and the first has replaced its entry
- **THEN** the second writes nothing for that file and does not count it

### Requirement: The private half of the recovery key is held by one recovery session
The system SHALL derive the private half of the recovery key only from words that derive the published key of the portal, and SHALL keep it inside one session that serves one operation: a recovery of one user, a hand-out to one member of one room, or a check of the stored entries. The session SHALL give its holder no way to read the key or a file key. It SHALL be closed, and the key zeroed, when the operation ends, when it is stopped and when the page is closed or hidden for unloading.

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

### Requirement: Access is returned to a user from the organization's entries
The system SHALL, in a recovery, read room by room the files of the user that need access and have an entry for the recovery key, open each such entry with the session, wrap the file key for the user's active key, chosen as the user's own client chooses it, as a version 2 wrap whose sender is the recovery key, and write one entry per file in batches per room. Its state SHALL live on the server only. A file whose wrap could not be made SHALL be left out of the write and counted as not returned.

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

## ADDED Requirements

### Requirement: The device remembers how its pin of the recovery key came to be trusted
The system SHALL keep next to the device's pin of the recovery key the origin of its trust, seen for the first time or confirmed, and SHALL read a pin that carries none as seen for the first time. A record that names the pinned key with the origin confirmed SHALL raise the device's origin; a record seen for the first time SHALL NOT lower it. A key pinned at first sight SHALL get entries for new files and in the pass as before.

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

### Requirement: The dialog for an issued file accepts no changed recovery key
The system SHALL NOT offer the dialog for an issued file, and SHALL NOT release the file key, while the key of the settings is a changed key for the device or for the user's record, or after the user refused the change on this page: a changed key is accepted by the change dialog only. A key this dialog pins on a device without a pin SHALL be recorded with no decision about existing files.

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

### Requirement: The user's own entry is wrapped for the unlocked personal key
The system SHALL wrap the user's own entry of a file, at an upload and when it replaces an issued entry, for the public half of the personal key the page unlocked, and SHALL take from the server's list of the user's keys only the id of that pair. When the list names no pair with that public key, the own entry SHALL NOT be written.

#### Scenario: List names another pair first
- **WHEN** the server's list of the user's keys holds a pair other than the unlocked one
- **THEN** the own entry is wrapped for the unlocked pair and carries its id

#### Scenario: Unlocked pair not in the list
- **WHEN** the list holds no pair with the public key of the unlocked personal key
- **THEN** no own entry is written, and an upload ends as an upload whose own entry could not be written

### Requirement: An own entry for the current key that does not open is removed
The system SHALL, in the client, ask the server to remove the user's own entry of a file when the entry names the user's unlocked key pair, at least one key of its sender was tried and the wrap opened with none, so that the file counts as missing a key for that user again. It SHALL remove only the caller's own entry, one request per file, and SHALL NOT remove an entry it left unopened for a reason of trust or of an unavailable check.

#### Scenario: Entry that opens with no sender key
- **WHEN** the user's entry for the unlocked pair opens with none of the keys pinned or listed for its sender
- **THEN** the entry is removed, and the file is reported as missing a key for that user

#### Scenario: Sender's key change not accepted
- **WHEN** the entry opens with a key of the sender that the user did not accept
- **THEN** the entry MUST NOT be removed

#### Scenario: Entry for a key the user no longer holds
- **WHEN** the entry names a key pair that is not the unlocked one
- **THEN** it is not removed by the client, and the file is reported as before

#### Scenario: Issued entry and an unconfirmed pin
- **WHEN** an entry issued by the organization does not open because the device holds no confirmed pin
- **THEN** the entry MUST NOT be removed

#### Scenario: Pin store cannot be read
- **WHEN** the pins of the sender cannot be read
- **THEN** nothing is removed

#### Scenario: No key of the sender to try
- **WHEN** the page holds no pinned and no listed key of the sender
- **THEN** nothing is removed

#### Scenario: Keys of the sender not read
- **WHEN** the list of the sender's keys could not be read and the entry does not open with the pinned keys
- **THEN** nothing is removed

#### Scenario: Issued entry and a confirmed pin
- **WHEN** an entry issued by the organization names the unlocked pair, the device's pin is confirmed and the wrap opens with none of the pinned keys
- **THEN** the entry is removed

#### Scenario: Editor, link visitor and SDK
- **WHEN** such an entry is read in the editor, on the page of a link visitor or in the SDK
- **THEN** no request removes it

### Requirement: File keys are handed to a member the organization added
The system SHALL, after a recovery administrator added a member to a private room, hand that member the file keys of that room only, by the run of a recovery: the entries of the recovery key opened with the session, wrapped for the member's active key as version 2 wraps whose sender is the recovery key, one entry per file. A file without an entry for the recovery key SHALL be counted as not handed over.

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

### Requirement: Stored entries of the recovery key are checked against the files
The system SHALL, in a check run by a recovery administrator, read room by room the entries stored for the recovery key with the header bytes of their files, open each entry with the session and decrypt the name in the header with the file key from it. An entry that opens and decrypts the name is good; one that does not open, or whose key fails on the name, is bad. A file whose header holds no name, or cannot be read, SHALL be counted apart as not checked and SHALL NOT be counted as bad.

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

### Requirement: The time of the check is written only after a full pass
The system SHALL ask the server to record the time of a check, with the id of the recovery key it checked, only when the check has read every private room that is not archived to its end without a refused request. It SHALL send no request for a room the list marks archived. A stopped, interrupted or failed check SHALL record no time.

#### Scenario: Full pass
- **WHEN** a check read every room that is not archived to its end
- **THEN** one request records the time

#### Scenario: Stopped check
- **WHEN** the administrator stops a check
- **THEN** no time is recorded

#### Scenario: Archived room
- **WHEN** the list names an archived room
- **THEN** no entries and no header bytes are asked for it, and it does not keep the time from being recorded

#### Scenario: Room refused
- **WHEN** the server refuses the entries or the headers of a room that is not archived
- **THEN** the check goes on with the next room and records no time at its end

#### Scenario: Recovery key replaced during the check
- **WHEN** the server answers that the key the check names is not the current one
- **THEN** no time is recorded or shown, and the files settings are read again

### Requirement: An interrupted check goes on from where it stopped
The system SHALL keep in the browser, per user and recovery key, the position of a running check: the id of the room, the last file id, the counts and the bad entries with their authors. A check started again SHALL ask for the words and go on from the first listed room whose id is not below the saved one; the position SHALL be dropped when the check ends, and one kept for another recovery key SHALL be ignored. It SHALL hold no word, no key and no name of a file.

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
