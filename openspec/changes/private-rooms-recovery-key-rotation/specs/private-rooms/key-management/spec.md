# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: A key without wraps is replaced from the tab`
- TO: `### Requirement: The organization key is changed from the tab`

## MODIFIED Requirements

### Requirement: The organization key is changed from the tab
The system SHALL offer the action Common:OrganizationKeyReplace to the portal owner and to recovery administrators while the key is active and no change is unfinished, with the three steps of the creation after a first step that says what a change does (Common:OrganizationKeyReplaceText) and asks for its reason. A refusal because an earlier change has not ended SHALL be shown as Common:OrganizationKeyStateChanged, and the settings SHALL be read again.

#### Scenario: Replaced
- **WHEN** the owner or a recovery administrator passes the steps
- **THEN** the tab shows the fingerprint of the new key

#### Scenario: Key with wraps
- **WHEN** files are prepared with the key when it is changed
- **THEN** the tab shows the new fingerprint and the block of the unfinished change with the number of those files

#### Scenario: Key without wraps
- **WHEN** no file is prepared with the key when it is changed
- **THEN** the tab shows the new fingerprint and no block of an unfinished change

#### Scenario: Changed by somebody else meanwhile
- **WHEN** the server answers that an earlier change has not ended
- **THEN** Common:OrganizationKeyStateChanged is shown, the panel closes, and the tab shows the key of the settings

#### Scenario: Wrong password at the replacement
- **WHEN** the server refuses the password as wrong
- **THEN** the key is unchanged, Common:OrganizationKeyPasswordWrong is shown, and the same words can be sent with another password

### Requirement: The organization key is created in three steps with the caller's password

The system SHALL let the portal owner and every recovery administrator create the recovery key, in three steps: the 24 words with the fingerprint (Common:OrganizationKeyWordsTitle), some of the words typed back (Common:OrganizationKeyConfirmTitle), and the password of the caller's account (Common:OrganizationKeyPasswordTitle), sent hashed as the sign-in form sends it. The panel SHALL keep the words through a refused password and drop them and the password after the registration.

#### Scenario: Key created
- **WHEN** the owner passes the three steps
- **THEN** Common:OrganizationKeyCreated is shown, and the tab shows the fingerprint of the new key

#### Scenario: Key created by a recovery administrator
- **WHEN** a recovery administrator who is not the owner passes the three steps with the password of the own account
- **THEN** Common:OrganizationKeyCreated is shown, and the tab shows the fingerprint of the new key

#### Scenario: Wrong word typed back
- **WHEN** a word typed back differs from the word shown
- **THEN** the third step is not offered

#### Scenario: Wrong password
- **WHEN** the server refuses the password as wrong
- **THEN** no key is registered, Common:OrganizationKeyPasswordWrong is shown at the field, and the same words can be registered with another password

#### Scenario: Attempts blocked at the creation or the replacement
- **WHEN** the server answers that further attempts are blocked
- **THEN** no key is registered or replaced, Common:OrganizationKeyPasswordBlocked is shown, and the answer is told by the type of the error, not by its text

#### Scenario: Page reloaded before the last step
- **WHEN** the page is reloaded before the registration
- **THEN** no key is registered and the creation starts with new words

#### Scenario: Step back
- **WHEN** the caller goes back from the second step
- **THEN** the same words are shown again

#### Scenario: Password not kept
- **WHEN** the registration has ended, or the panel is closed
- **THEN** the page holds neither the password nor its hash, and no storage of the browser ever held them

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** no action that creates a key is shown

#### Scenario: Replacement impossible
- **WHEN** the panel of the change is opened while an earlier change has not ended
- **THEN** Common:OrganizationKeyStateChanged is shown, the settings are read again, and no words are made or shown

#### Scenario: Files prepared after the panel opened
- **WHEN** a file is prepared with the current key while the panel of the change is open
- **THEN** the change is accepted, and that file is counted among those that rest on the former key

#### Scenario: Key created by somebody else
- **WHEN** another administrator creates a key while the panel is open, or the server answers that one exists
- **THEN** Common:OrganizationKeyCreatedByOther is shown, the panel closes, and the tab shows that key

### Requirement: A recovery administrator disables the organization key

The system SHALL offer the action Common:OrganizationKeyDisable to the portal owner and to recovery administrators while the key is active and no change of it is unfinished. Its dialog SHALL say that new files stop being prepared, that nobody's access can be returned meanwhile, on which date the stored entries are deleted and that only the owner can take it back, and SHALL ask for the password of the caller's account.

#### Scenario: Disabled
- **WHEN** the caller confirms with the right password
- **THEN** one request is sent, and the tab shows the disabled key

#### Scenario: Wrong password, and blocked attempts
- **WHEN** the server refuses the password, or says that attempts are blocked
- **THEN** Common:OrganizationKeyPasswordRefused or Common:OrganizationKeyPasswordBlocked is shown and the key stays active

#### Scenario: Key changed meanwhile
- **WHEN** the server answers that the key is another one or disabled already
- **THEN** the settings are read again and the dialog closes with Common:OrganizationKeyStateChanged

#### Scenario: Not confirmed
- **WHEN** the caller closes the dialog
- **THEN** no request is sent

#### Scenario: Unfinished change
- **WHEN** entries of a former key are stored
- **THEN** the action is not offered, and the block of the unfinished change says that it has to end first

#### Scenario: Delay of the server
- **WHEN** the server keeps the entries of a disabled key for another time than 7 days
- **THEN** the date in the dialog follows the delay the files settings name

### Requirement: A user asks for access to a file again

The system SHALL offer, for a file whose own entry does not open with the user's unlocked key, the action Common:RequestAccessAgain. Its dialog SHALL say that the entry is removed so that an administrator or a member can give the key again, and that another device of the user may still open the file. Only after the confirmation SHALL one request per file remove the user's own entry. It SHALL NOT be offered in an archived room or without an active recovery key.

#### Scenario: Confirmed
- **WHEN** the user confirms the dialog
- **THEN** the entry is removed, and the file is among those a recovery administrator can return to the user

#### Scenario: Not confirmed
- **WHEN** the user closes the dialog
- **THEN** no request is sent and the entry stays

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** the action is not offered

#### Scenario: Archived room
- **WHEN** the file is in an archived room
- **THEN** the action is not offered

#### Scenario: Refused
- **WHEN** the server refuses the removal
- **THEN** the file stays as it was and the refusal is shown

#### Scenario: Entry issued with a former key
- **WHEN** the own entry was issued with a former key, and the device holds no confirmed pin of that key or the words of that key may be known to others
- **THEN** the action is offered as for any own entry that does not open

### Requirement: A recovery administrator assigns an owner to a private room from the tab

The system SHALL offer the action Common:OrganizationKeyRoomAssignOwner on every private room, archived or not, for a person chosen among the active DocSpace admins and room admins, with a confirmation (Common:OrganizationKeyRoomAssignOwnerText). When the server refuses a person who is no member or lacks file keys, it SHALL say so and offer the action that adds the person as a member and hands over the keys.

#### Scenario: Owner assigned
- **WHEN** the administrator assigns a member who holds the keys of the files of the room
- **THEN** the row shows the new owner and loses the mark Common:OrganizationKeyRoomOwnerGone

#### Scenario: Person who is no member
- **WHEN** the server refuses the person because they are no member of the room
- **THEN** Common:OrganizationKeyRoomAssignOwnerNotMember is shown with the action Common:OrganizationKeyRoomAddMember for that person, and the owner is unchanged

#### Scenario: What the confirmation says
- **WHEN** the confirmation is shown
- **THEN** it names the person and the room and says that the history of the room gets an entry

#### Scenario: Member without a personal key
- **WHEN** the server refuses a member who holds no personal key
- **THEN** Common:OrganizationKeyRoomAssignOwnerNoKey is shown and the owner is unchanged

#### Scenario: Room with an acting owner
- **WHEN** the owner of the room is an active user and the administrator chooses another person
- **THEN** the confirmation says that the present owner becomes a room manager and gets an email (Common:OrganizationKeyRoomAssignOwnerActingText), and the row shows the new owner afterwards

#### Scenario: Archived room whose owner is gone
- **WHEN** an archived room has an owner who is disabled or removed
- **THEN** the action is offered on it, and Common:OrganizationKeyRoomAddMember is not

#### Scenario: Caller who is the acting owner
- **WHEN** the caller owns the room and chooses another person
- **THEN** the confirmation says that the caller becomes a room manager (Common:OrganizationKeyRoomAssignOwnerActingSelfText) and promises no email

#### Scenario: Archived room, person who is no member
- **WHEN** the server refuses the person for an archived room because they are no member
- **THEN** Common:OrganizationKeyRoomArchivedRefused is shown, and no addition is offered

#### Scenario: Users and guests are not offered as owners
- **WHEN** the administrator chooses the new owner
- **THEN** users of the user type and guests are not among the people offered

#### Scenario: Person without the keys
- **WHEN** the server refuses the person because they do not hold the keys of the files
- **THEN** Common:OrganizationKeyRoomAssignOwnerNeedsKeys is shown with the action that hands the keys to that member, and the owner is unchanged

#### Scenario: Files that rest on the former key
- **WHEN** the server refuses the person for the keys of the files, and the row of the room counts files prepared with the former key only
- **THEN** Common:OrganizationKeyRoomAssignOwnerFormerKey says to carry the files over first and then hand over the keys, the action that hands them over is offered, and the owner is unchanged

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

#### Scenario: The present owner is not offered
- **WHEN** the administrator chooses the new owner
- **THEN** the present owner is not among the people offered

## ADDED Requirements

### Requirement: The change asks whether the words may be known to others
The system SHALL ask in the first step of the change for the reason: an ordinary change (Common:OrganizationKeyReplaceOrdinary) or words that may be known to others (Common:OrganizationKeyReplaceExposed), with neither chosen beforehand. The second SHALL say (Common:OrganizationKeyReplaceExposedText) that returned files stay closed until they are returned again, that the files keep their keys and that the choice cannot be taken back.

#### Scenario: Nothing chosen
- **WHEN** the step is opened
- **THEN** neither answer is chosen, and the step of the words is unavailable

#### Scenario: Ordinary change
- **WHEN** the caller chooses the ordinary change
- **THEN** the request carries no mark

#### Scenario: Words may be known
- **WHEN** the caller chooses the second answer and passes the steps
- **THEN** the request carries the mark, and the tab shows the people whose returned files are closed

#### Scenario: Panel closed
- **WHEN** the caller closes the panel at this step
- **THEN** no request is sent and no words are made

### Requirement: The tab shows an unfinished change and what is left
The system SHALL show to the portal owner and to recovery administrators, while entries of the former key are stored, a block (Common:OrganizationKeyChangeTitle) with the date of the change, the fingerprint of the former key, the number of files that rest on it only (Common:OrganizationKeyChangeLeft) and the action to carry them over. It SHALL offer neither to disable nor to change the key meanwhile and SHALL say why (Common:OrganizationKeyChangeBlocks).

#### Scenario: Files left
- **WHEN** files rest on the former key only
- **THEN** their number is shown for the portal and in the rows of the rooms that have such files

#### Scenario: No file left
- **WHEN** every file has an entry for the current key
- **THEN** the number is 0, the action to carry over is absent, and Common:OrganizationKeyChangeDeleteAdvice advises a check of the prepared files and then the deletion

#### Scenario: Recovery administrator
- **WHEN** a listed administrator who is not the owner opens the tab
- **THEN** the block says that the owner deletes the entries of the former key (Common:OrganizationKeyChangeOwnerDeletes)

#### Scenario: Number changes
- **WHEN** entries are written while the tab is open
- **THEN** the number is read again with the other numbers of the coverage

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** the block is not shown and nothing about the former key is requested

#### Scenario: No unfinished change
- **WHEN** no entry of a former key is stored
- **THEN** the block is absent

### Requirement: Files are carried over from the tab
The system SHALL open with the action Common:OrganizationKeyCarryOver a dialog that asks for the 24 words of the former key and then for those of the current key, each with the fingerprint of its key, and runs with the progress Common:OrganizationKeyCarryOverProgress, the block Common:RestoreAccessKeyInMemory and the action to stop. The first step SHALL say what to do when the former words are lost (Common:OrganizationKeyCarryOverLost).

#### Scenario: Both phrases entered
- **WHEN** the words of both keys are entered
- **THEN** the run starts and the words are not asked for again until it ends

#### Scenario: Words of another key
- **WHEN** a phrase belongs to another key than the one it is asked for
- **THEN** Common:OrganizationKeyCarryOverWrongFormerWords is shown at the step of the former words, Common:RestoreAccessWrongWords at that of the current ones, and no entry is requested

#### Scenario: Stopped
- **WHEN** the administrator stops the run or closes the dialog
- **THEN** no further request is sent, the block is gone, and the tab shows the number of files left

#### Scenario: Result
- **WHEN** a run ends
- **THEN** the numbers of files carried over, bad and not checked are shown, bad ones by their author, and the rooms not finished by their names

#### Scenario: Former words lost
- **WHEN** the administrator reads the first step
- **THEN** it says that members have to open the portal and trust the new key, and that archived rooms have to be restored first

### Requirement: The portal owner deletes the entries of the former key
The system SHALL offer the action Common:OrganizationKeyFormerDelete to the portal owner alone while entries of the former key are stored. Its dialog SHALL name the number of files that rest on the former key only and lose their preparation, SHALL say when no full check of the current key was recorded since the change, and SHALL ask for the password of the owner's account.

#### Scenario: Deleted
- **WHEN** the owner confirms with the right password
- **THEN** one request is sent, the block of the unfinished change is gone, and the actions to disable and to change the key are offered again

#### Scenario: Files left
- **WHEN** files rest on the former key only
- **THEN** Common:OrganizationKeyFormerDeleteLeft names their number before the password can be sent

#### Scenario: No check since the change
- **WHEN** no full check of the current key was recorded
- **THEN** Common:OrganizationKeyFormerDeleteUnchecked is shown, and the deletion is still possible

#### Scenario: Password refused or blocked
- **WHEN** the server refuses the password or says that attempts are blocked
- **THEN** Common:OrganizationKeyPasswordRefused or Common:OrganizationKeyPasswordBlocked is shown and nothing is deleted

#### Scenario: Not confirmed
- **WHEN** the owner closes the dialog
- **THEN** no request is sent

### Requirement: The tab names the people whose returned files rest on a former key
The system SHALL show to the portal owner and to recovery administrators of a portal with an active key the active users who hold entries issued with a former key (Common:OrganizationKeyIssuedTitle), each with the number of files and the action Common:RestoreAccess, which opens the recovery of that user as the accounts list does. The section SHALL be absent when there is none, and nothing SHALL be requested on a portal whose settings name no former key.

#### Scenario: After an ordinary change
- **WHEN** users hold entries issued with the former key
- **THEN** they are listed with Common:OrganizationKeyIssuedText, which says that these files open on the devices that trusted the former key

#### Scenario: After a change with known words
- **WHEN** the words of the former key may be known to others
- **THEN** Common:OrganizationKeyIssuedClosedText says for the whole list that some of these files may be closed and that returned access opens them, since the list names no key for a file

#### Scenario: Recovery of one of them
- **WHEN** a recovery of a listed user ended
- **THEN** the list is read again

#### Scenario: Former key never issued anything
- **WHEN** no active user holds such an entry
- **THEN** the section is not shown

### Requirement: The recovery of a user says when files may rest on the former key
The system SHALL show in the recovery of a user, next to the number of files that cannot be returned, Common:RestoreAccessFormerKey while a change of the key is unfinished: some of them may be prepared with the former key only and can be returned after they were carried over.

#### Scenario: Unfinished change
- **WHEN** the dialog names files that are not prepared while entries of the former key are stored
- **THEN** the text is shown

#### Scenario: No unfinished change
- **WHEN** no entry of a former key is stored
- **THEN** the text is not shown

### Requirement: The date of the recovery key is shown with its fingerprint
The system SHALL show the date the recovery key was created (Common:RecoveryKeyCreatedOn) next to its fingerprint in the tab of the organization key, in Keys management, in the change dialog and in the dialog about an issued file. In Keys management it SHALL say that both are to be compared with the administrator on a new device (Common:RecoveryKeyCompareOnNewDevice). It SHALL NOT present the date as a proof.

#### Scenario: User on a new device
- **WHEN** a user opens Keys management on a new device after a change of the key
- **THEN** the fingerprint and the date of the current key are shown with Common:RecoveryKeyCompareOnNewDevice

#### Scenario: Changed key
- **WHEN** the change dialog is shown
- **THEN** it names the date of the new key next to its fingerprint

#### Scenario: Server that names no date
- **WHEN** the files settings carry no date of the key
- **THEN** the fingerprint is shown without one

### Requirement: A dialog of the organization key with something to lose asks before it closes
The system SHALL ask for a confirmation, as the other key dialogs do, before Escape, the cross or a swipe closes a dialog of the organization key that shows words not registered yet, holds words typed, runs with a key in memory or shows bad entries that were not deleted. Without any of these it SHALL close at once.

#### Scenario: Words shown
- **WHEN** the caller presses Escape while the words of a new key are shown
- **THEN** the confirmation is shown, and the words stay when it is declined

#### Scenario: Run in progress
- **WHEN** the caller presses Escape during a check or while files are carried over
- **THEN** the run goes on until the confirmation is given

#### Scenario: Bad entries shown
- **WHEN** the caller closes a result that holds bad entries
- **THEN** the confirmation is shown

#### Scenario: Nothing to lose
- **WHEN** the caller closes the dialog before anything was typed or shown
- **THEN** it closes without a question
