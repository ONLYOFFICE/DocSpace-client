## ADDED Requirements

### Requirement: The tab shows a disabled organization key and what can be done with it

The system SHALL show in the tab, while the recovery key is disabled, who disabled it and when, the date its stored entries are deleted (Common:OrganizationKeyDisabledTitle, Common:OrganizationKeyDisabledText) and the fingerprint, and SHALL NOT offer to create or replace a key. The portal owner SHALL get the actions Common:OrganizationKeyEnable and Common:OrganizationKeyDeleteNow; a recovery administrator SHALL read that the owner decides.

#### Scenario: Portal owner
- **WHEN** the portal owner opens the tab while the key is disabled
- **THEN** the block names the person, both dates and both actions

#### Scenario: Recovery administrator
- **WHEN** a listed recovery administrator opens it
- **THEN** the block is shown with Common:OrganizationKeyDisabledOwnerDecides and without the actions

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the address of the tab while the key is disabled
- **THEN** the first tab of the category is shown

#### Scenario: Being deleted
- **WHEN** the deletion date has come and the settings still carry the key
- **THEN** Common:OrganizationKeyBeingDeleted is shown with no action, until the portal announces the change

#### Scenario: Rooms, coverage and check
- **WHEN** the key is disabled
- **THEN** none of the three is shown or requested

### Requirement: A recovery administrator disables the organization key

The system SHALL offer the action Common:OrganizationKeyDisable to the portal owner and to recovery administrators while the key is active. Its dialog SHALL say that new files stop being prepared, that nobody's access can be returned meanwhile, on which date the stored entries are deleted and that only the owner can take it back, and SHALL ask for the password of the caller's account.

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

### Requirement: The portal owner enables or deletes a disabled key

The system SHALL offer enabling and immediate deletion of a disabled key to the portal owner only, each in a dialog with the password of the owner's account. The dialog of the deletion SHALL say that every file prepared for recovery loses its entry for the organization, that this cannot be undone, and that a user opens the files returned to them earlier only on a device that knows the key.

#### Scenario: Enabled
- **WHEN** the owner confirms Common:OrganizationKeyEnable
- **THEN** the tab shows the active key with the same fingerprint, and the files uploaded meanwhile are counted as not prepared

#### Scenario: Deleted at once
- **WHEN** the owner confirms Common:OrganizationKeyDeleteNow
- **THEN** the dialog waits for the answer and closes, and the tab is that of a portal without a key, where a new one can be created

#### Scenario: Deletion broken off
- **WHEN** the request of the deletion fails or gets no answer
- **THEN** the settings are read again, and the tab shows the state they carry

#### Scenario: Too late to enable
- **WHEN** the server answers that the deletion date has come
- **THEN** Common:OrganizationKeyBeingDeleted is shown

#### Scenario: Not confirmed
- **WHEN** the owner closes either dialog
- **THEN** no request is sent

### Requirement: The tab shows how much of the portal is prepared for recovery

The system SHALL show to recovery administrators of a portal with an active key how many encrypted files of private rooms there are, how many are prepared for recovery and how many of these were not checked since the last check (Common:OrganizationKeyCoverageTitle, Common:OrganizationKeyCoverageUnchecked), for the portal and for each room of the list. The numbers SHALL be read again when the portal announces a change of the entries.

#### Scenario: Portal and rooms
- **WHEN** a recovery administrator opens the tab
- **THEN** the three numbers are shown for the portal and in each row of a room

#### Scenario: Everything prepared and checked
- **WHEN** no file is without an entry and none is unchecked
- **THEN** the numbers alone are shown, with 0 files not checked, and no text says that every file can be recovered: a check may have found entries that do not open their files

#### Scenario: Several announcements in a row
- **WHEN** ten announcements arrive within a second
- **THEN** the numbers are read again once

#### Scenario: Summary refused
- **WHEN** the request for the summary fails
- **THEN** the rest of the tab is shown, with Common:OrganizationKeyCoverageFailed in the place of the numbers

### Requirement: A member covers all files of their rooms from the tab

The system SHALL offer to a caller with a personal key the action Common:OrganizationKeyCoverAll next to the numbers while files without an entry are left. The dialog of the decision about existing files asks first: confirming it SHALL allow them and start the pass, with its progress, over the private rooms where the caller may create. The other rooms with files not prepared, archived ones apart, SHALL be named with Common:OrganizationKeyCoverOthers, and no request that writes SHALL name them.

#### Scenario: Started
- **WHEN** a recovery administrator with an unlocked personal key, who declined existing files before, confirms the action
- **THEN** the decision is recorded as allowed, the pass runs over their rooms and its progress is shown

#### Scenario: Not confirmed
- **WHEN** the caller closes or declines the dialog
- **THEN** the recorded decision stays as it was and no pass starts

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** the unlock dialog is shown first, and nothing is written without it

#### Scenario: Changed key waiting for its answer
- **WHEN** the recovery key of the portal is not the one the caller trusts
- **THEN** the dialog of the changed key is shown in the place of the question, and no pass starts

#### Scenario: Rooms of others
- **WHEN** rooms the caller cannot prepare have files not prepared
- **THEN** those that are not archived are named with their owners, and no request of the pass names them

#### Scenario: Pass runs in another tab
- **WHEN** another tab of the browser holds the pass
- **THEN** the action says that it runs already

### Requirement: The tab reminds to check the words

The system SHALL show Common:OrganizationKeyWordsReminder to recovery administrators when the settings name no time of a check, or one more than 180 days ago. A check that matches SHALL report the id of the key to the server and nothing of the words. The reminder SHALL block nothing.

#### Scenario: Never checked
- **WHEN** the settings carry no time of a check
- **THEN** the reminder is shown with the action Common:OrganizationKeyCheckSecret

#### Scenario: Checked
- **WHEN** the words match
- **THEN** the time is stored, and the reminder is gone without a reload

#### Scenario: Half a year later
- **WHEN** the last check was 181 days ago, and then 180
- **THEN** the reminder is shown for the first and not for the second

#### Scenario: Time not stored
- **WHEN** the request that stores the time fails
- **THEN** Common:OrganizationKeyCheckMatch is shown all the same, and the reminder stays

### Requirement: The tab says what a restored backup keeps

The system SHALL say in the tab, while the key is active, that after the portal was restored from a backup access can be returned only for files added after the restore (Common:OrganizationKeyBackupText): personal keys are not in a backup, so no member can prepare an older file again.

#### Scenario: Active key
- **WHEN** a recovery administrator opens the tab of an active key
- **THEN** the text is shown

#### Scenario: No key
- **WHEN** the portal has no recovery key
- **THEN** the text is not shown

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

## MODIFIED Requirements

### Requirement: Portal settings hold a tab for the organization key on a self-hosted portal

The system SHALL show a tab (Common:OrganizationKeyTab) in the Security category of the portal settings only on a self-hosted portal with the private rooms application on: to the portal owner and to a recovery administrator always, and to another DocSpace administrator only while the files settings carry an active recovery key. Its address and its node of the settings tree SHALL follow the same rule; anybody else who opens the address SHALL be sent to the first tab of the category.

#### Scenario: Owner without a key
- **WHEN** the portal owner of a self-hosted portal without a recovery key opens the Security category
- **THEN** the tab is shown, with Common:OrganizationKeyDescription, the action Common:OrganizationKeyCreate and the list of recovery administrators

#### Scenario: Appointed administrator without a key
- **WHEN** a DocSpace administrator the list of recovery administrators names opens the Security category on a portal without a recovery key
- **THEN** the tab is shown with the same content as to the owner

#### Scenario: SaaS portal
- **WHEN** anybody opens the Security category or the address of the tab on a SaaS portal
- **THEN** no tab is shown and the address leads to the first tab of the category

#### Scenario: Private rooms application off
- **WHEN** the private rooms application is off
- **THEN** no tab is shown to anybody

#### Scenario: Administrator without a key
- **WHEN** a DocSpace administrator who is neither the owner nor named in the list opens the address of the tab on a portal without a recovery key
- **THEN** the first tab of the category is shown and no request names a recovery administrator

#### Scenario: Disabled key
- **WHEN** the key of the portal is disabled
- **THEN** the tab is shown to the portal owner and to recovery administrators, and to nobody else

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
- **WHEN** the panel of the replacement opens while a file is prepared with the current key
- **THEN** Common:OrganizationKeyReplaceRefused is shown, and no words are made or shown

#### Scenario: Files prepared after the panel opened
- **WHEN** the server refuses the replacement at the last step because a file was prepared meanwhile
- **THEN** the panel says so and closes, and the words are dropped

#### Scenario: Key created by somebody else
- **WHEN** another administrator creates a key while the panel is open, or the server answers that one exists
- **THEN** Common:OrganizationKeyCreatedByOther is shown, the panel closes, and the tab shows that key

### Requirement: The secret can be checked in the tab

The system SHALL offer Common:OrganizationKeyCheckSecret to recovery administrators: the 24 words typed into a dialog are compared with the published key in the browser, and the result is Common:OrganizationKeyCheckMatch, Common:OrganizationKeyCheckOtherKey or the message of the recovery phrase input for words that are no phrase. The words SHALL never be sent and SHALL leave the state of the page once checked. A match SHALL be reported by the id of the key alone.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are typed
- **THEN** Common:OrganizationKeyCheckMatch is shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is typed
- **THEN** Common:OrganizationKeyCheckOtherKey is shown

#### Scenario: No request
- **WHEN** words that are no phrase, or the words of another key, are checked
- **THEN** no request is sent

#### Scenario: Words after the check
- **WHEN** the result of a check is shown while the tab stays open
- **THEN** no state of the tab or of its closed dialog holds the words

#### Scenario: Request after a match
- **WHEN** the words of the key are checked
- **THEN** one request is sent, with the id of the key and no word

### Requirement: A recovery administrator starts a recovery from the accounts list

The system SHALL add the entry Common:RestoreAccess to the menu of an active user in the accounts list only when the recovery key of the files settings is active and says that the caller is a recovery administrator, the caller's own row included. It SHALL NOT send a request to learn whether the caller is one.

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

### Requirement: A running recovery shows that the key is in memory and can be stopped

The system SHALL show, for as long as the page holds the private half of the organization key, the block Common:RestoreAccessKeyInMemory, the progress Common:RestoreAccessProgress and the action Common:RestoreAccessStop. Stopping or closing the dialog SHALL end the recovery and remove the block.

#### Scenario: Recovery running
- **WHEN** files are being returned
- **THEN** the block, the progress and the stop action are shown

#### Scenario: Stopped
- **WHEN** the administrator presses Common:RestoreAccessStop
- **THEN** no further request is sent, the block is gone, and the files returned so far stay returned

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

### Requirement: The tab lists the private rooms of the portal to recovery administrators

The system SHALL show to the portal owner and to recovery administrators of a portal with an active recovery key a section Common:Private that lists the private rooms of the portal in pages: the name, the owner, the marks Common:OrganizationKeyRoomOwnerGone and Common:OrganizationKeyRoomArchived, and the count Common:OrganizationKeyRoomFiles. It SHALL be neither shown nor requested for anybody else or without an active key.

#### Scenario: Recovery administrator with a key
- **WHEN** a recovery administrator opens the tab on a portal with an active key
- **THEN** the rooms are listed with their owners, marks and counts

#### Scenario: Counts of a room
- **WHEN** the list gives a room the number of its encrypted files and of those without an entry for the recovery key
- **THEN** Common:OrganizationKeyRoomFiles shows their difference as the files prepared for recovery, next to the number of files

#### Scenario: Room whose owner is disabled
- **WHEN** the owner of a room is disabled or removed
- **THEN** the row carries Common:OrganizationKeyRoomOwnerGone

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator the list does not name opens the tab
- **THEN** the section is not shown and its list is not requested

#### Scenario: Before a key exists
- **WHEN** the tab is opened on a portal without a recovery key
- **THEN** the section is not shown and its list is not requested

#### Scenario: No private rooms
- **WHEN** the portal has no private room
- **THEN** Common:OrganizationKeyRoomsEmpty is shown

#### Scenario: Dialog of a room closed
- **WHEN** the administrator closes a dialog of a room after more pages were shown
- **THEN** the rooms shown before stay shown with their counts read again, and a page asked for before is not added after them

#### Scenario: Entries stored or deleted while the tab is open
- **WHEN** the server announces that entries for the recovery key were stored or deleted
- **THEN** the rooms shown are read again with their counts, as after a dialog of a room

#### Scenario: Files not checked
- **WHEN** files of a room were prepared after the last check
- **THEN** the row names their number

### Requirement: A recovery administrator adds a member to a private room from the tab

The system SHALL offer on each room that is not archived the action Common:OrganizationKeyRoomAddMember: a person chosen among the active users who are no guests, a role the room offers the type of that person, and a confirmation whose text Common:OrganizationKeyRoomAddMemberText says that the acting owner of the room gets an email and that the history of the room gets an entry. A refusal of the server SHALL be shown and SHALL add nobody.

#### Scenario: Member added
- **WHEN** the administrator chooses a person and a role and confirms
- **THEN** the person is added, and the hand-out of the file keys is offered in the same dialog

#### Scenario: What the confirmation says
- **WHEN** the confirmation is shown
- **THEN** it names the person and the room and says that the acting owner gets an email, unless the administrator is that owner, and that the history of the room gets an entry

#### Scenario: Roles for a user
- **WHEN** the chosen person is of the user type, neither a DocSpace admin nor a room admin
- **THEN** the role of a room manager is not offered

#### Scenario: Person without a personal key
- **WHEN** the server refuses the person because they hold no personal key
- **THEN** Common:OrganizationKeyRoomAddMemberRefused is shown and nobody is added

#### Scenario: The owner of the room is not offered
- **WHEN** the administrator chooses the person to add
- **THEN** the owner of the room is not among the people offered

#### Scenario: Archived room
- **WHEN** a room is archived
- **THEN** the action is not offered, Common:OrganizationKeyRoomArchivedRefused says why, and returning access to a present member is

#### Scenario: Not confirmed
- **WHEN** the administrator closes the confirmation
- **THEN** no request is sent

#### Scenario: Addition in the history of the room
- **WHEN** a member of the room opens its history after the addition
- **THEN** the entry of the recovery administrator who added the person shows Common:RoomUserAddedByOrganization and the person, as the entry of an invitation shows the added user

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

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

#### Scenario: The present owner is not offered
- **WHEN** the administrator chooses the new owner
- **THEN** the present owner is not among the people offered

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
- **WHEN** a check read every room
- **THEN** the tab shows the new time of the last full check

#### Scenario: Check that left rooms unread
- **WHEN** a check ended without reading every room
- **THEN** Common:OrganizationKeyCheckWrapsIncomplete is shown with the result, and the time of the last full check is unchanged

#### Scenario: What the action says
- **WHEN** the action is shown
- **THEN** Common:OrganizationKeyCheckWrapsText says that reading the entries and the headers of the files is recorded in the audit trail

### Requirement: Texts that say access cannot be restored have a wording for a portal with a recovery key

The system SHALL show every text that says a lost key, passphrase or recovery phrase leaves files closed for good in a second wording while the files settings the page holds carry an active recovery key: it names an administrator of the organization as the way to ask for access, and promises nothing. Otherwise it SHALL show the former text. Each second wording SHALL have its own key, chosen by a literal call, and name a brand or a product only through variables.

#### Scenario: Each affected text
- **WHEN** one of Common:KeySetupNotStored, Common:KeySetupPassphraseWarningText, Common:RecoveryKitWhatText, Common:RecoveryPhraseHint, Common:RecoveryPhraseWarning, Common:RecoveryPhraseWarningText, Common:ResetEncryptionKeysHint, Common:ResetEncryptionKeysWarning, Common:DeleteKeyAffectedRooms, Common:DeleteKeyWarning, Common:UnusedEncryptionKeysNotice, Common:EncryptedFileKeyReplaced, Common:PrivateRoomReplacedKeyBarTitle, Common:PrivateRoomReplacedKeyBarText or Common:GhostStateDetected would be shown on a portal with an active recovery key
- **THEN** the key of the same name ending in WithRecoveryKey is shown in its place

#### Scenario: Key setup read as a whole
- **WHEN** the first step of key setup is shown on a portal with an active recovery key
- **THEN** Common:KeySetupIntroWithRecoveryKey and Common:KeySetupNotStoredWithRecoveryKey are shown together, and the second says what the recovery key means for a user who loses both phrases

#### Scenario: Without a recovery key
- **WHEN** the files settings carry no active recovery key, or the page holds no files settings
- **THEN** every one of these texts is the former one, byte for byte, and no request is made for the settings

#### Scenario: Editor
- **WHEN** the editor shows Common:EncryptedFileKeyReplacedHint
- **THEN** the text is the former one, with or without a recovery key

#### Scenario: Link visitor
- **WHEN** one of these texts is shown to a visitor of an external link
- **THEN** the former text is shown

#### Scenario: What the second wording says
- **WHEN** one of the second wordings is shown
- **THEN** it says that an administrator may be able to return the access, and neither promises it nor names a time

## REMOVED Requirements

### Requirement: The tab offers no way to switch the key off
**Reason**: The tab now disables, enables and deletes the key, shows the summary of the coverage and reminds to check the words.
**Migration**: None. A key that files are prepared for is still not replaced ("A key without wraps is replaced from the tab").

## RENAMED Requirements

- FROM: `### Requirement: A recovery administrator assigns an owner to a room whose owner is gone`
- TO: `### Requirement: A recovery administrator assigns an owner to a private room from the tab`
