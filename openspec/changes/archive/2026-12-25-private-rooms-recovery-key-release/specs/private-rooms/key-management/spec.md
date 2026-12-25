# Spec Delta

## ADDED Requirements

### Requirement: Keys management says what the recovery key means for the user
The system SHALL show in the block of the recovery key in Keys management (Common:RecoveryKeyBlockLimits) that whoever holds the words of the key can open every file prepared for recovery, earlier files included where the user or another member allowed it, that access returned through the portal is recorded in the audit trail and the record does not prevent it, and that disabling the key takes nothing back from those who opened a file with it.

#### Scenario: Portal with a recovery key
- **WHEN** a user opens Keys management on a portal with an active recovery key
- **THEN** Common:RecoveryKeyBlockLimits is shown in the block, whether or not the personal key is locked

#### Scenario: What the audit trail does not record
- **WHEN** Common:RecoveryKeyBlockLimits is shown
- **THEN** it says that the audit trail records while it is on, and that use of the words outside the portal is not recorded

#### Scenario: Portal without a recovery key
- **WHEN** a user opens Keys management on a portal without an active recovery key
- **THEN** the text MUST NOT be shown, and no request is sent to learn of the key

### Requirement: The dialog of disabling says what it does not take back
The system SHALL say in the dialog that disables the organization key (Common:OrganizationKeyDisableLimits) that files somebody has already opened with the key stay readable to them, because disabling does not change the keys of the files. The text about the deletion (Common:OrganizationKeyDisableText) SHALL say that copies of the database made before it still contain the stored keys.

#### Scenario: Dialog opened
- **WHEN** the portal owner or a recovery administrator opens the dialog of Common:OrganizationKeyDisable
- **THEN** Common:OrganizationKeyDisableLimits is shown before the field of the password

#### Scenario: Other dialogs of the key
- **WHEN** the dialog that enables the key again is opened
- **THEN** Common:OrganizationKeyDisableLimits is not shown

### Requirement: The tab of the organization key leads to the administrator guide
The system SHALL show in the tab of the organization key a link (Common:LearnMore) that opens the administrator guide in a new browser tab, to everybody the tab is shown to and in every state of the key, while the external resources of the portal name an address for it. Without that address it SHALL show no link, and SHALL NOT lead to another page in its place.

#### Scenario: Address configured
- **WHEN** the tab is opened on a portal whose external resources name the address of the guide
- **THEN** Common:LearnMore is shown and opens that address in a new browser tab

#### Scenario: Before the key is created
- **WHEN** the portal owner opens the tab of a portal without a recovery key
- **THEN** the link is shown, so that the guide can be read before the 24 words are

#### Scenario: Address not configured
- **WHEN** the external resources name no address of the guide
- **THEN** no link is shown

### Requirement: The tab says whose password confirms a change of the key
The system SHALL show to a portal owner or a recovery administrator whose account comes from SSO or LDAP, in the tab of the organization key, that changes of the key and of the list need the password of a workspace account, and who can make them when the user has none (Common:OrganizationKeyNoPassword). The answer to a refused password (Common:OrganizationKeyPasswordRefused, Common:OrganizationKeyPasswordWrong) SHALL say which password is meant, and SHALL NOT advise to set one in the profile.

#### Scenario: Owner who signs in through SSO
- **WHEN** the portal owner whose account comes from SSO opens the tab, with a key or without one
- **THEN** Common:OrganizationKeyNoPassword is shown

#### Scenario: Recovery administrator from LDAP
- **WHEN** a recovery administrator whose account comes from LDAP opens the tab
- **THEN** Common:OrganizationKeyNoPassword is shown, and the actions of the tab stay available

#### Scenario: Account with a password
- **WHEN** the account of the owner or of the recovery administrator comes from neither
- **THEN** the text is not shown

#### Scenario: Administrator who changes nothing
- **WHEN** another administrator, who only sees the tab, opens it
- **THEN** the text is not shown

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

### Requirement: The list of recovery administrators is changed as it is when it is saved
The system SHALL apply the one addition or removal the caller asked for to the list the tab holds at the moment the password is sent, not to the list at the moment of the choice, so that a change somebody else saved meanwhile stays. An addition the list has no room for any more SHALL NOT be sent, and Common:OrganizationKeyAdminsLimitReached SHALL say so.

#### Scenario: Colleague added while somebody else changes the list
- **WHEN** another administrator saves the list while the caller types the password for an addition
- **THEN** the request names the people of the saved list and the added colleague

#### Scenario: Colleague removed while somebody else changes the list
- **WHEN** another administrator adds a person while the caller types the password for a removal
- **THEN** the request names the added person and does not name the removed one

#### Scenario: No room left meanwhile
- **WHEN** the list has been filled while the caller types the password for an addition
- **THEN** no request is sent, the dialog closes, and Common:OrganizationKeyAdminsLimitReached is shown

### Requirement: A recovery key that is not accepted is reported with what to do
While the active recovery key is one the browser does not accept again (encryption-core, "A former key whose words may be known is not accepted again"), the system SHALL show Common:RecoveryKeyWithdrawnTitle and Common:RecoveryKeyWithdrawnText in the block above the file list of a private room and that text in Keys management, with no action to accept or review the key. The block SHALL NOT be shown while the personal key is locked. The SDK SHALL show nothing.

#### Scenario: Private room opened
- **WHEN** a user whose browser does not accept the recovery key opens a private room
- **THEN** the block says why and that the administrator has to replace the key, and it has no button

#### Scenario: Keys management
- **WHEN** the same user opens Keys management with the personal key unlocked
- **THEN** the text is shown with the recovery key, and Common:RecoveryKeyReview is not offered

#### Scenario: Coverage asked from the tab
- **WHEN** an administrator whose browser does not accept the key asks to cover all files of their rooms
- **THEN** the text is shown and no file is prepared

#### Scenario: Disabled key
- **WHEN** the key is disabled
- **THEN** the block is not shown

### Requirement: A dialog that sends the password stays until the answer
The system SHALL keep a dialog of the organization key that sent the password of the caller's account, or added a member or an owner to a room, open until the server has answered: the cross, Escape and the cancel action do nothing meanwhile. A refused password SHALL be announced, SHALL return the focus to its field, and SHALL be cleared once the user types again.

#### Scenario: Password dialog while the answer is awaited
- **WHEN** the administrator presses Escape, the cross or the cancel action before the server has answered
- **THEN** the dialog stays, and the answer is shown in it or closes it

#### Scenario: Refusal cleared
- **WHEN** the password was refused and the administrator types again
- **THEN** the text of the refusal and the mark of the field are gone

### Requirement: The dialogs of the organization key are named for a screen reader
Every dialog of the organization key SHALL be named by its title, the choice of a role by its label, and the menu of a row by the room or the person of that row. The progress of a check, of a carrying over and of a recovery SHALL be announced as it changes.

#### Scenario: Dialog opened
- **WHEN** a dialog of the organization key is opened
- **THEN** its accessible name is the title it shows

#### Scenario: Menus of two rows
- **WHEN** the tab lists two rooms or two recovery administrators
- **THEN** the buttons of their menus have different accessible names

#### Scenario: Room done
- **WHEN** a check, a carrying over or a recovery moves on
- **THEN** the changed progress is in a status region

### Requirement: The tab of the organization key says what failed
When the words of a new key cannot be made or typed words cannot be checked, the system SHALL show the error and SHALL NOT leave a dialog that cannot go on. A recovery administrator whose profile cannot be read SHALL be listed as Common:Unknown.

#### Scenario: Words not made
- **WHEN** the browser fails to make the words of a new key
- **THEN** an error is shown and the dialog closes

#### Scenario: Words not checked
- **WHEN** the check of typed words fails for another reason than the words
- **THEN** an error is shown, and the words are not called wrong

#### Scenario: Profile not read
- **WHEN** the profile of a listed administrator cannot be read
- **THEN** the row shows Common:Unknown and keeps its menu

### Requirement: The tab says why the preparation of files ended
When a run started with Common:OrganizationKeyCoverAll ends before every file it could prepare is prepared, the system SHALL say next to the action why, in a status region, and what the caller can do. The line SHALL be gone when the action is pressed again. A run stopped by a lock of the personal key SHALL NOT be told as a change of the organization key.

#### Scenario: File left
- **WHEN** the run reached the end, but a room could not be read or the server refused or did not store a file
- **THEN** Common:OrganizationKeyCoverPartly is shown

#### Scenario: Key of the organization changed
- **WHEN** the organization key changes during the run
- **THEN** Common:OrganizationKeyCoverKeyChanged is shown

#### Scenario: Permission withdrawn
- **WHEN** existing files are not allowed, or the record of the decision is not read, at the start of the run or since
- **THEN** Common:OrganizationKeyCoverNotAllowed is shown

#### Scenario: Write refused
- **WHEN** a batch write fails as a whole
- **THEN** Common:OrganizationKeyCoverNotStored is shown

#### Scenario: Browser without a lock shared by tabs
- **WHEN** the browser offers no such lock
- **THEN** Common:OrganizationKeyCoverNoBrowser is shown

#### Scenario: Personal key locked during the run
- **WHEN** the personal key is locked while the run goes on
- **THEN** Common:OrganizationKeyCoverLocked is shown until the key is unlocked, when the pass starts again by itself

### Requirement: Texts of the recovery key name what it does not reach
The system SHALL say in the texts about the recovery key what an action on the portal does not reach: copies of the database made earlier, use of the words outside the portal, the content of files that a check did not read, and files that existed before a restore from a backup. It SHALL name the audit trail as a record only while it is on. A text that lists who can read files SHALL name the people who have a link to them, on a portal with a recovery key and without one.

#### Scenario: Stored keys deleted
- **WHEN** the dialog that disables the key, or one that deletes the stored keys of a former or a disabled key, is opened
- **THEN** it says that copies of the database made before the deletion still contain them

#### Scenario: Readers listed
- **WHEN** a text that lists who can read the files is shown on a portal with a recovery key
- **THEN** it names the members, the people who have a link and the holder of the recovery key

#### Scenario: Readers listed without a recovery key
- **WHEN** a text that lists who can read the files is shown on a portal without a recovery key
- **THEN** it names the members, or the people the user invites, and the people who have a link

#### Scenario: Existing files declined
- **WHEN** the dialog about existing files is shown
- **THEN** it says before the answer that files of other members are included, that other members may prepare shared files, and that prepared files stay prepared

#### Scenario: Trust in a returned file asked
- **WHEN** the dialog that asks to trust the key of a returned file is shown
- **THEN** it says that files the user adds while the key is in use can be opened by its holder, whatever the answer is

#### Scenario: Prepared files checked
- **WHEN** the check of the prepared files ends
- **THEN** the number of good files is named as files whose stored key passed the check, not as files that can be recovered

## MODIFIED Requirements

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

### Requirement: The recovery dialog shows the fingerprint of the user's active key before the words

The system SHALL open a recovery with a step that shows the fingerprint of the user's active key only, the text Common:RestoreAccessKeyText and the box Common:RestoreAccessFingerprintCompared, not ticked. The step of the words SHALL be unavailable until the administrator ticked the box. The step SHALL also name the files that can be returned and those that cannot. A user who has no key, and one with no file to return, SHALL end the dialog there, each with a text of its own.

#### Scenario: User with a new key
- **WHEN** the dialog opens for a user who has set up a new key
- **THEN** the fingerprint of that key is shown in the groups Keys management uses

#### Scenario: User with several keys
- **WHEN** the user holds more than one key pair
- **THEN** one fingerprint is shown, of the pair the files will be wrapped for

#### Scenario: Box not ticked
- **WHEN** the administrator has not ticked Common:RestoreAccessFingerprintCompared
- **THEN** the action that leads to the words is disabled, and no words can be entered

#### Scenario: Box ticked
- **WHEN** the administrator ticks the box
- **THEN** the step of the words can be opened

#### Scenario: Nothing to return
- **WHEN** the user has no file that needs access and has an entry for the recovery key
- **THEN** Common:RestoreAccessNothing is shown and the words are not asked for

#### Scenario: User without a key
- **WHEN** the user holds no personal key
- **THEN** Common:RestoreAccessNoUserKey is shown and the words are not asked for

#### Scenario: Files that cannot be returned
- **WHEN** some files of the user have no entry for the recovery key
- **THEN** Common:RestoreAccessNotPrepared names their number before the words are asked for

#### Scenario: Key set that cannot be read
- **WHEN** the server answers that the stored key set of the user cannot be read
- **THEN** Common:RestoreAccessKeySetUnreadable names the user, the words are not asked for, and nothing is written

#### Scenario: Recovery that cannot be prepared
- **WHEN** the keys or the rooms of the user cannot be read for another reason
- **THEN** the error is shown and the dialog closes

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

### Requirement: The change asks whether the words may be known to others
The system SHALL ask in the first step of the change for the reason: an ordinary change (Common:OrganizationKeyReplaceOrdinary) or words that may be known to others (Common:OrganizationKeyReplaceExposed), with neither chosen beforehand. The second SHALL say what it closes and what it does not change (Common:OrganizationKeyReplaceExposedText).

#### Scenario: Nothing chosen
- **WHEN** the step is opened
- **THEN** neither answer is chosen, and the step of the words is unavailable

#### Scenario: What the second answer says
- **WHEN** the step is opened
- **THEN** Common:OrganizationKeyReplaceExposedText says that returned files stay closed until they are returned again if their users have not opened them yet or cannot add files to the room, that the files keep their keys, that copies of the database made earlier still contain the entries and the former words open them, and that the choice cannot be taken back

#### Scenario: Ordinary change
- **WHEN** the caller chooses the ordinary change
- **THEN** the request carries no mark

#### Scenario: Words may be known
- **WHEN** the caller chooses the second answer and passes the steps
- **THEN** the request carries the mark, and the tab shows the people whose returned files are closed

#### Scenario: Panel closed
- **WHEN** the caller closes the panel at this step
- **THEN** no request is sent and no words are made

### Requirement: Texts about who can open the files have a wording for a portal with a recovery key
The system SHALL show every text that names the type of encryption of private rooms or says who can read their files in a second wording while the files settings the page holds carry a recovery key, active or disabled: it calls the files encrypted on the device, not end-to-end encrypted, and says that the organization's recovery key can open them. Otherwise it SHALL show the first wording. Each second wording SHALL have its own key, chosen by a literal call, with no request to learn of the key.

#### Scenario: Room description with a recovery key
- **WHEN** the tooltip of a private room's title is shown on a portal with an active recovery key
- **THEN** it reads Common:PrivateRoomDescriptionWithRecoveryKey in the place of Common:PrivateRoomDescription

#### Scenario: Disclosure with a recovery key
- **WHEN** the disclosure of the private surface is shown on a portal with an active recovery key
- **THEN** its body reads Common:PrivateRoomDisclosureBodyWithRecoveryKey in the place of Common:PrivateRoomDisclosureBody

#### Scenario: Each affected text
- **WHEN** one of Common:EncryptedRoomsNoKeyDescription, Common:DashboardE2eRoomsDescription, Common:PrivateRoomPanelDescription, Common:PrivateRoomsListEmptyDescription, Common:PrivateRoomsSectionNote, Common:PrivateRoomDisclosureTitle, Common:PrivateRoomEmptyTitle, Common:KeySetupIntro or Common:KeysManagementIntro would be shown on a portal with an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: Empty private room with a recovery key
- **WHEN** an empty private room is shown on a portal with an active recovery key
- **THEN** its title reads Common:PrivateRoomEmptyTitleWithRecoveryKey in the place of Common:PrivateRoomEmptyTitle

#### Scenario: Second wording read
- **WHEN** any second wording is shown
- **THEN** it does not call the rooms or the files end-to-end encrypted, and it names the recovery key of the organization

#### Scenario: Key disabled and not deleted yet
- **WHEN** one of these texts is shown while the files settings carry a disabled recovery key
- **THEN** the second wording is shown, while the texts that say access cannot be restored are the former ones

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link, whose files settings carry no recovery key
- **THEN** the former text is shown

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no recovery key, or the page holds no files settings
- **THEN** every one of these texts is the first wording, and no request is made for the settings

#### Scenario: Key appears while the page is open
- **WHEN** the portal announces a recovery key to an open page of the client
- **THEN** the texts follow the key the page holds after it read the settings again

### Requirement: A running recovery shows that the key is in memory and can be stopped

The system SHALL show, for as long as the page holds the private half of the organization key, the block Common:RestoreAccessKeyInMemory, the progress Common:RestoreAccessProgress and the action Common:RestoreAccessStop. Stopping or closing the dialog SHALL end the recovery and remove the block.

#### Scenario: Recovery running
- **WHEN** files are being returned
- **THEN** the block, the progress and the stop action are shown

#### Scenario: Stopped
- **WHEN** the administrator presses Common:RestoreAccessStop
- **THEN** no further request is sent, the block is gone, the files returned so far stay returned, and Common:RestoreAccessInterrupted names their number in the place of Common:RestoreAccessDone

#### Scenario: Ended
- **WHEN** the recovery ends
- **THEN** Common:RestoreAccessDone names the files returned, Common:RestoreAccessLeft those that could not be, Common:RestoreAccessBadEntries those with a bad entry, Common:RestoreAccessUnchecked those that could not be checked, and the block is gone

#### Scenario: Started again
- **WHEN** the administrator opens the recovery of the same user after an interruption
- **THEN** the words are asked for again and the progress starts from the files still to return

#### Scenario: Ended with rooms left
- **WHEN** some rooms could not be finished
- **THEN** Common:RestoreAccessRoomsLeft names them, and the end is not shown as complete

#### Scenario: Broken off
- **WHEN** the key was disabled or the connection was lost during a recovery
- **THEN** Common:RestoreAccessInterrupted is shown with the files returned so far

### Requirement: Recovery-key change dialog
The system SHALL show a dialog (Common:RecoveryKeyChangedTitle) when the recovery key differs from the user's pin and no record of a confirmed key settles it, with both fingerprints, Common:RecoveryKeyChangedWarning, Common:RecoveryKeyChangedVerify and the actions to trust or not. To a user who allowed existing files it SHALL say that trusting also covers them with the new key (Common:RecoveryKeyChangedCoversExisting). It SHALL request no user profile and SHALL NOT answer on the user's behalf.

#### Scenario: User who allowed existing files
- **WHEN** the dialog is shown to a user whose record holds the decision allowed
- **THEN** Common:RecoveryKeyChangedCoversExisting is shown, and trusting the key raises no further question

#### Scenario: User who did not allow existing files
- **WHEN** the dialog is shown to a user who declined or gave no decision
- **THEN** Common:RecoveryKeyChangedCoversExisting is not shown

#### Scenario: Former key known to the device
- **WHEN** the device holds the pin of the former key
- **THEN** the dialog also shows when that key was first and last seen

#### Scenario: Key replaced before
- **WHEN** the recovery key of the settings is one the device knew before the key it saw last
- **THEN** Common:RecoveryKeyChangedReturned says that the key was replaced before and names the date the device last saw it, also when the dialog is opened again from the block

#### Scenario: New key
- **WHEN** the device never saw the recovery key of the settings
- **THEN** Common:RecoveryKeyChangedReturned is not shown

#### Scenario: Changed key met
- **WHEN** a user with a pinned recovery key unlocks the personal key in the Private section after the portal's recovery key changed
- **THEN** the dialog is shown once for that key with both fingerprints

#### Scenario: Trusted
- **WHEN** the user trusts the new key
- **THEN** the dialog closes and the block about the change is removed

#### Scenario: Not trusted
- **WHEN** the user does not trust the new key, or closes the dialog
- **THEN** the dialog is not raised again on this page on its own, and the block about the change stays

#### Scenario: Peer dialog open
- **WHEN** the key-change dialog of a peer is open when the recovery key is found changed
- **THEN** the recovery-key dialog waits for the user's answer to the open one

#### Scenario: New key only seen elsewhere
- **WHEN** the user's record names the new key as seen for the first time on another device or in the SDK
- **THEN** the dialog is shown on this device all the same

#### Scenario: What trusting means
- **WHEN** the dialog is shown
- **THEN** Common:RecoveryKeyChangedWarning says that, once the key is trusted, files the user adds while it is in use can also be opened by whoever holds it

### Requirement: The portal owner deletes the entries of the former key
The system SHALL offer the action Common:OrganizationKeyFormerDelete to the portal owner alone while entries of the former key are stored. Its dialog SHALL name the number of files that rest on the former key only and lose their preparation, SHALL say when no full check of the current key was recorded since the change, SHALL name the number of files not checked and advise the check first, and SHALL ask for the password of the owner's account.

#### Scenario: Deleted
- **WHEN** the owner confirms with the right password
- **THEN** one request is sent, the block of the unfinished change is gone, and the actions to disable and to change the key are offered again

#### Scenario: Files left
- **WHEN** files rest on the former key only
- **THEN** Common:OrganizationKeyFormerDeleteLeft names their number before the password can be sent

#### Scenario: What the deletion does not reach
- **WHEN** the dialog is opened
- **THEN** Common:OrganizationKeyFormerDeleteText says that copies of the database made earlier still contain the entries and that the former words open them

#### Scenario: No check since the change
- **WHEN** no full check of the current key was recorded
- **THEN** Common:OrganizationKeyFormerDeleteUnchecked is shown, and the deletion is still possible

#### Scenario: Files not checked
- **WHEN** files have an entry for the current key that no finished check covers
- **THEN** Common:OrganizationKeyFormerDeleteUncheckedFiles names their number and advises the check before the password can be sent, and the deletion is still possible

#### Scenario: Password refused or blocked
- **WHEN** the server refuses the password or says that attempts are blocked
- **THEN** Common:OrganizationKeyPasswordRefused or Common:OrganizationKeyPasswordBlocked is shown and nothing is deleted

#### Scenario: Not confirmed
- **WHEN** the owner closes the dialog
- **THEN** no request is sent

### Requirement: Ghost-state notification
The system SHALL show, once per session and once more after the user resets their keys, a toast (Common:GhostStateDetected) linking to Keys management when a download, copy or filename recovery fails because the user's key cannot unwrap the file. It SHALL NOT show that toast for a file whose access entry names a key the user no longer holds.

#### Scenario: Unreadable file
- **WHEN** an encrypted operation finds no usable wrap for the current user
- **THEN** the ghost-state toast appears once, later failures in the session stay silent

#### Scenario: File wrapped for a previous key
- **WHEN** filename recovery, a download or a copy meets a file whose access entry names a key that is not in the user's key list
- **THEN** the ghost-state toast is not shown and the session's one toast is not used up

#### Scenario: After a key reset
- **WHEN** the toast was shown in the session, the user resets their keys and an encrypted operation again finds no usable wrap
- **THEN** the toast is shown once more

#### Scenario: Entry of an organization key that is not trusted
- **WHEN** filename recovery, a download or a copy meets an entry the organization issued with a key this device does not trust
- **THEN** the ghost-state toast is not shown and the session's one toast is not used up

### Requirement: File keys are handed to the added member with a compared fingerprint and the words
The system SHALL hand the file keys to the added member in the steps of a recovery: the fingerprint of the member's active key with the box Common:RestoreAccessFingerprintCompared, the 24 words only after the box is ticked, then the progress with the block Common:RestoreAccessKeyInMemory and the action to stop. The end SHALL name the files handed over (Common:OrganizationKeyRoomHandOutDone) and those without an entry for the recovery key (Common:OrganizationKeyRoomHandOutLeft).

#### Scenario: Box not ticked
- **WHEN** the administrator has not ticked the box
- **THEN** the words cannot be entered

#### Scenario: Keys handed over
- **WHEN** the words of the organization key are entered
- **THEN** the progress is shown, and at the end the counts of files handed over and left

#### Scenario: Stopped
- **WHEN** the administrator stops the hand-out or closes the dialog
- **THEN** no further request is sent, and the member stays a member with the keys handed so far

#### Scenario: Started again from the room
- **WHEN** the administrator adds to a room a person who is a member of it already
- **THEN** the server's answer that the person is a member already leads to the hand-out for the files that person still lacks, and no second membership is made

#### Scenario: Files the member still lacks
- **WHEN** the hand-out starts for a person who already holds the keys of some files of the room
- **THEN** the numbers name only the files that person still lacks, and with none of them Common:RestoreAccessNothing is shown and the words are not asked for

### Requirement: The files prepared for recovery are checked from the tab

The system SHALL offer to the portal owner and to recovery administrators of a portal with an active key the action Common:OrganizationKeyCheckWraps: the 24 words typed once, then a run over the rooms with the progress Common:OrganizationKeyCheckWrapsProgress, the block Common:RestoreAccessKeyInMemory and the action to stop. The tab SHALL show the time of the last full check (Common:OrganizationKeyCheckWrapsVerified) when the server names one.

#### Scenario: Check started
- **WHEN** the words of the organization key are entered
- **THEN** the progress, the block and the stop action are shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is entered
- **THEN** Common:RestoreAccessWrongWords is shown and no room is requested

#### Scenario: Stopped
- **WHEN** the administrator stops the check or closes its dialog
- **THEN** no further request is sent and the block is gone

#### Scenario: Interrupted check offered again
- **WHEN** the tab is opened after an interrupted check
- **THEN** Common:OrganizationKeyCheckWrapsInterrupted is shown, and the check goes on after the words are entered

#### Scenario: Full check ended
- **WHEN** a check read every room and found no damaged entry
- **THEN** the tab shows the new time of the last full check

#### Scenario: Full check that found damaged entries
- **WHEN** a check read every room and damaged entries it found are left
- **THEN** Common:OrganizationKeyCheckWrapsDamagedFound says to delete them, and the time of the last full check is unchanged

#### Scenario: Damaged entries of a full check deleted
- **WHEN** the last damaged entry of a full check was deleted
- **THEN** the note is gone, and the tab shows the new time of the last full check

#### Scenario: Time that could not be saved
- **WHEN** a full check left no damaged entry and the server fails to record its time
- **THEN** Common:OrganizationKeyCheckWrapsTimeNotSaved says to start the check again, and the time of the last full check is unchanged

#### Scenario: Check that left rooms unread
- **WHEN** a check ended without reading every room
- **THEN** Common:OrganizationKeyCheckWrapsIncomplete is shown with the result, and the time of the last full check is unchanged

#### Scenario: What the action says
- **WHEN** the action is shown
- **THEN** Common:OrganizationKeyCheckWrapsText says that the entries are checked against the names in the headers and not against the content of the files, and that reading both is recorded in the audit trail while it is on

#### Scenario: Result of a stopped check
- **WHEN** the administrator stops the check and the dialog stays open
- **THEN** Common:OrganizationKeyRunStopped is shown above the numbers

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

#### Scenario: Result of a stopped run
- **WHEN** the administrator stops the run and the dialog stays open
- **THEN** Common:OrganizationKeyRunStopped is shown above the numbers

### Requirement: Coverage of existing files is asked in one dialog
The system SHALL ask the user once, in a dialog (Common:RecoveryKeyCoverageTitle, Common:RecoveryKeyCoverageDescription) that shows the fingerprint of the key and the advice Common:RecoveryKeyCoverageVerifyHint, whether the organization may open the files made earlier. It SHALL raise the dialog in the Private section only, while the key is unlocked and trusted and no decision is recorded, at most once per page. Closing it SHALL record nothing.

#### Scenario: Asked in the Private section
- **WHEN** a user with a trusted recovery key and no recorded decision opens the Private section with an unlocked key
- **THEN** the dialog is shown with the fingerprint in groups

#### Scenario: Allowed
- **WHEN** the user presses Common:RecoveryKeyCoverageAccept
- **THEN** the decision is recorded and the dialog is not raised again on any device of the user

#### Scenario: Declined
- **WHEN** the user presses Common:RecoveryKeyCoverageDecline
- **THEN** the decision is recorded, Common:RecoveryKeyCoverageDeclinedHint says where it can be changed, and the dialog is not raised again on its own

#### Scenario: Closed without an answer
- **WHEN** the user closes the dialog with Escape or the close control
- **THEN** no decision is recorded, no existing file is covered, and the dialog is not raised again on this page

#### Scenario: Outside the Private section
- **WHEN** the same user works in another section
- **THEN** the dialog is not raised

#### Scenario: Closed without an answer, then the key locked and unlocked
- **WHEN** the user closed the dialog and locks and unlocks the personal key on the same page
- **THEN** the dialog is not raised again on its own

#### Scenario: Answered in another tab
- **WHEN** a decision made in another tab or on another device arrives while the dialog this page raised is open
- **THEN** the dialog closes; one the user opened to review the decision stays

### Requirement: A recovery administrator starts a recovery from the accounts list

The system SHALL add the entry Common:RestoreAccess to the menu of an active user in the accounts list only when the recovery key of the files settings is active and says that the caller is a recovery administrator, the caller's own row included, and the private rooms app is on. It SHALL NOT send a request to learn whether the caller is one.

#### Scenario: Recovery administrator
- **WHEN** a caller whom the files settings name a recovery administrator opens the menu of another active user
- **THEN** the entry is shown

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the same menu
- **THEN** the entry is not shown

#### Scenario: No request
- **WHEN** any caller opens the accounts list, with or without a recovery key
- **THEN** no request names a recovery administrator

#### Scenario: Own row
- **WHEN** a recovery administrator opens the menu of their own row
- **THEN** the entry is shown, and the recovery runs as for any other user

#### Scenario: Private rooms app switched off
- **WHEN** a recovery administrator opens the menu of a user on a portal whose private rooms app is off
- **THEN** the entry is not shown

### Requirement: A dialog of the organization key with something to lose asks before it closes
The system SHALL ask for a confirmation, as the other key dialogs do, before Escape, the cross, a swipe or its own button closes a dialog of the organization key that shows words not registered yet, holds words typed, runs with a key in memory or shows bad entries that were not deleted. Without any of these it SHALL close at once, and so SHALL the Cancel button of an input with nothing but typed words.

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

#### Scenario: Close button of a result with bad entries
- **WHEN** the caller presses Common:CloseButton under a result that holds bad entries
- **THEN** the confirmation is shown

#### Scenario: Cancel after the words of the former key
- **WHEN** the words of the former key were accepted and the caller presses Common:CancelButton while the current words are asked for
- **THEN** the confirmation is shown once, and the words of the former key stay accepted when it is declined

### Requirement: The words of the organization key are typed once per recovery
The system SHALL ask for the 24 words once per recovery, in an input that counts the words and names a word that is no recovery word, as the input of the personal recovery phrase. Words that do not belong to the published key SHALL be answered with Common:RestoreAccessWrongWords and SHALL start nothing.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are entered
- **THEN** the recovery starts and the words are not asked for again until it ends

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is entered
- **THEN** Common:RestoreAccessWrongWords is shown and no file is requested

#### Scenario: Confirmed twice
- **WHEN** the words are confirmed again before the answer to the first confirmation
- **THEN** one recovery is started

### Requirement: Recovery-key texts name no brand and change nothing without a key
The system SHALL pass every brand and product name into the texts about the recovery key as a variable, and SHALL NOT show a text about the recovery key to a user of a portal without one, the tab of the organization key apart.

#### Scenario: Texts on a portal without a recovery key
- **WHEN** the pages of the Private section and Keys management are rendered on a portal without a recovery key
- **THEN** every text is the first wording, and none names a recovery key

### Requirement: The portal owner enables or deletes a disabled key

The system SHALL offer enabling and immediate deletion of a disabled key to the portal owner only, each in a dialog with the password of the owner's account. The dialog of the deletion SHALL say that every file prepared for recovery loses its entry for the organization, that this cannot be undone, and that some returned files open only on a device that trusts the key.

#### Scenario: Enabled
- **WHEN** the owner confirms Common:OrganizationKeyEnable
- **THEN** the tab shows the active key with the same fingerprint, and the files uploaded meanwhile are counted as not prepared

#### Scenario: Deleted at once
- **WHEN** the owner confirms Common:OrganizationKeyDeleteNow
- **THEN** the dialog waits for the answer and closes, and the tab is that of a portal without a key, where a new one can be created

#### Scenario: What the deletion says
- **WHEN** the dialog of the deletion is opened
- **THEN** Common:OrganizationKeyDeleteNowText says that copies of the database made earlier still contain the entries, and that a returned file opens only on a device that trusts the key if its user has not opened it yet or cannot add files to the room

#### Scenario: Deletion broken off
- **WHEN** the request of the deletion fails or gets no answer
- **THEN** the settings are read again, and the tab shows the state they carry

#### Scenario: Too late to enable
- **WHEN** the server answers that the deletion date has come
- **THEN** Common:OrganizationKeyBeingDeleted is shown

#### Scenario: Not confirmed
- **WHEN** the owner closes either dialog
- **THEN** no request is sent

### Requirement: The tab says what a restored backup keeps

The system SHALL say in the tab, while the key is active, that a portal backup does not contain the keys of encrypted files, that after a restore from it nobody can open the encrypted files that existed before, and that access can be returned only for files added after the restore (Common:OrganizationKeyBackupText).

#### Scenario: Active key
- **WHEN** a recovery administrator opens the tab of an active key
- **THEN** the text is shown

#### Scenario: No key
- **WHEN** the portal has no recovery key
- **THEN** the text is not shown
