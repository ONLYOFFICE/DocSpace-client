# Spec Delta

## ADDED Requirements

### Requirement: Portal settings hold a tab for the organization key on a self-hosted portal
The system SHALL show a tab (Common:OrganizationKeyTab) in the Security category of the portal settings only on a self-hosted portal with the private rooms application on: to the portal owner always, and to a DocSpace administrator only while the files settings carry an active recovery key. Its address and its node of the settings tree SHALL follow the same rule; anybody else who opens the address SHALL be sent to the first tab of the category.

#### Scenario: Owner without a key
- **WHEN** the portal owner of a self-hosted portal without a recovery key opens the Security category
- **THEN** the tab is shown, with Common:OrganizationKeyDescription and the action Common:OrganizationKeyCreate

#### Scenario: SaaS portal
- **WHEN** anybody opens the Security category or the address of the tab on a SaaS portal
- **THEN** no tab is shown and the address leads to the first tab of the category

#### Scenario: Private rooms application off
- **WHEN** the private rooms application is off
- **THEN** no tab is shown to anybody

#### Scenario: Administrator without a key
- **WHEN** a DocSpace administrator who is not the owner opens the address of the tab on a portal without a recovery key
- **THEN** the first tab of the category is shown and no request names a recovery administrator

### Requirement: The organization key is created in three steps with the owner's password
The system SHALL let only the portal owner create the recovery key, in three steps of one panel: the 24 words with the fingerprint (Common:OrganizationKeyWordsTitle), some of the words typed back (Common:OrganizationKeyConfirmTitle), and the password of the owner's account (Common:OrganizationKeyPasswordTitle), sent hashed as the sign-in form sends it, with the public key. The panel SHALL keep the words through a refused password and drop them and the password after the registration.

#### Scenario: Key created
- **WHEN** the owner passes the three steps
- **THEN** Common:OrganizationKeyCreated is shown, and the tab shows the fingerprint of the new key

#### Scenario: Wrong word typed back
- **WHEN** a word typed back differs from the word shown
- **THEN** the third step is not offered

#### Scenario: Wrong password
- **WHEN** the server refuses the password as wrong
- **THEN** no key is registered, Common:OrganizationKeyPasswordWrong is shown at the field, and the same words can be registered with another password

#### Scenario: Page reloaded before the last step
- **WHEN** the page is reloaded before the registration
- **THEN** no key is registered and the creation starts with new words

#### Scenario: Step back
- **WHEN** the owner goes back from the second step
- **THEN** the same words are shown again

#### Scenario: Password not kept
- **WHEN** the registration has ended, or the panel is closed
- **THEN** the page holds neither the password nor its hash, and no storage of the browser ever held them

### Requirement: The tab shows the fingerprint and the recovery administrators
The system SHALL show, only on a portal with an active recovery key, the fingerprint of the key in the groups Keys management uses and the list of recovery administrators (Common:OrganizationKeyAdminsTitle) with the portal owner first and marked Common:OrganizationKeyAdminsOwner. Only the portal owner SHALL change the list, and only DocSpace administrators SHALL be offered for it. Common:OrganizationKeyAdminsText SHALL say that the list does not replace the words.

#### Scenario: Owner adds an administrator
- **WHEN** the owner adds a DocSpace administrator to the list and saves
- **THEN** the list read again names that administrator

#### Scenario: Owner cannot be removed
- **WHEN** the list is shown to the owner
- **THEN** the owner's row has no control to remove it

#### Scenario: Recovery administrator
- **WHEN** a recovery administrator who is not the owner opens the tab
- **THEN** the fingerprint and the list are shown with no control that changes the list or the key

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the tab
- **THEN** the fingerprint is shown, and the list is neither shown nor requested

#### Scenario: Before a key exists
- **WHEN** the owner opens the tab on a portal without a recovery key
- **THEN** no section of administrators is shown and the list is not requested

#### Scenario: A change of the list is announced
- **WHEN** `s:change-recovery-key-admins` arrives while the tab is open
- **THEN** the files settings and the shown list are read again, without a reload of the page

#### Scenario: Removed while the tab is open
- **WHEN** the owner removes a recovery administrator whose tab is open
- **THEN** that tab stops showing the list without a reload and shows no error

### Requirement: The secret can be checked in the tab
The system SHALL offer the action Common:OrganizationKeyCheckSecret to the portal owner and to recovery administrators: the 24 words typed into a dialog are compared with the published key in the browser, and the result is shown as Common:OrganizationKeyCheckMatch, Common:OrganizationKeyCheckOtherKey or the message of the recovery phrase input for words that are no phrase. The check SHALL send nothing and keep nothing.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are typed
- **THEN** Common:OrganizationKeyCheckMatch is shown

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is typed
- **THEN** Common:OrganizationKeyCheckOtherKey is shown

#### Scenario: No request
- **WHEN** any words are checked
- **THEN** no request is sent

### Requirement: A key without wraps is replaced from the tab
The system SHALL offer the action Common:OrganizationKeyReplace to the portal owner only, with the same three steps as the creation and the same refusal of the password. When the server refuses the replacement because files are prepared for recovery with the key, it SHALL show Common:OrganizationKeyReplaceRefused and keep the key.

#### Scenario: Replaced
- **WHEN** the owner passes the three steps while no file has an entry for the key
- **THEN** the tab shows the fingerprint of the new key

#### Scenario: Key with wraps
- **WHEN** the server answers that the key has wraps
- **THEN** Common:OrganizationKeyReplaceRefused is shown and the fingerprint is unchanged

#### Scenario: Wrong password at the replacement
- **WHEN** the server refuses the password as wrong
- **THEN** the key is unchanged, Common:OrganizationKeyPasswordWrong is shown, and the same words can be sent with another password

### Requirement: The tab offers no way to switch the key off
The system SHALL NOT offer, in the tab of the organization key, a way to switch the recovery key off, a summary of the coverage of files or a reminder to check the secret.

#### Scenario: Tab with an active key
- **WHEN** the owner opens the tab on a portal with an active key
- **THEN** its actions are the check of the secret, the replacement and the change of the list, and nothing else

### Requirement: A recovery administrator starts a recovery from the accounts list
The system SHALL add the entry Common:RestoreAccess to the menu of an active user in the accounts list only when the recovery key of the files settings is active and says that the caller is a recovery administrator, and never for the caller's own row. It SHALL NOT send a request to learn whether the caller is one.

#### Scenario: Recovery administrator
- **WHEN** a caller whom the files settings name a recovery administrator opens the menu of another active user
- **THEN** the entry is shown

#### Scenario: Administrator outside the list
- **WHEN** a DocSpace administrator whom the files settings do not name a recovery administrator opens the same menu
- **THEN** the entry is not shown

#### Scenario: No request
- **WHEN** any caller opens the accounts list, with or without a recovery key
- **THEN** no request names a recovery administrator

### Requirement: The recovery dialog shows the user's keys before the words
The system SHALL open a recovery with a step that lists the current keys of the user with their fingerprints and advises the administrator to compare one with the user (Common:RestoreAccessKeysText), without requiring it. A user who has no key or no file to return SHALL end the dialog at that step with Common:RestoreAccessNothing.

#### Scenario: User with a new key
- **WHEN** the dialog opens for a user who has set up a new key
- **THEN** the fingerprint of that key is shown in the groups Keys management uses

#### Scenario: Nothing to return
- **WHEN** the user has no file that needs access and has an entry for the recovery key
- **THEN** Common:RestoreAccessNothing is shown and the words are not asked for

### Requirement: The words of the organization key are typed once per recovery
The system SHALL ask for the 24 words once per recovery, in an input that counts the words and names a word that is no recovery word, as the input of the personal recovery phrase. Words that do not belong to the published key SHALL be answered with Common:RestoreAccessWrongWords and SHALL start nothing.

#### Scenario: Words of the key
- **WHEN** the words of the organization key are entered
- **THEN** the recovery starts and the words are not asked for again until it ends

#### Scenario: Words of another key
- **WHEN** a valid phrase of another key is entered
- **THEN** Common:RestoreAccessWrongWords is shown and no file is requested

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
- **THEN** Common:RestoreAccessDone names the files returned, Common:RestoreAccessLeft those that could not be, and the block is gone

#### Scenario: Started again
- **WHEN** the administrator opens the recovery of the same user after an interruption
- **THEN** the words are asked for again and the progress starts from the files still to return

### Requirement: An issued file on a device without a pin is settled in one dialog
The system SHALL raise the dialog Common:RecoveryKeyIssuedFileTitle in the client when a file key issued by the organization is read on a device that holds no pin of the recovery key and no record of the user settles it, with the fingerprint of the key of the settings, Common:RecoveryKeyIssuedFileText and the actions to trust or not. It SHALL NOT answer on the user's behalf.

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

### Requirement: Returned access is announced once
The system SHALL show in the client one notice (Common:RecoveryKeyAccessReturnedNotice) with the number of files, after it replaced entries issued by the organization by the user's own. A file SHALL NOT be counted in a second notice, on this device or on another. The client learns of returned access when a file opens with an issued entry: it SHALL NOT wait for an announcement of the server and SHALL NOT ask for one.

#### Scenario: Files returned and opened
- **WHEN** the user opens a room whose files were returned and their entries were replaced
- **THEN** one notice names their number

#### Scenario: Page opened again
- **WHEN** the user opens the same room again
- **THEN** no notice is shown

#### Scenario: Second recovery
- **WHEN** access is returned to the user again later
- **THEN** a notice names the files of that recovery

#### Scenario: Entries that could not be replaced
- **WHEN** the server let the user replace none of the issued entries that were opened
- **THEN** the files open and no notice is shown

#### Scenario: Recovery ends while the user's page is open
- **WHEN** an administrator returns access while the user has a private room open
- **THEN** nothing happens on the user's page until a file with an issued entry is read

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

## MODIFIED Requirements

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
