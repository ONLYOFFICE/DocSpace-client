# Interface texts about the organization recovery key: for legal approval

**Approved on 2026-12-24** (`design.md`, decision 12). The text below is the pack as it was asked;
the texts are the present ones. What changed since is under "Changed after the approval".

What is asked: answers to the **seven questions** below, and approval of the texts under
each. They are the 53 texts that need a legal judgement. The other 175 are at
the end for completeness: statements of fact and plain labels.

Every statement was checked on 2026-12-23 against the specification of the product by an AI
agent, and what it reported as wrong was checked again and corrected. A second agent then read
them with the eyes of a lawyer; what it proposed was checked against the code and is in the texts
below. That is preparation, not an approval.

## The feature in five sentences

Files in encrypted rooms are encrypted in the user's browser, and the server stores them only
encrypted. A company that runs its own portal may create an organization recovery key, which is
24 words kept by people it trusts. From then on whoever has these words, through the portal or
with a copy of its data, can open the files that were prepared for recovery. New files are
prepared without asking. The portal shows a notice once; the version embedded in another site
(SDK) prepares them without it. Files that existed before are prepared only by the browser of a
member who agreed. A portal without such a key shows none of these texts except the
first wording of question 1.

## Questions

### 1. Who can read the files

With a recovery key the product no longer calls the rooms "end-to-end encrypted". It says
"encrypted on your device" and names the holder of the recovery key among those who can read.
With or without a key, a member who may share files can make a link to a file, and whoever has
the link can read it. Both wordings say so.

- **(a) Leave the words "end-to-end encrypted" out and name the holder of the key.** Recommended,
  and what the texts do.
- (b) Also state that this is not end-to-end encryption.

The first text of each pair is shown without a recovery key, the second with one, and also while
a disabled key is not deleted yet: until then its words still open the files prepared before.

| Key | Place | Text |
|---|---|---|
| `DashboardE2eRoomsDescription` | Dashboard: encrypted rooms card | End-to-end encrypted rooms. Files are encrypted on your device before upload. The people you invite and people who have a link to the files can read them. |
| `DashboardE2eRoomsDescriptionWithRecoveryKey` | Dashboard: encrypted rooms card | Encrypted rooms. Files are encrypted on your device before upload. The people you invite, people who have a link to the files and whoever holds the recovery key of your organization can read them. |
| `EncryptedRoomsNoKeyDescription` | Private section, user without a key | Files in encrypted rooms are end-to-end encrypted. You, the room members and people who have a link to the files can open them. The server stores no key that opens them. |
| `EncryptedRoomsNoKeyDescriptionWithRecoveryKey` | Private section, user without a key | Files in encrypted rooms are encrypted on your device. You, the room members, people who have a link to the files and whoever holds the recovery key of your organization can open them. |
| `KeySetupIntro` | Key setup dialog | Encrypted rooms are end-to-end encrypted: your key encrypts files on your device, and the server stores them only encrypted. Setting it up takes two steps. |
| `KeySetupIntroWithRecoveryKey` | Key setup dialog | Files in encrypted rooms are encrypted on your device: your key encrypts them, and the server stores them only encrypted. The recovery key of your organization can open them too. Setting it up takes two steps. |
| `KeysManagementIntro` | Profile: Keys management intro | Your encryption key protects files in end-to-end encrypted rooms: the server stores them only encrypted. Your passphrase unlocks the key; your recovery phrase helps restore access if you forget it. |
| `KeysManagementIntroWithRecoveryKey` | Profile: Keys management intro | Your encryption key protects files in encrypted rooms: they are encrypted on your device, and the server stores them only encrypted. The recovery key of your organization can open them too. Your passphrase unlocks the key; your recovery phrase helps restore access if you forget it. |
| `PrivateRoomDescription` | Private room title tooltip | End-to-end encrypted: room members and people who have a link to the files can read them |
| `PrivateRoomDescriptionWithRecoveryKey` | Private room title tooltip | Encrypted on your device: room members, people who have a link to the files and whoever holds the recovery key of your organization can read them |
| `PrivateRoomDisclosureBody` | SDK disclosure banner | Encryption runs in your browser. Files are readable by the people you invite and by people who have a link to them. You rely on the code your workspace serves — lock your session when you are not using it. |
| `PrivateRoomDisclosureBodyWithRecoveryKey` | SDK disclosure banner | Files are encrypted on your device, in your browser. They are readable by the people you invite, by people who have a link to them and by whoever holds the recovery key of your organization. You rely on the code your workspace serves — lock your session when you are not using it. |
| `PrivateRoomDisclosureTitle` | SDK disclosure banner | Client-side end-to-end encryption |
| `PrivateRoomDisclosureTitleWithRecoveryKey` | SDK disclosure banner | Encrypted on your device, with an organization recovery key |
| `PrivateRoomEmptyTitle` | Empty private room | Files in this room are end-to-end encrypted |
| `PrivateRoomEmptyTitleWithRecoveryKey` | Empty private room | Files in this room are encrypted on your device; your organization holds a recovery key |
| `PrivateRoomPanelDescription` | Create room panel | A room for confidential files with end-to-end encryption: files are encrypted on your device. Room members and people who have a link to the files can read them. An encrypted room cannot be turned into a regular room. |
| `PrivateRoomPanelDescriptionWithRecoveryKey` | Create room panel | A room for confidential files, encrypted on your device. Room members, people who have a link to the files and whoever holds the recovery key of your organization can read them. An encrypted room cannot be turned into a regular room. |
| `PrivateRoomsListEmptyDescription` | Empty private rooms list | Encrypted rooms are end-to-end encrypted. Files are encrypted on your device before upload. The people you invite and people who have a link to the files can read them. |
| `PrivateRoomsListEmptyDescriptionWithRecoveryKey` | Empty private rooms list | Files in encrypted rooms are encrypted on your device before upload. The people you invite, people who have a link to the files and whoever holds the recovery key of your organization can read them. |
| `PrivateRoomsSectionNote` | Private section header note | Files here are end-to-end encrypted: room members and people who have a link to the files can read them. |
| `PrivateRoomsSectionNoteWithRecoveryKey` | Private section header note | Files here are encrypted on your device. Room members, people who have a link to the files and whoever holds the recovery key of your organization can read them. |

About the key itself:

| Key | Place | Text |
|---|---|---|
| `OrganizationKeyDescription` | Org key tab (portal settings, Security) | With an organization key, recovery administrators can return access to files prepared for recovery when a user loses their encryption key. Whoever holds the 24 words of this key can open those files. |
| `RecoveryKeyBlockText` | Keys management: recovery key block | Your organization can recover files of encrypted rooms with this key. Compare its fingerprint with the one your administrator gave you outside this site. |
| `RecoveryKeyBlockLimits` | Keys management: recovery key block | Whoever holds the 24 words of this key can open every file prepared for recovery, including earlier files if you or another member allowed it. Access returned through the workspace is recorded in the audit trail while the trail is on, but the record does not prevent it. Use of the words outside the workspace is not recorded. Disabling the key takes nothing back from those who have already opened a file with it. |

### 2. One member's consent for files that others share

An existing file is prepared when any one member who can open it, and may add files to the room,
allows recovery. The others are not asked.

- **(a) Keep this and say openly that other members may prepare shared files.** Recommended, and
  what the texts do: the question says it before the user answers.
- (b) Ask every member. That is a change of the product, not of the wording.

| Key | Place | Text |
|---|---|---|
| `RecoveryKeyChangedCoversExisting` | Dialog/block: recovery key changed | You allowed recovery of your existing files earlier. If you trust the new key, the files created before today will be prepared for recovery with it as well. |
| `RecoveryKeyCoverageAccept` | Dialog: allow recovery of existing files | Allow recovery |
| `RecoveryKeyCoverageAllowed` | Dialog: allow recovery of existing files | Existing files: recovery allowed |
| `RecoveryKeyCoverageDecline` | Dialog: allow recovery of existing files | Don't allow |
| `RecoveryKeyCoverageDeclinedHint` | Dialog: allow recovery of existing files | Your browser will not prepare your existing files for recovery. Other members may still prepare files you share with them, and files that are already prepared stay prepared. You can change this in your profile, under {{sectionName}}. |
| `RecoveryKeyCoverageDescription` | Dialog: allow recovery of existing files | Your organization uses a recovery key for encrypted rooms. If you allow it, your browser prepares the files that are already in your encrypted rooms, including files other members added, and whoever holds that key can then open them. If you do not allow it, other members may still prepare the files you share with them. Prepared files stay prepared, even if you change your answer later. |
| `RecoveryKeyCoverageNotAllowed` | Dialog: allow recovery of existing files | Existing files: you have not allowed recovery |
| `RecoveryKeyCoverageTitle` | Dialog: allow recovery of existing files | Allow recovery of existing files? |

### 3. Notice, not consent, for new files

Files added after the key is created are prepared without a question. The portal shows a notice
once. The version embedded in another site (SDK) shows none; the user gets the notice at the next
visit to the portal itself.

- **(a) A notice is enough.** Recommended: the organization runs the portal and decides on the key.
- (b) Ask for acceptance before the first file is prepared.

The dialog "Trust the organization key?" now says that new files can be opened by the holder of
the key. It is not a condition: they are prepared whatever the answer is.

Also: the administrator guide asks the organization to tell the people who work in embedded rooms
(SDK) before it creates the key. Is that enough without a notice there? The texts and the guide
assume that it is.

| Key | Place | Text |
|---|---|---|
| `RecoveryKeyFirstSeenNotice` | Recovery key notices, dates, fingerprint | Your organization uses a recovery key for encrypted rooms. Files you add from now on can also be opened by whoever holds that key. Key fingerprint: {{fingerprint}} |
| `RecoveryKeyChangedBarText` | Dialog/block: recovery key changed | The recovery key of your organization has changed. Your browser does not prepare new files for recovery until you review the change. |
| `RecoveryKeyChangedWarning` | Dialog/block: recovery key changed | Until you trust the new key, your browser does not prepare files for recovery with it. If you trust it, files you add while it is in use can also be opened by whoever holds it. |
| `RecoveryKeyIssuedFileTitle` | Dialog: trust key for a returned file | Trust the organization key? |
| `RecoveryKeyIssuedFileConfirmText` | Dialog: trust key for a returned file | Your organization returned access to files for you with its recovery key. You have not confirmed that key on this device yet. Compare the fingerprint with the one your administrator gave you outside this site. Files you add while this key is in use can also be opened by whoever holds it. |
| `RecoveryKeyIssuedFileAccept` | Dialog: trust key for a returned file | Trust key |

### 4. What the audit trail records

Actions through the portal are recorded. Use of the words outside it, with a copy of the data,
is not.

- **(a) Keep the statements, limited to the portal and to the time the trail is on.** Recommended,
  and what the texts do: the trail can be switched off in the settings of the server.
- (b) Say nothing about the audit trail.

| Key | Place | Text |
|---|---|---|
| `OrganizationKeyAdminsRightsText` | Org key tab: administrators list | Each recovery administrator can create, replace and disable the organization key, carry files over to a new key, change this list, return access to a user, add a member to any encrypted room, assign its owner and check the files prepared for recovery. Changes of the key and of this list need their own password, and opening files for others needs the 24 words. Only the workspace owner can enable the key again or delete the stored keys of a former or disabled key. These actions are written to the audit trail while it is on. The list does not replace the words: keep them with people you trust. |
| `OrganizationKeyCheckWrapsText` | Org key tab: prepared files check | Enter the 24 words to check, room by room, the stored keys of the prepared files against the names in the file headers. The content of the files is not checked. Nothing is deleted without your password. Reading the stored keys and the file headers is recorded in the audit trail while it is on. |

### 5. Deletion, and what it does not reach

Deleting stored keys removes them from the portal. Copies of its database made earlier still hold
them.

- (a) Say this in the administrator guide only.
- **(b) Say it in the dialogs of disabling, deleting and changing the key too.** Recommended,
  and what the texts do: the decision cannot be undone and is made there.

| Key | Place | Text |
|---|---|---|
| `OrganizationKeyDisableText` | Org key tab: disable dialog / disabled state | New files will no longer be prepared for recovery, and access cannot be returned while the key is disabled. On {{date}} the stored keys will be deleted. Copies of the database made before that still contain them. Only the owner can enable the key again. |
| `OrganizationKeyDisableLimits` | Org key tab: disable dialog / disabled state | Files that somebody has already opened with this key stay readable to them: disabling the key does not change the keys of the files. |
| `OrganizationKeyDeleteNowText` | Org key tab (portal settings, Security) | The stored keys of all files prepared for recovery will be deleted from the workspace. Copies of the database made earlier still contain them. This cannot be undone. If a user has not opened a returned file yet, or cannot add files to its room, the file will open only on devices that already trust this key. |
| `OrganizationKeyFormerDeleteText` | Org key tab: delete former keys dialog | The stored keys made with the former key will be deleted from the workspace, and the change of the key will be finished. Copies of the database made earlier still contain them, and the former words open them. This cannot be undone. |
| `OrganizationKeyFormerDeleteLeft` | Org key tab: delete former keys dialog | Files prepared with the former key only: {{count}}. They will no longer be prepared for recovery. |
| `OrganizationKeyCheckWrapsDeleteText` | Org key tab: prepared files check | Stored keys to delete: {{count}}. Their files stay unprepared for recovery until a member who can open them, can add files to the room and allowed recovery of existing files opens the workspace and unlocks their key. This cannot be undone. |
| `OrganizationKeyReplaceText` | Org key tab: replace key panel | You will get 24 new words. Files that are already prepared stay with the former key until you carry them over to the new one; then the owner deletes the former stored keys. Users who have already seen the present key will be asked to review the new one. |
| `OrganizationKeyReplaceExposedText` | Org key tab: replace key panel | If a user has not opened a returned file yet, or cannot add files to its room, the file stays closed until you return access again. The files keep their keys, so whoever has already opened them with these words can still do so. Carry the files over and delete the former stored keys soon. Copies of the database made earlier still contain them, and the former words open them. This choice cannot be taken back. |

### 6. Recovery is not guaranteed

The texts say that an administrator "may be able to" return access. The check compares each stored
key with the name in the header of the file, not with its content, and calls the good ones "files
whose stored key passed the check".

- **(a) The wording is careful enough.** Recommended.
- (b) Add that recovery is not guaranteed.

| Key | Place | Text |
|---|---|---|
| `OrganizationKeyCheckWrapsGood` | Org key tab: prepared files check | Files whose stored key passed the check: {{count}} |
| `OrganizationKeyBackupText` | Org key tab (portal settings, Security) | A workspace backup does not contain the keys of encrypted files. After a restore from it, nobody can open the encrypted files that existed before, and access can be returned only for files added after the restore. |

### 7. Statements an administrator confirms

Before an action the administrator states that they compared a fingerprint with the user, or that
they have no reason to think that the words are known to others. The product cannot check either,
and the comparison is not recorded.

- **(a) The administrator confirms what they can know: that the fingerprints, compared outside the
  portal, are the same, and that they have no reason to doubt the words.** Recommended, and what
  the texts do.
- (b) Also name the responsibility of the administrator.

| Key | Place | Text |
|---|---|---|
| `RestoreAccessFingerprintCompared` | Accounts: restore access dialog | I compared the fingerprint with the user outside this workspace, and it is the same |
| `OrganizationKeyReplaceOrdinary` | Org key tab: replace key panel | Ordinary change: I have no reason to think that the present words are known to anyone who should not know them |

## Corrected on 2026-12-23 and 2026-12-24, before this approval

These texts were not exact about what the product does.

| Key | Before | Now |
|---|---|---|
| RecoveryKeyCoverageNotAllowed | Existing files: recovery not allowed | Existing files: you have not allowed recovery |
| RecoveryKeyCoverageDeclinedHint | Your existing files stay as they are. You can change this in your profile, under {{sectionName}}. | Your browser will not prepare your existing files for recovery. Other members may still prepare files you share with them, and files that are already prepared stay prepared. You can change this in your profile, under {{sectionName}}. |
| OrganizationKeyDeleteNowText | The stored keys of all files prepared for recovery will be deleted. This cannot be undone. Files returned to users earlier open only on devices that already trust this key. | The stored keys of all files prepared for recovery will be deleted from the workspace. Copies of the database made earlier still contain them. This cannot be undone. If a user has not opened a returned file yet, or cannot add files to its room, the file will open only on devices that already trust this key. |
| OrganizationKeyReplaceExposedText | Files that were returned to users with the present key stay closed until you return them again. The files keep their keys, so whoever has already opened them with these words can still do so. Carry the files over and delete the former stored keys soon. This choice cannot be taken back. | If a user has not opened a returned file yet, or cannot add files to its room, the file stays closed until you return access again. The files keep their keys, so whoever has already opened them with these words can still do so. Carry the files over and delete the former stored keys soon. Copies of the database made earlier still contain them, and the former words open them. This choice cannot be taken back. |
| OrganizationKeyAdminsRightsText | Recovery administrators hold the 24 words. Each of them can create, replace and disable the organization key, carry files over to a new key, change this list, return access to a user, add a member to any encrypted room, assign its owner and check the files prepared for recovery. Changes of the key and of this list need their own password, and opening files for others needs the 24 words. Only the portal owner can enable the key again or delete the stored keys of a former or disabled key. These actions are written to the audit trail. The list does not replace the words: keep them with people you trust. | Each recovery administrator can create, replace and disable the organization key, carry files over to a new key, change this list, return access to a user, add a member to any encrypted room, assign its owner and check the files prepared for recovery. Changes of the key and of this list need their own password, and opening files for others needs the 24 words. Only the workspace owner can enable the key again or delete the stored keys of a former or disabled key. These actions are written to the audit trail while it is on. The list does not replace the words: keep them with people you trust. |
| OrganizationKeyCarryOverLost | If the former words are lost, members have to open the portal and trust the new key: their browsers prepare the files again. Archived rooms have to be restored first. | If the former words are lost, members have to open the workspace, unlock their key and trust the new organization key: the browsers of those who allowed recovery of existing files prepare the files again. Archived rooms have to be restored first. |
| OrganizationKeyCheckWrapsDeleteText | The stored keys of {{count}} files will be deleted. These files stay unprepared for recovery until a member who can open them and allows their recovery opens the room. This cannot be undone. | Stored keys to delete: {{count}}. Their files stay unprepared for recovery until a member who can open them, can add files to the room and allowed recovery of existing files opens the workspace and unlocks their key. This cannot be undone. |
| OrganizationKeyCoverOthers | The files of these rooms are prepared when one of their members opens the portal. | The files of these rooms are prepared when a member who can add files there and allowed recovery of existing files opens the workspace and unlocks their key. |
| RecoveryKeyChangedWarning | Until you trust the new key, your files are not prepared for recovery with it. | Until you trust the new key, your browser does not prepare files for recovery with it. If you trust it, files you add while it is in use can also be opened by whoever holds it. |
| RecoveryKeyChangedBarText | The recovery key of your organization has changed. New files are not prepared for recovery until you review the change. | The recovery key of your organization has changed. Your browser does not prepare new files for recovery until you review the change. |
| OrganizationKeyReplaceText | You will get 24 new words. Files that are already prepared stay with the former key until you carry them over to the new one; then the owner deletes the former stored keys. Every user will be asked to review the new key. | You will get 24 new words. Files that are already prepared stay with the former key until you carry them over to the new one; then the owner deletes the former stored keys. Users who have already seen the present key will be asked to review the new one. |
| OrganizationKeyBackupText | After the portal is restored from a backup, access can be returned only for files added after the restore. | A workspace backup does not contain the keys of encrypted files. After a restore from it, nobody can open the encrypted files that existed before, and access can be returned only for files added after the restore. |
| DashboardE2eRoomsDescriptionWithRecoveryKey | Encrypted rooms. Files are encrypted on your device before upload. The people you invite can read them, and so can whoever holds the recovery key of your organization. | Encrypted rooms. Files are encrypted on your device before upload. The people you invite, people who have a link to the files and whoever holds the recovery key of your organization can read them. |
| EncryptedRoomsNoKeyDescriptionWithRecoveryKey | Files in encrypted rooms are encrypted on your device. You and the room members can open them, and so can whoever holds the recovery key of your organization. | Files in encrypted rooms are encrypted on your device. You, the room members, people who have a link to the files and whoever holds the recovery key of your organization can open them. |
| PrivateRoomDescriptionWithRecoveryKey | Encrypted on your device: room members and the holder of your organization's recovery key can read the files | Encrypted on your device: room members, people who have a link to the files and whoever holds the recovery key of your organization can read them |
| PrivateRoomDisclosureBodyWithRecoveryKey | Files are encrypted on your device, in your browser. They are readable by the people you invite and by whoever holds the recovery key of your organization. You rely on the code your workspace serves — lock your session when you are not using it. | Files are encrypted on your device, in your browser. They are readable by the people you invite, by people who have a link to them and by whoever holds the recovery key of your organization. You rely on the code your workspace serves — lock your session when you are not using it. |
| PrivateRoomPanelDescriptionWithRecoveryKey | A room for confidential files, encrypted on your device. Room members can read them, and so can whoever holds the recovery key of your organization. An encrypted room cannot be turned into a regular room. | A room for confidential files, encrypted on your device. Room members, people who have a link to the files and whoever holds the recovery key of your organization can read them. An encrypted room cannot be turned into a regular room. |
| PrivateRoomsListEmptyDescriptionWithRecoveryKey | Files in encrypted rooms are encrypted on your device before upload. The people you invite can read them, and so can whoever holds the recovery key of your organization. | Files in encrypted rooms are encrypted on your device before upload. The people you invite, people who have a link to the files and whoever holds the recovery key of your organization can read them. |
| PrivateRoomsSectionNoteWithRecoveryKey | Files here are encrypted on your device: room members and the holder of your organization's recovery key can read them. | Files here are encrypted on your device. Room members, people who have a link to the files and whoever holds the recovery key of your organization can read them. |
| RecoveryKeyCoverageTitle | Allow recovery of your files? | Allow recovery of existing files? |
| RecoveryKeyCoverageDecline | Not now | Don't allow |
| RecoveryKeyCoverageDescription | Your organization uses a recovery key for encrypted rooms. If you allow it, the files that are already in your encrypted rooms, including those created before today, can be opened by whoever holds that key. | Your organization uses a recovery key for encrypted rooms. If you allow it, your browser prepares the files that are already in your encrypted rooms, including files other members added, and whoever holds that key can then open them. If you do not allow it, other members may still prepare the files you share with them. Prepared files stay prepared, even if you change your answer later. |
| RecoveryKeyBlockLimits | Whoever holds the 24 words of this key can open every file prepared for recovery, including earlier files if you or another member allowed it. Access returned through the portal is recorded in the audit trail, but the record does not prevent it. Disabling the key takes nothing back from those who have already opened a file with it. | Whoever holds the 24 words of this key can open every file prepared for recovery, including earlier files if you or another member allowed it. Access returned through the workspace is recorded in the audit trail while the trail is on, but the record does not prevent it. Use of the words outside the workspace is not recorded. Disabling the key takes nothing back from those who have already opened a file with it. |
| RecoveryKeyIssuedFileConfirmText | Your organization returned access to files for you with its recovery key. You have not confirmed that key on this device yet. Compare the fingerprint with the one your administrator gave you outside this site. | Your organization returned access to files for you with its recovery key. You have not confirmed that key on this device yet. Compare the fingerprint with the one your administrator gave you outside this site. Files you add while this key is in use can also be opened by whoever holds it. |
| OrganizationKeyCheckWrapsText | Enter the 24 words to check, room by room, that the prepared files open with the organization key. Nothing is deleted without your password. Reading the stored keys and the file headers is recorded in the audit trail. | Enter the 24 words to check, room by room, the stored keys of the prepared files against the names in the file headers. The content of the files is not checked. Nothing is deleted without your password. Reading the stored keys and the file headers is recorded in the audit trail while it is on. |
| OrganizationKeyCheckWrapsGood | Files that can be recovered: {{count}} | Files whose stored key passed the check: {{count}} |
| OrganizationKeyDisableText | New files will no longer be prepared for recovery, and access cannot be returned while the key is disabled. On {{date}} the stored keys will be deleted. Only the owner can enable the key again. | New files will no longer be prepared for recovery, and access cannot be returned while the key is disabled. On {{date}} the stored keys will be deleted. Copies of the database made before that still contain them. Only the owner can enable the key again. |
| OrganizationKeyFormerDeleteText | The stored keys made with the former key will be deleted, and the change of the key will be finished. This cannot be undone. | The stored keys made with the former key will be deleted from the workspace, and the change of the key will be finished. Copies of the database made earlier still contain them, and the former words open them. This cannot be undone. |
| OrganizationKeyDescription | With an organization key, recovery administrators can return access to files of encrypted rooms to a user who lost their encryption key. Whoever holds the 24 words of this key can open those files. | With an organization key, recovery administrators can return access to files prepared for recovery when a user loses their encryption key. Whoever holds the 24 words of this key can open those files. |
| OrganizationKeyRoomsText | Encrypted rooms of this portal and how many of their files can be recovered. You can add a member to a room and hand them the keys of those files. | Encrypted rooms of this workspace and how many of their files are prepared for recovery. You can add a member to a room and hand them the keys of those files. |
| RestoreAccessFingerprintCompared | I compared the fingerprint with the user | I compared the fingerprint with the user outside this workspace, and it is the same |
| OrganizationKeyReplaceOrdinary | Ordinary change: nobody else knows the present words | Ordinary change: I have no reason to think that the present words are known to anyone who should not know them |
| DashboardE2eRoomsDescription | End-to-end encrypted rooms. Files are encrypted on your device before upload and only the people you invite can read them. | End-to-end encrypted rooms. Files are encrypted on your device before upload. The people you invite and people who have a link to the files can read them. |
| EncryptedRoomsNoKeyDescription | Files in encrypted rooms are end-to-end encrypted. Only you and the room members can open them. Administrators outside the room cannot. | Files in encrypted rooms are end-to-end encrypted. You, the room members and people who have a link to the files can open them. The server stores no key that opens them. |
| PrivateRoomDescription | End-to-end encrypted: only room members can read the files | End-to-end encrypted: room members and people who have a link to the files can read them |
| PrivateRoomDisclosureBody | Encryption runs entirely in your browser, so files are readable only by the people you invite. You rely on the code your workspace serves — lock your session when you are not using it. | Encryption runs in your browser. Files are readable by the people you invite and by people who have a link to them. You rely on the code your workspace serves — lock your session when you are not using it. |
| PrivateRoomPanelDescription | A room for confidential files with end-to-end encryption: files are encrypted on your device, and only room members can read them. An encrypted room cannot be turned into a regular room. | A room for confidential files with end-to-end encryption: files are encrypted on your device. Room members and people who have a link to the files can read them. An encrypted room cannot be turned into a regular room. |
| PrivateRoomsListEmptyDescription | Encrypted rooms are end-to-end encrypted. Files are encrypted on your device before upload and only the people you invite can read them. | Encrypted rooms are end-to-end encrypted. Files are encrypted on your device before upload. The people you invite and people who have a link to the files can read them. |
| PrivateRoomsSectionNote | Files here are end-to-end encrypted: only room members can read them. | Files here are end-to-end encrypted: room members and people who have a link to the files can read them. |

## Changed after the approval

Four new texts and two reworded ones. None of them is under the seven questions. The lawyer
approved the last one, which belongs to the dialog that disables a user and is shown on every
portal. The five in the table were accepted by the plan owner on 2026-12-25 without a new reading
by the lawyer: they say whose password confirms an action and what became of the time of a check,
and were compared with the code.

| Key | Before | Now |
|---|---|---|
| OrganizationKeyNoPassword | New | Changes of the key and of the list of recovery administrators need the password of a workspace account. If you have none because you sign in through your organization, ask a recovery administrator who has one to make them. If there is nobody, the workspace needs an owner who has a password. |
| OrganizationKeyCheckWrapsDamagedFound | New | The time of the last full check is not changed, because damaged keys were found. Delete them, and it will be updated. |
| OrganizationKeyCheckWrapsTimeNotSaved | New | The check is complete, but its time could not be saved. Start the check again within 24 hours: rooms that were already read are not read again. |
| OrganizationKeyPasswordRefused | The password was not accepted, and nothing was changed. If you sign in through your organization, set a password in your profile first. | The password was not accepted, and nothing was changed. Use the password of your workspace account, not the one you sign in with through your organization. |
| OrganizationKeyPasswordWrong | The password was not accepted. Your words are kept: try again. If you sign in through your organization, set a password in your profile first. | The password was not accepted. Your words are kept: try again. Use the password of your workspace account, not the one you sign in with through your organization. |

`ChangeUserStatusDialog:DisableUserFileKeys`, new, after "If you Disable this user, they won't be
able to log in to the workspace, while their documents and data will remain intact.": "The keys to
files in encrypted rooms are the exception: they will be deleted, and files that nobody else can
open may be lost for good."

For notice only: "portal" became "workspace", the word the rest of the product uses, in 15 texts,
some of them under the questions. The meaning is the same.

## Statements of fact (85)

Checked against the specification. Reading them is optional.

| Key | Place | Text |
|---|---|---|
| `EncryptedFileIssuedUnconfirmedHint` | editor page of an encrypted file | Your organization returned your access to it with its recovery key, which you have not confirmed on this device yet. Open the room of this file, confirm the key when you are asked, then open the file again. |
| `OrganizationKeyNoPassword` | Org key tab (portal settings, Security) | Changes of the key and of the list of recovery administrators need the password of a workspace account. If you have none because you sign in through your organization, ask a recovery administrator who has one to make them. If there is nobody, the workspace needs an owner who has a password. |
| `OrganizationKeyRunStopped` | Org key tab: prepared files check, carrying files over | Stopped before the last room. The numbers cover only what was done before that. |
| `OrganizationKeyFormerDeleteUncheckedFiles` | Org key tab: delete former keys dialog | Prepared files not checked yet: {{count}}. Check the prepared files before you delete the former stored keys. |
| `RecoveryKeyChangedReturned` | Dialog/block: recovery key changed | Your organization already replaced this key before. This device last saw it: {{date}} |
| `RecoveryKeyWithdrawnText` | Block in an encrypted room, Keys management: key not accepted | Your organization already replaced this recovery key because its 24 words may be known to others. Your browser does not accept it and does not prepare files for recovery with it. Ask your administrator to replace the key. |
| `DeleteKeyAffectedRooms` | Keys management: delete key dialog | You will no longer be able to open the files of these encrypted rooms: {{rooms}} |
| `DeleteKeyAffectedRoomsWithRecoveryKey` | Keys management: delete key dialog | You will no longer be able to open the files of these encrypted rooms: {{rooms}}. An administrator of your organization may be able to return your access. |
| `DeleteKeyWarning` | Keys management: delete key dialog | Warning: Deleting this encryption key will make files encrypted with this key inaccessible. Make sure you have a backup before deleting. Are you sure you want to continue? |
| `DeleteKeyWarningWithRecoveryKey` | Keys management: delete key dialog | Warning: Deleting this encryption key will make files encrypted with this key inaccessible to you. An administrator of your organization may be able to return your access. Are you sure you want to continue? |
| `EncryptedFileKeyReplaced` | Error on opening a file | This file was encrypted for an encryption key you no longer have. Your current key cannot open it. |
| `EncryptedFileKeyReplacedWithRecoveryKey` | Error on opening a file | This file was encrypted for an encryption key you no longer have. An administrator of your organization may be able to return your access to it. |
| `GhostStateDetected` | Toast: key cannot open files | Your encryption key on this device cannot open some files. Other members may have changed their keys, or your key may be out of sync. <0>Open encryption settings</0> to re-verify or reset. |
| `GhostStateDetectedWithRecoveryKey` | Toast: key cannot open files | Your encryption key on this device cannot open some files. Other members may have changed their keys, or your key may be out of sync. <0>Open encryption settings</0> to re-verify. An administrator of your organization may also be able to return your access. |
| `KeySetupNotStored` | Key setup dialog | Neither your passphrase nor your recovery phrase is stored on the server. Nobody, administrators included, can restore them for you. |
| `KeySetupNotStoredWithRecoveryKey` | Key setup dialog | Neither your passphrase nor your recovery phrase is stored on the server, and nobody can restore them for you. If you lose both, an administrator may be able to return your access to files with the recovery key of your organization. |
| `KeySetupPassphraseWarningText` | Key setup dialog | We can't restore your passphrase. Without it, you'll need your recovery phrase. |
| `KeySetupPassphraseWarningTextWithRecoveryKey` | Key setup dialog | We can't restore your passphrase. Without it, you'll need your recovery phrase. If you lose both, an administrator of your organization may be able to return your access. |
| `OrganizationKeyAdminsBeforeKey` | Org key tab: administrators list | No organization key exists yet. Anyone in this list can create it. |
| `OrganizationKeyAdminsLimitReached` | Org key tab: administrators list | The list holds up to {{count}} people besides the owner. Remove somebody to add another person. |
| `OrganizationKeyAdminsOwnerFixed` | Org key tab: administrators list | Workspace owner. Always a recovery administrator and cannot be removed. |
| `OrganizationKeyBeingDeleted` | Org key tab (portal settings, Security) | The deletion date has come. The stored keys are being deleted. You can create a new key when it is done. |
| `OrganizationKeyCarryOverLost` | Org key tab: carry-over dialog | If the former words are lost, members have to open the workspace, unlock their key and trust the new organization key: the browsers of those who allowed recovery of existing files prepare the files again. Archived rooms have to be restored first. |
| `OrganizationKeyCarryOverNewWords` | Org key tab: carry-over dialog | Enter the 24 words of the new key. They are only compared with the key of this workspace. |
| `OrganizationKeyChangeBlocks` | Org key tab: unfinished change block | Until the change is finished, the key cannot be disabled or changed again. |
| `OrganizationKeyChangeDeleteAdvice` | Org key tab: unfinished change block | No files depend on the former key any more. Check the prepared files, then delete the stored keys of the former key. |
| `OrganizationKeyChangeLeft` | Org key tab: unfinished change block | Files prepared with the former key only: {{count}} |
| `OrganizationKeyChangeOwnerDeletes` | Org key tab: unfinished change block | Only the owner can delete the stored keys of the former key. |
| `OrganizationKeyChangeText` | Org key tab: unfinished change block | The key was changed on {{date}}. Former key fingerprint: |
| `OrganizationKeyCheckSecretText` | Org key tab: secret check | Enter the 24 words to check that they belong to this key. The words are not sent to the server. |
| `OrganizationKeyCheckWrapsDamagedFound` | Org key tab: prepared files check | The time of the last full check is not changed, because damaged keys were found. Delete them, and it will be updated. |
| `OrganizationKeyCheckWrapsDeleted` | Org key tab: prepared files check | Stored keys deleted: {{count}} |
| `OrganizationKeyCheckWrapsIncomplete` | Org key tab: prepared files check | Some rooms could not be read, so this check is not complete. The time of the last full check is not changed. |
| `OrganizationKeyCheckWrapsInterrupted` | Org key tab: prepared files check | The last check was interrupted. Enter the 24 words to go on from where it stopped. |
| `OrganizationKeyCheckWrapsTimeNotSaved` | Org key tab: prepared files check | The check is complete, but its time could not be saved. Start the check again within 24 hours: rooms that were already read are not read again. |
| `OrganizationKeyCoverOthers` | Org key tab: coverage block | The files of these rooms are prepared when a member who can add files there and allowed recovery of existing files opens the workspace and unlocks their key. |
| `OrganizationKeyDisabledOwnerDecides` | Org key tab: disable dialog / disabled state | Only the owner can enable the key again or delete it now. |
| `OrganizationKeyDisabledText` | Org key tab: disable dialog / disabled state | Disabled by {{name}} on {{date}}. The stored keys will be deleted on {{deleteDate}}. |
| `OrganizationKeyEnableText` | Org key tab (portal settings, Security) | New files will be prepared for recovery again, and the stored keys will not be deleted. |
| `OrganizationKeyFormerDeleteUnchecked` | Org key tab: delete former keys dialog | The files prepared with the new key have not been checked since the change. |
| `OrganizationKeyIssuedClosedText` | Org key tab: returned files section | Some of these files may be closed. Return access again so that they open. |
| `OrganizationKeyIssuedText` | Org key tab: returned files section | These files open on the devices where the user trusted the former key. Return access again so that they open on new devices too. |
| `OrganizationKeyRoomAddMemberText` | Org key tab: private rooms list and dialogs | {{userName}} joins the room {{roomTitle}}. The acting owner of the room gets an email unless that is you, and the room history gets an entry. |
| `OrganizationKeyRoomAssignOwnerActingSelfText` | Org key tab: private rooms list and dialogs | You will become a room manager. |
| `OrganizationKeyRoomAssignOwnerActingText` | Org key tab: private rooms list and dialogs | {{owner}} will become a room manager and will get an email. |
| `OrganizationKeyRoomAssignOwnerFormerKey` | Org key tab: private rooms list and dialogs | {{userName}} does not yet hold the keys of every file of this room. Some of its files are prepared with the former key only: carry the files over first, then hand over the keys. |
| `OrganizationKeyRoomAssignOwnerNeedsKeys` | Org key tab: private rooms list and dialogs | {{userName}} does not yet hold the keys of every file of this room prepared for recovery. Hand over the keys first. |
| `OrganizationKeyRoomAssignOwnerText` | Org key tab: private rooms list and dialogs | {{userName}} will become the owner of the room {{roomTitle}}. The room history gets an entry. |
| `OrganizationKeyRoomHandOutLeft` | Org key tab: private rooms list and dialogs | Files not prepared for recovery, which stay closed to this member: {{count}} |
| `OrganizationKeyRoomHandOutText` | Org key tab: private rooms list and dialogs | Hand {{userName}} the keys of the files of {{roomTitle}} that were prepared for recovery. |
| `OrganizationKeyRoomsText` | Org key tab: private rooms list and dialogs | Encrypted rooms of this workspace and how many of their files are prepared for recovery. You can add a member to a room and hand them the keys of those files. |
| `OrganizationKeyWordsText` | Org key tab (portal settings, Security) | These words are the organization key. They are shown only now and are not stored anywhere. If you reload or close this page before the last step, a new key has to be created. |
| `PrivateRoomReplacedKeyBarTextWithRecoveryKey` | Private room: replaced-key notice | Files here encrypted for an encryption key you no longer have: {{count}}. An administrator of your organization may be able to return your access to them. |
| `PrivateRoomReplacedKeyBarTitle` | Private room: replaced-key notice | Some files cannot be opened |
| `PrivateRoomReplacedKeyBarTitleWithRecoveryKey` | Private room: replaced-key notice | An administrator may be able to return your access to some files |
| `RecoveryKeyAccessReturnedNotice` | Recovery key notices, dates, fingerprint | Your organization returned your access to files: {{count}} |
| `RecoveryKeyBlockTitle` | Keys management: recovery key block | Organization recovery key |
| `RecoveryKeyChangedDescription` | Dialog/block: recovery key changed | The recovery key of your organization is not the one you saw before. This happens when the key is replaced, but it can also mean that someone else is trying to get access to your files. |
| `RecoveryKeyChangedVerify` | Dialog/block: recovery key changed | Compare the new fingerprint with the one your administrator gave you outside this site before you trust it. |
| `RecoveryKeyCompareOnNewDevice` | Recovery key notices, dates, fingerprint | On a new device, compare the fingerprint and the date with your administrator outside this site. |
| `RecoveryKeyCoverageVerifyHint` | Dialog: allow recovery of existing files | Before you allow it, compare this fingerprint with the one your administrator gave you outside this site. |
| `RecoveryKitWhatText` | Printed recovery kit | This {{wordCount}}-word phrase is the only way to restore access to your encrypted files if you forget your passphrase. {{organizationName}} {{productName}} cannot recover it for you. |
| `RecoveryKitWhatTextWithRecoveryKey` | Printed recovery kit | This {{wordCount}}-word phrase restores access to your encrypted files if you forget your passphrase. {{organizationName}} {{productName}} cannot recover it for you. Without it, only an administrator of your organization may be able to return your access, with the recovery key of the organization. |
| `RecoveryPhraseHint` | Recovery phrase step | If you forget your passphrase, these 24 words are the only way to get back into your encrypted files. Write them down in order, or download them, and keep them somewhere safe and offline. |
| `RecoveryPhraseHintWithRecoveryKey` | Recovery phrase step | If you forget your passphrase, these 24 words get you back into your encrypted files on your own. Write them down in order, or download them, and keep them somewhere safe and offline. Without them, only an administrator of your organization may be able to return your access. |
| `RecoveryPhraseWarning` | Recovery phrase step | Anyone with this phrase can decrypt your files. Never share it. We cannot recover it for you. |
| `RecoveryPhraseWarningText` | Recovery phrase step | Never share it. We can't recover it for you. |
| `RecoveryPhraseWarningTextWithRecoveryKey` | Recovery phrase step | Never share it. We can't recover it for you; without it, an administrator of your organization may be able to return your access. |
| `RecoveryPhraseWarningWithRecoveryKey` | Recovery phrase step | Anyone with this phrase can decrypt your files. Never share it. We cannot recover it for you; without it, an administrator of your organization may be able to return your access. |
| `RequestAccessAgainRefused` | File menu/dialog: request access again | Your stored key for this file was not removed: neither another user nor the organization key could give you access to the file again. |
| `RequestAccessAgainText` | File menu/dialog: request access again | First check whether another device of yours opens this file. Your stored key for the file will be removed, and until somebody gives you access again, the file will open on none of your devices. |
| `ResetEncryptionKeysHint` | Keys management: reset all keys | Use this only if you've lost both your passphrase and your recovery phrase. You'll permanently lose access to all files encrypted with this key, on all devices. |
| `ResetEncryptionKeysHintWithRecoveryKey` | Keys management: reset all keys | Use this only if you've lost both your passphrase and your recovery phrase. You'll lose access to all files encrypted with this key, on all devices. An administrator of your organization may be able to return it. |
| `ResetEncryptionKeysWarning` | Keys management: reset all keys | This removes every encryption key registered to your account. You will lose access to all existing encrypted files. Room owners can share files with your new key again, but anything that is not shared again cannot be recovered. This action affects every device you are signed in on, not just this one. |
| `ResetEncryptionKeysWarningWithRecoveryKey` | Keys management: reset all keys | This removes every encryption key registered to your account. You will lose access to all existing encrypted files. Room owners can share files with your new key again, and an administrator may be able to return access to files prepared for recovery with the recovery key of your organization. This action affects every device you are signed in on, not just this one. |
| `RestoreAccessDescription` | Accounts: restore access dialog | Return access to the files of encrypted rooms to {{userName}}, who has set up a new encryption key. |
| `RestoreAccessFormerKey` | Accounts: restore access dialog | Some of them may be prepared with the former organization key only. Carry the files over in the settings of the organization key first. |
| `RestoreAccessKeyInMemory` | Accounts: restore access dialog | The organization key is in memory on this page. |
| `RestoreAccessKeyText` | Accounts: restore access dialog | The files will be encrypted for this key of the user. Ask the user for the fingerprint shown in their profile, outside this site, and compare it with this one. |
| `RestoreAccessNotPrepared` | Accounts: restore access dialog | Files not prepared for recovery, which cannot be returned: {{count}} |
| `RestoreAccessUnchecked` | Accounts: restore access dialog | Files returned without a check: {{count}} |
| `RestoreAccessWordsText` | Accounts: restore access dialog | Enter the 24 words of the organization key. They stay on this page until the recovery ends or you stop it. |
| `RoomUserAddedByOrganization` | Room history entry | Users added by a recovery administrator. |
| `UnusedEncryptionKeysNotice` | Keys management: unused keys | {{count}} more encryption key(s) are stored for your account but not used. Files shared only with them cannot be opened. |
| `UnusedEncryptionKeysNoticeWithRecoveryKey` | Keys management: unused keys | {{count}} more encryption key(s) are stored for your account but not used. Files shared only with them cannot be opened; an administrator of your organization may be able to return your access to them. |

## Labels, instructions and messages (90)

No approval needed.

| Key | Place | Text |
|---|---|---|
| `OrganizationKeyCoverPartly` | Org key tab: coverage block | Some files were not prepared: they could not be read or saved. Try again later. |
| `OrganizationKeyCoverNotStored` | Org key tab: coverage block | The prepared files could not be saved, so the preparation stopped. Try again later. |
| `OrganizationKeyCoverNotAllowed` | Org key tab: coverage block | The preparation stopped because recovery of your existing files is not allowed. To allow it, press "{{action}}" again. |
| `OrganizationKeyCoverNoBrowser` | Org key tab: coverage block | This browser cannot prepare files for recovery. Open the workspace in an up-to-date browser and try again. |
| `OrganizationKeyCoverLocked` | Org key tab: coverage block | The preparation stopped because your encryption key was locked. It starts again after you unlock the key. |
| `OrganizationKeyCoverKeyChanged` | Org key tab: coverage block | The organization key changed, so the preparation stopped. Press "{{action}}" again to go on with the new key. |
| `OrganizationKeyConfirmWrong` | Org key tab (portal settings, Security) | Some of these words do not match your list. Check them and try again. |
| `RecoveryKeyWithdrawnTitle` | Block in an encrypted room: key not accepted | Recovery key not accepted |
| `OrganizationKeyAdminsPasswordText` | Org key tab: administrators list | Enter the password of your account to change the list of recovery administrators. |
| `OrganizationKeyAdminsPasswordTitle` | Org key tab: administrators list | Confirm with password |
| `OrganizationKeyAdminsTitle` | Org key tab: administrators list | Recovery administrators |
| `OrganizationKeyCarryOver` | Org key tab: carry-over dialog | Carry files over |
| `OrganizationKeyCarryOverDone` | Org key tab: carry-over dialog | Files carried over: {{count}} |
| `OrganizationKeyCarryOverFormerWords` | Org key tab: carry-over dialog | Enter the 24 words of the former key. |
| `OrganizationKeyCarryOverProgress` | Org key tab: carry-over dialog | Rooms done: {{done}} of {{total}} |
| `OrganizationKeyCarryOverStop` | Org key tab: carry-over dialog | Stop carrying over |
| `OrganizationKeyCarryOverWrongFormerWords` | Org key tab: carry-over dialog | These are not the words of the former key. |
| `OrganizationKeyChangeTitle` | Org key tab: unfinished change block | The change of the key is not finished |
| `OrganizationKeyCheckMatch` | Org key tab: secret check | These words belong to the organization key. |
| `OrganizationKeyCheckOtherKey` | Org key tab: secret check | These words belong to another key. |
| `OrganizationKeyCheckSecret` | Org key tab: secret check | Check the secret |
| `OrganizationKeyCheckWraps` | Org key tab: prepared files check | Check prepared files |
| `OrganizationKeyCheckWrapsAuthor` | Org key tab: prepared files check | Written by {{userName}}: {{count}} |
| `OrganizationKeyCheckWrapsBad` | Org key tab: prepared files check | Files whose stored key does not open them: {{count}} |
| `OrganizationKeyCheckWrapsDelete` | Org key tab: prepared files check | Delete damaged keys |
| `OrganizationKeyCheckWrapsDeletePassword` | Org key tab: prepared files check | Enter the password of your account to delete them. |
| `OrganizationKeyCheckWrapsProgress` | Org key tab: prepared files check | Rooms checked: {{done}} of {{total}} |
| `OrganizationKeyCheckWrapsStop` | Org key tab: prepared files check | Stop check |
| `OrganizationKeyCheckWrapsUnchecked` | Org key tab: prepared files check | Files that could not be checked: {{count}} |
| `OrganizationKeyCheckWrapsVerified` | Org key tab: prepared files check | Last full check: {{date}} |
| `OrganizationKeyConfirmText` | Org key tab (portal settings, Security) | Type words {{positions}} of your list. |
| `OrganizationKeyConfirmTitle` | Org key tab (portal settings, Security) | Confirm the words |
| `OrganizationKeyConfirmWord` | Org key tab (portal settings, Security) | Word {{position}} |
| `OrganizationKeyCoverAll` | Org key tab: coverage block | Prepare all files |
| `OrganizationKeyCoverRunning` | Org key tab: coverage block | Files are already being prepared in another browser tab. |
| `OrganizationKeyCoverageFailed` | Org key tab: coverage block | Could not load the numbers. |
| `OrganizationKeyCoverageTitle` | Org key tab: coverage block | Files prepared for recovery |
| `OrganizationKeyCoverageUnchecked` | Org key tab: coverage block | {{count}} not checked |
| `OrganizationKeyCreate` | Org key tab (portal settings, Security) | Create organization key |
| `OrganizationKeyCreated` | Org key tab (portal settings, Security) | The organization key is registered. |
| `OrganizationKeyCreatedByOther` | Org key tab (portal settings, Security) | Another administrator has already created a key. |
| `OrganizationKeyDeleteNow` | Org key tab (portal settings, Security) | Delete now |
| `OrganizationKeyDisable` | Org key tab: disable dialog / disabled state | Disable key |
| `OrganizationKeyDisabledTitle` | Org key tab: disable dialog / disabled state | The organization key is disabled |
| `OrganizationKeyEnable` | Org key tab (portal settings, Security) | Enable key |
| `OrganizationKeyFormerDelete` | Org key tab: delete former keys dialog | Delete former stored keys |
| `OrganizationKeyIssuedFiles` | Org key tab: returned files section | Files: {{count}} |
| `OrganizationKeyIssuedTitle` | Org key tab: returned files section | Returned files that rest on a former key |
| `OrganizationKeyPasswordBlocked` | Org key tab (portal settings, Security) | Too many attempts with a wrong password. Nothing was changed; try again later. |
| `OrganizationKeyPasswordRefused` | Org key tab (portal settings, Security) | The password was not accepted, and nothing was changed. Use the password of your workspace account, not the one you sign in with through your organization. |
| `OrganizationKeyPasswordText` | Org key tab (portal settings, Security) | Enter the password of your account to register the key. |
| `OrganizationKeyPasswordTitle` | Org key tab (portal settings, Security) | Confirm with your password |
| `OrganizationKeyPasswordWrong` | Org key tab (portal settings, Security) | The password was not accepted. Your words are kept: try again. Use the password of your workspace account, not the one you sign in with through your organization. |
| `OrganizationKeyRegister` | Org key tab (portal settings, Security) | Register key |
| `OrganizationKeyReplace` | Org key tab: replace key panel | Replace organization key |
| `OrganizationKeyReplaceExposed` | Org key tab: replace key panel | Someone else may know the present words |
| `OrganizationKeyRoomAddMember` | Org key tab: private rooms list and dialogs | Add a member |
| `OrganizationKeyRoomAddMemberRefused` | Org key tab: private rooms list and dialogs | {{userName}} has not set up an encryption key and cannot be added. |
| `OrganizationKeyRoomArchived` | Org key tab: private rooms list and dialogs | Archived |
| `OrganizationKeyRoomArchivedRefused` | Org key tab: private rooms list and dialogs | Members cannot be added to an archived room. |
| `OrganizationKeyRoomAssignOwner` | Org key tab: private rooms list and dialogs | Assign an owner |
| `OrganizationKeyRoomAssignOwnerNoKey` | Org key tab: private rooms list and dialogs | {{userName}} has not set up an encryption key and cannot own this room. |
| `OrganizationKeyRoomAssignOwnerNotMember` | Org key tab: private rooms list and dialogs | {{userName}} is not a member of this room. Add them as a member and hand over the keys first. |
| `OrganizationKeyRoomFiles` | Org key tab: private rooms list and dialogs | Files prepared for recovery: {{covered}} of {{total}} |
| `OrganizationKeyRoomHandOutDone` | Org key tab: private rooms list and dialogs | Files whose keys were handed over: {{count}} |
| `OrganizationKeyRoomHandOutFailed` | Org key tab: private rooms list and dialogs | Files whose keys could not be handed over: {{count}}. Try again. |
| `OrganizationKeyRoomOwnerGone` | Org key tab: private rooms list and dialogs | Owner disabled or removed |
| `OrganizationKeyRoomsEmpty` | Org key tab: private rooms list and dialogs | This workspace has no encrypted rooms. |
| `OrganizationKeyStateChanged` | Org key tab (portal settings, Security) | The key was changed by someone else. The page shows its current state. |
| `OrganizationKeyTab` | Org key tab (portal settings, Security) | Organization key |
| `OrganizationKeyWordsReminder` | Org key tab (portal settings, Security) | Check that you still have the 24 words. |
| `OrganizationKeyWordsTitle` | Org key tab (portal settings, Security) | Write down the 24 words |
| `RecoveryKeyChangedTitle` | Dialog/block: recovery key changed | Recovery key changed |
| `RecoveryKeyCreatedOn` | Recovery key notices, dates, fingerprint | Created on {{date}} |
| `RecoveryKeyFingerprint` | Recovery key notices, dates, fingerprint | Recovery key fingerprint |
| `RecoveryKeyReview` | Recovery key notices, dates, fingerprint | Review key |
| `RequestAccessAgain` | File menu/dialog: request access again | Request access again |
| `RestoreAccess` | Accounts: restore access dialog | Restore access |
| `RestoreAccessBadEntries` | Accounts: restore access dialog | Files with a damaged stored key: {{count}} |
| `RestoreAccessDone` | Accounts: restore access dialog | Files with access returned: {{count}} |
| `RestoreAccessInterrupted` | Accounts: restore access dialog | The recovery was interrupted. Returned files: {{count}}. |
| `RestoreAccessLeft` | Accounts: restore access dialog | Files that could not be returned: {{count}} |
| `RestoreAccessKeySetUnreadable` | Accounts: restore access dialog | The encryption keys of {{userName}} cannot be read, so access cannot be returned now. |
| `RestoreAccessNoUserKey` | Accounts: restore access dialog | This user has not set up a new encryption key yet. |
| `RestoreAccessNothing` | Accounts: restore access dialog | This user has no files to return. |
| `RestoreAccessProgress` | Accounts: restore access dialog | Files returned: {{done}} of {{total}} |
| `RestoreAccessRecoverable` | Accounts: restore access dialog | Files that can be returned: {{count}} |
| `RestoreAccessRoomsLeft` | Accounts: restore access dialog | Some rooms were not finished: {{rooms}}. |
| `RestoreAccessStop` | Accounts: restore access dialog | Stop recovery |
| `RestoreAccessWrongWords` | Accounts: restore access dialog | These words do not belong to the organization key of this workspace. |
