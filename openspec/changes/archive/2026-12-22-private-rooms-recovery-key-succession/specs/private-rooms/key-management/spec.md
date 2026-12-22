## RENAMED Requirements

- FROM: `### Requirement: The organization key is created in three steps with the owner's password`
- TO: `### Requirement: The organization key is created in three steps with the caller's password`
- FROM: `### Requirement: The recovery dialog shows the user's keys before the words`
- TO: `### Requirement: The recovery dialog shows the fingerprint of the user's active key before the words`
- FROM: `### Requirement: An issued file on a device without a pin is settled in one dialog`
- TO: `### Requirement: An issued file on a device without a confirmed pin is settled in one dialog`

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

### Requirement: The tab shows the fingerprint and the recovery administrators
The system SHALL show to the portal owner and to recovery administrators, with or without a key, the list of recovery administrators (Common:OrganizationKeyAdminsTitle) with the portal owner first, marked Common:OrganizationKeyAdminsOwnerFixed and not removable, and, with an active key, the fingerprint of the key. Only DocSpace administrators SHALL be offered for the list. Common:OrganizationKeyAdminsRightsText SHALL say what the listed may do and that the list does not replace the words.

#### Scenario: Owner adds an administrator
- **WHEN** the owner adds a DocSpace administrator to the list and confirms with the password
- **THEN** the list read again names that administrator

#### Scenario: Owner cannot be removed
- **WHEN** the list is shown to the owner or to a recovery administrator
- **THEN** the owner's row has no control to remove it

#### Scenario: Recovery administrator
- **WHEN** a recovery administrator who is not the owner opens the tab
- **THEN** the fingerprint and the list are shown with the controls that change the list and the key

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the tab
- **THEN** the fingerprint is shown, and the list is neither shown nor requested

#### Scenario: Before a key exists
- **WHEN** the owner or a recovery administrator opens the tab on a portal without a recovery key
- **THEN** the list is shown with Common:OrganizationKeyAdminsBeforeKey and can be changed, and no fingerprint is shown

#### Scenario: A change of the list is announced
- **WHEN** `s:change-recovery-key-admins` arrives while the tab is open
- **THEN** the files settings and the shown list are read again, without a reload of the page

#### Scenario: Removed while the tab is open
- **WHEN** a recovery administrator whose tab is open is removed from the list
- **THEN** that tab stops showing the list and its actions without a reload and shows no error

### Requirement: The secret can be checked in the tab
The system SHALL offer the action Common:OrganizationKeyCheckSecret to the portal owner and to recovery administrators: the 24 words typed into a dialog are compared with the published key in the browser, and the result is shown as Common:OrganizationKeyCheckMatch, Common:OrganizationKeyCheckOtherKey or the message of the recovery phrase input for words that are no phrase. The check SHALL send nothing and keep nothing: the words SHALL leave the state of the page as soon as they were checked.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are typed
- **THEN** Common:OrganizationKeyCheckMatch is shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is typed
- **THEN** Common:OrganizationKeyCheckOtherKey is shown

#### Scenario: No request
- **WHEN** any words are checked
- **THEN** no request is sent

#### Scenario: Words after the check
- **WHEN** the result of a check is shown while the tab stays open
- **THEN** no state of the tab or of its closed dialog holds the words

### Requirement: A key without wraps is replaced from the tab
The system SHALL offer the action Common:OrganizationKeyReplace to the portal owner and to recovery administrators, with the same three steps as the creation and the same refusal of the password. When the server refuses the replacement because files are prepared for recovery with the key, it SHALL show Common:OrganizationKeyReplaceRefused and keep the key.

#### Scenario: Replaced
- **WHEN** the owner or a recovery administrator passes the three steps while no file has an entry for the key
- **THEN** the tab shows the fingerprint of the new key

#### Scenario: Key with wraps
- **WHEN** the server answers that the key has wraps
- **THEN** Common:OrganizationKeyReplaceRefused is shown and the fingerprint is unchanged

#### Scenario: Wrong password at the replacement
- **WHEN** the server refuses the password as wrong
- **THEN** the key is unchanged, Common:OrganizationKeyPasswordWrong is shown, and the same words can be sent with another password

### Requirement: The tab offers no way to switch the key off
The system SHALL NOT offer, in the tab of the organization key, a way to switch the recovery key off, a replacement of a key that files are prepared for, a summary of the coverage of the portal or a reminder to check the secret. The counts of each room in the section of the rooms are no such summary.

#### Scenario: Tab with an active key
- **WHEN** the owner opens the tab on a portal with an active key
- **THEN** its actions are the check of the secret, the replacement, the change of the list, the actions of the rooms and the check of the files prepared for recovery, and nothing else

### Requirement: The recovery dialog shows the fingerprint of the user's active key before the words
The system SHALL open a recovery with a step that shows the fingerprint of the user's active key only, the text Common:RestoreAccessKeyText and the box Common:RestoreAccessFingerprintCompared, not ticked. The step of the words SHALL be unavailable until the administrator ticked the box. A user who has no key or no file to return SHALL end the dialog at that step with Common:RestoreAccessNothing.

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

## ADDED Requirements

### Requirement: Nothing of the organization key is offered in an OAuth frame
The system SHALL NOT offer, inside a frame that signs in with an application token, the tab of the organization key, its address and its node of the settings tree, the entry Common:RestoreAccess of the accounts list, or any dialog of the key, of the rooms and of the check, and SHALL send no request of theirs there.

#### Scenario: Tab in an OAuth frame
- **WHEN** the portal owner of a self-hosted portal opens the Security category inside such a frame
- **THEN** no tab of the organization key is shown, its address leads to the first tab of the category, and no request names a recovery administrator

#### Scenario: Accounts list in an OAuth frame
- **WHEN** a recovery administrator opens the menu of a user inside such a frame
- **THEN** the entry Common:RestoreAccess is not shown

#### Scenario: Outside a frame
- **WHEN** the same people open the same pages in the browser, signed in with a session
- **THEN** the tab and the entry are offered by their own rules

#### Scenario: Files in an OAuth frame
- **WHEN** a user reads files of a private room inside such a frame
- **THEN** the trust of the recovery key, the opening of issued files and the entries for new files are as outside it

### Requirement: The list of recovery administrators is changed with the caller's password
The system SHALL let the portal owner and every recovery administrator add and remove people of the list, and SHALL send each change only after the caller typed the password of the own account in a dialog (Common:OrganizationKeyAdminsPasswordTitle), hashed as the sign-in form sends it. A refused password SHALL be answered with Common:OrganizationKeyPasswordRefused and SHALL leave the list as it was. The password SHALL be dropped after the answer.

#### Scenario: Recovery administrator adds a colleague
- **WHEN** a recovery administrator who is not the owner adds a DocSpace administrator and types the own password
- **THEN** the list read again names the colleague

#### Scenario: Recovery administrator removes a colleague
- **WHEN** a recovery administrator removes another listed administrator and types the own password
- **THEN** the list read again does not name that administrator

#### Scenario: Wrong password
- **WHEN** the server refuses the password
- **THEN** Common:OrganizationKeyPasswordRefused is shown at the field and the shown list is the stored one

#### Scenario: Attempts blocked
- **WHEN** the server answers that further attempts are blocked
- **THEN** Common:OrganizationKeyPasswordBlocked is shown and the shown list is the stored one

#### Scenario: Dialog closed
- **WHEN** the caller closes the dialog of the password
- **THEN** no request is sent and the list is unchanged

#### Scenario: Password not kept
- **WHEN** the change has ended or the dialog is closed
- **THEN** the page holds neither the password nor its hash

### Requirement: The list of recovery administrators holds four people besides the owner
The system SHALL offer no way to add a person while the list holds four people besides the portal owner, and SHALL say so with Common:OrganizationKeyAdminsLimitReached. A stored list that holds more SHALL be shown whole, and only a change that leaves four or fewer SHALL be offered.

#### Scenario: Fourth person added
- **WHEN** the list holds three people besides the owner and one is added
- **THEN** the list holds four, the action to add is unavailable and Common:OrganizationKeyAdminsLimitReached is shown

#### Scenario: Several people chosen at once
- **WHEN** the caller chooses more people than the list has room for
- **THEN** the selection is not sent, and the text names the limit

#### Scenario: Longer stored list
- **WHEN** the stored list names six people
- **THEN** all six are shown, the action to add is unavailable, and removing is offered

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
- **THEN** the action is not offered, and Common:OrganizationKeyRoomArchivedRefused says why

#### Scenario: Not confirmed
- **WHEN** the administrator closes the confirmation
- **THEN** no request is sent

#### Scenario: Addition in the history of the room
- **WHEN** a member of the room opens its history after the addition
- **THEN** the entry of the recovery administrator who added the person shows Common:RoomUserAddedByOrganization and the person, as the entry of an invitation shows the added user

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

### Requirement: A recovery administrator assigns an owner to a room whose owner is gone
The system SHALL offer the action Common:OrganizationKeyRoomAssignOwner only on a room, archived or not, whose owner is disabled or removed, for a person chosen among the active DocSpace admins and room admins, with a confirmation (Common:OrganizationKeyRoomAssignOwnerText). When the server refuses a person who is no member or lacks file keys, it SHALL say so and offer the action that adds the person as a member and hands over the keys.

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
- **WHEN** the owner of a room is an active user
- **THEN** the action is not offered

#### Scenario: Archived room whose owner is gone
- **WHEN** an archived room has an owner who is disabled or removed
- **THEN** the action is offered on it, and Common:OrganizationKeyRoomAddMember is not

#### Scenario: Users and guests are not offered as owners
- **WHEN** the administrator chooses the new owner
- **THEN** users of the user type and guests are not among the people offered

#### Scenario: Person without the keys
- **WHEN** the server refuses the person because they do not hold the keys of the files
- **THEN** Common:OrganizationKeyRoomAssignOwnerNeedsKeys is shown with the action that hands the keys to that member, and the owner is unchanged

#### Scenario: Order of the steps
- **WHEN** the administrator adds the person as a member, hands over the keys and assigns the owner again
- **THEN** the person becomes the owner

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

### Requirement: The result of the check names the bad entries and who wrote them
The system SHALL show at the end of a check the number of entries that open (Common:OrganizationKeyCheckWrapsGood), of entries that do not (Common:OrganizationKeyCheckWrapsBad), of files that could not be checked (Common:OrganizationKeyCheckWrapsUnchecked), and, for the bad ones, each user who wrote them with a count (Common:OrganizationKeyCheckWrapsAuthor). It SHALL show no name of a file.

#### Scenario: Bad entries of two authors
- **WHEN** a check found bad entries written by two users
- **THEN** each user is named with the number of bad entries they wrote

#### Scenario: Nothing bad
- **WHEN** a check found no bad entry
- **THEN** the counts are shown and no deletion is offered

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
