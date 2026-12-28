## MODIFIED Requirements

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
- **THEN** the third step is not offered, Common:OrganizationKeyConfirmWrong is shown at the fields and announced, and it is gone once a word is changed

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

#### Scenario: Key created before the panel opened
- **WHEN** the panel of the creation is opened on a page that does not know yet of a key another administrator created
- **THEN** the settings are read again before any words are made, Common:OrganizationKeyCreatedByOther is shown, and the panel closes with no words made

#### Scenario: Enter key
- **WHEN** the caller presses Enter in a field of the second or the third step
- **THEN** the step goes on as with its button, and nothing happens while that button is disabled

### Requirement: The tab of the organization key stays open while the key changes elsewhere
The system SHALL keep an open tab of the organization key, with its open panel, while another administrator creates, changes, disables or deletes the key, also until the fingerprint of the new key is ready. The panel then closes with its own message, once, and the tab shows the key of the settings. Until that fingerprint is ready the tab SHALL offer no action to create a key. An administrator the list does not name keeps the tab while the portal has an active key.

#### Scenario: Panel of the creation open
- **WHEN** another administrator creates a key while the words are shown in the panel
- **THEN** Common:OrganizationKeyCreatedByOther is shown once, the panel closes, and the tab shows the fingerprint of that key

#### Scenario: Panel of the change open
- **WHEN** another administrator changes the key while the panel of the change is open
- **THEN** Common:OrganizationKeyStateChanged is shown once, the panel closes, and the tab shows the fingerprint of the new key

#### Scenario: Administrator outside the list with the tab open
- **WHEN** the key is changed while a DocSpace administrator the list does not name has the tab open
- **THEN** the tab stays open and shows the new fingerprint

#### Scenario: Administrator outside the list, no active key left
- **WHEN** the key is disabled or deleted while a DocSpace administrator the list does not name has the tab open
- **THEN** the first tab of the category is shown

#### Scenario: Key disabled or deleted, panel of the change open
- **WHEN** another administrator disables or deletes the key while the panel of the change is open
- **THEN** Common:OrganizationKeyStateChanged is shown once and the panel closes

#### Scenario: Changed key whose fingerprint is not ready
- **WHEN** another administrator changes the key while the panel of the change is open, and the fingerprint of the new key is not ready yet
- **THEN** the panel closes at once with Common:OrganizationKeyStateChanged

#### Scenario: Dialog open while the key is disabled
- **WHEN** another administrator disables, changes or deletes the key while a dialog of the tab runs an operation
- **THEN** the operation stops before its next write, the dialog stays open with its result, and the tab shows the key of the settings once the dialog is closed

### Requirement: Bad entries are deleted from the tab only after a separate confirmation
The system SHALL offer Common:OrganizationKeyCheckWrapsDelete only on a result that holds bad entries, and SHALL ask in a dialog of its own (Common:OrganizationKeyCheckWrapsDeleteText) that names their number and takes the password of the caller's own account (Common:OrganizationKeyCheckWrapsDeletePassword), sent hashed as the sign-in form sends it. A refused password SHALL be answered with Common:OrganizationKeyPasswordRefused and SHALL delete nothing.

#### Scenario: Deletion confirmed
- **WHEN** the administrator types the password of the own account and confirms the dialog
- **THEN** the bad entries are deleted and Common:OrganizationKeyCheckWrapsDeleted names their number

#### Scenario: No password typed
- **WHEN** the field of the password is empty
- **THEN** the action that deletes is disabled and no request is sent

#### Scenario: Password refused
- **WHEN** the server refuses the password
- **THEN** Common:OrganizationKeyPasswordRefused is shown at the field, the whole deletion stops, and the dialog stays open

#### Scenario: Attempts blocked
- **WHEN** the server answers that further attempts are blocked
- **THEN** Common:OrganizationKeyPasswordBlocked is shown, the whole deletion stops, and the answer is told by the type of the error, not by its text

#### Scenario: Password not kept
- **WHEN** the deletion has ended or the dialog is closed
- **THEN** the page holds neither the password nor its hash

#### Scenario: What the dialog says
- **WHEN** the dialog is shown
- **THEN** it says that the files stop being prepared for recovery until a member's client prepares them again

#### Scenario: Dialog closed
- **WHEN** the administrator closes the dialog
- **THEN** nothing is deleted and the result stays shown

#### Scenario: Deletion refused for a room
- **WHEN** the server refuses the deletion for one room for another reason than the password
- **THEN** the entries of the other rooms are deleted, the number shown is the number deleted, and the entries of the refused room stay shown and offered for deletion

#### Scenario: Password refused after a part was deleted
- **WHEN** the server refuses the password after the entries of some rooms were deleted
- **THEN** the dialog of the password closes, the number shown is the number deleted, and the entries left stay shown and offered for deletion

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

#### Scenario: Profile that could not be read
- **WHEN** the profile of a listed user was not read and Common:RestoreAccess is pressed
- **THEN** the profile is read again; the recovery opens with it, or the error is shown and the action stays available

#### Scenario: Another person chosen before the profile was read
- **WHEN** Common:RestoreAccess is pressed for one user, whose profile is still being read, and then for another
- **THEN** the recovery opens for the user pressed last; the late answer for the first one, a profile or an error, changes nothing, whether that recovery is open or closed by then

#### Scenario: Name that could not be read
- **WHEN** the profile of a listed user could not be read
- **THEN** Common:Unknown stands for the name, and Common:RestoreAccess stays available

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
- **THEN** the confirmation says that the present owner stays in the room and gets an email, without naming a role (Common:OrganizationKeyRoomAssignOwnerActingText), and the row shows the new owner afterwards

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
- **THEN** Common:OrganizationKeyRoomAssignOwnerNeedsKeys is shown with the action Common:RestoreAccess, which opens the hand-out of the keys to that member at once, and the owner is unchanged

#### Scenario: Files that rest on the former key
- **WHEN** the server refuses the person for the keys of the files, and the row of the room counts files prepared with the former key only
- **THEN** Common:OrganizationKeyRoomAssignOwnerFormerKey says to carry the files over first and then hand over the keys, the action that hands them over is offered, and the owner is unchanged

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

#### Scenario: The present owner is not offered
- **WHEN** the administrator chooses the new owner
- **THEN** the present owner is not among the people offered

### Requirement: An issued file on a device without a confirmed pin is settled in one dialog
The system SHALL raise the dialog Common:RecoveryKeyIssuedFileTitle in the client when a file key issued by the organization is read on a device whose pin of the recovery key is missing or not confirmed and no record of the user settles it, with the fingerprint of the key of the settings, Common:RecoveryKeyIssuedFileConfirmText and the actions to trust or not. It SHALL NOT answer on the user's behalf, and SHALL NOT be raised for a changed key.

#### Scenario: Shown once
- **WHEN** a list with several issued files is opened on such a device
- **THEN** one dialog is shown

#### Scenario: Trusted
- **WHEN** the user presses Common:RecoveryKeyIssuedFileAccept
- **THEN** the dialog closes and the files open

#### Scenario: Not trusted
- **WHEN** the user presses Common:KeyChangedRefuse or closes the dialog
- **THEN** the files stay closed and the dialog is not raised again on this page on its own

#### Scenario: Over another dialog
- **WHEN** an unlock dialog or a key-change dialog is open
- **THEN** this dialog waits for it

#### Scenario: Device that saw the key before
- **WHEN** an issued file is read on a device that pinned the key at first sight and showed its notice
- **THEN** the dialog is shown all the same

#### Scenario: Changed key
- **WHEN** an issued file is read while a change of the recovery key waits for the user or was refused on this page
- **THEN** this dialog is not shown, and the change is offered by the change dialog only

#### Scenario: Answered in another tab
- **WHEN** the user trusts the key in another tab while the dialog is open
- **THEN** the dialog closes and the files open

### Requirement: A user asks for access to a file again

The system SHALL offer, for a file whose own entry does not open with the user's unlocked key, the action Common:RequestAccessAgain. Its dialog SHALL ask the user to check the other devices first and say that after the removal the file opens on none of them until access is given again. Only after the confirmation SHALL one request per file remove the user's own entry. It SHALL NOT be offered in an archived room or without an active recovery key.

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

#### Scenario: Another file after a refusal
- **WHEN** the user asks for access to another file after the portal refused one
- **THEN** the dialog explains the request and offers it, and says nothing of the refusal

#### Scenario: Nobody could give the key again
- **WHEN** the server refuses the removal with 409, because no other user and no recovery key holds the key of the file
- **THEN** the dialog says so with Common:RequestAccessAgainRefused and offers only to close it, and the file stays as it was

#### Scenario: Many such files
- **WHEN** more than five files of the open folder can be asked for
- **THEN** five are shown under Common:PrivateRoomReplacedKeyBarTitle, and Common:ShowMore shows the others

## ADDED Requirements

### Requirement: The recovery key is not mentioned where private rooms are not offered
The system SHALL, on a page where the Private section is not available, show no notice about the recovery key and start no pass over existing files. Both SHALL come with the next page on which the section is available.

#### Scenario: Frame whose host did not opt in
- **WHEN** a user with an unlocked personal key opens the client in a frame without the `privateRooms` property
- **THEN** no notice about the recovery key is shown and no pass starts

#### Scenario: App switched off
- **WHEN** the E2E rooms app is off on a standalone portal
- **THEN** no notice about the recovery key is shown and no pass starts
