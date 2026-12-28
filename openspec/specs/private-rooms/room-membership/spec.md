# Private Room Membership Specification

## Purpose

Covers how a private (end-to-end encrypted) room is created and edited, who can be invited into it, how members are removed, how a member leaves, how ownership changes hands, and which sharing features are withheld because the server never holds a usable key. Everything here is the behaviour on the branch today; the cryptographic key handling it relies on is described by the encryption-core capability, and the file-level consequences by the file-operations capability. Implementation: packages/client/src/components/dialogs/CreateEditRoomDialog, packages/client/src/store/CreateEditRoomStore.ts, packages/client/src/components/panels/InvitePanel, packages/client/src/pages/Home/InfoPanel/Body/views/Members, packages/client/src/components/panels/ChangeRoomOwnerPanel, packages/client/src/components/dialogs/RemoveUserConfirmationDialog, packages/client/src/store/filesActionsStore/rooms.helpers.ts, packages/client/src/store/filesStore/contextOptions.helpers.ts, packages/client/src/helpers/info-panel/tabs.ts, packages/shared/services/private-room/room-encryption.ts.

## Requirements

### Requirement: Private room is a flagged Custom room
The system SHALL present "Private room" as its own room type in the create-room dialog opened from the Private section, while sending the server a Custom room with the private flag set to true. Only a Custom room SHALL be encryptable; a room of any other type SHALL be created with the private flag set to false.

#### Scenario: Private card chosen
- **WHEN** the user creates a room from the Private section, where the dialog shows the Private room type, and confirms creation
- **THEN** the create request carries room type Custom and the private flag set to true

#### Scenario: Other room type
- **WHEN** a Public, Form filling, Virtual data or Collaboration room is created
- **THEN** the create request carries the private flag set to false and the room is not encrypted

### Requirement: Private room creation requires an encryption key
The system SHALL refuse to create a private room for a user who has no registered encryption key, after re-fetching the keys from the server, and SHALL show Common:EncryptionKeysRequiredForPrivateRoom.

#### Scenario: Keys absent after refetch
- **WHEN** the user confirms creation of a private room and the server reports no encryption keys for the user
- **THEN** no room is created and the error toast Common:EncryptionKeysRequiredForPrivateRoom is shown

#### Scenario: Keys present
- **WHEN** the user confirms creation and at least one encryption key is registered
- **THEN** the room is created with the private flag

### Requirement: Starting private room creation without a key opens key setup
The system SHALL open key setup when a user with no encryption key starts creating a private room from the Private section, on its explanation step and without a prompt before it. The create-room dialog SHALL open on the Private type only after generation succeeds. Leaving key setup SHALL close the private-room creation, and no dialog SHALL be left open. A user whose key list is not known, because it has not loaded or failed to load, SHALL NOT be treated as a user with no key.

#### Scenario: User completes key setup
- **WHEN** a key-less user presses create in the Private section and completes key setup
- **THEN** the create-room dialog opens on the Private type

#### Scenario: User cancels on the explanation
- **WHEN** a key-less user presses create in the Private section and cancels key setup on its explanation step
- **THEN** no create-room dialog is left open and no room is created

#### Scenario: User cancels inside key setup
- **WHEN** a key-less user cancels or discards key setup on the passphrase step or on the recovery phrase step
- **THEN** no create-room dialog is left open, no room is created and no key is registered

#### Scenario: Key list could not be loaded
- **WHEN** a user presses create in the Private section while their key list has not loaded, and fetching it again fails
- **THEN** Common:EncryptionKeysLoadFailed is shown, key setup is not opened and no create-room dialog is left open

#### Scenario: No dialog under key setup
- **WHEN** a key-less user presses create in the Private section and key setup is shown
- **THEN** the create-room dialog is not shown behind it

#### Scenario: Key list still loading
- **WHEN** a user who holds a key presses create in the Private section before their key list has loaded
- **THEN** the create-room dialog opens on the Private type once the list is known to hold a key, and key setup is not opened

#### Scenario: No prompt before key setup
- **WHEN** a key-less user presses create in the Private section
- **THEN** key setup opens at once and no question about creating a key is asked before it

### Requirement: Private rooms need a secure context
The system SHALL refuse to start private room creation, or to auto-prompt for a key, when the browser does not expose WebCrypto, and SHALL show Common:EncryptionRequiresHttps.

#### Scenario: Plain HTTP origin
- **WHEN** the user presses create in the Private section on an origin without WebCrypto
- **THEN** no create-room dialog is opened and Common:EncryptionRequiresHttps is shown

### Requirement: Navigation into the new private room
The system SHALL navigate into a newly created private room immediately after creation, the same way it does for other rooms, and SHALL open it under the Private section.

#### Scenario: Creation succeeds
- **WHEN** a private room is created successfully
- **THEN** the current view becomes the root folder of the new room at `/encrypted/{roomId}/filter`, with the Private item highlighted

### Requirement: Room type and privacy are immutable
The system SHALL NOT allow the room type or the private flag to be changed after creation; the edit dialog SHALL show the type selector disabled and SHALL NOT send the private flag on update.

#### Scenario: Editing a private room
- **WHEN** the owner opens the edit dialog of a private room
- **THEN** the room type selector is disabled and saving changes neither the type nor the private flag

### Requirement: Private badge in permanent settings
The system SHALL show one "private room" block with Common:PrivateRoomTitle and Common:PrivateRoomPanelDescription in the create and edit dialogs of a private room, in the place of the room type, and SHALL NOT show the Custom room block or a second private-room block there. Under the description it SHALL show a Common:LearnMore link to the help-center entry `privaterooms` when the portal's resources carry that entry, and no link otherwise.

#### Scenario: Edit dialog of a private room
- **WHEN** the edit dialog of a private room is open
- **THEN** the room type block shows the private room icon, Common:PrivateRoomTitle and Common:PrivateRoomPanelDescription, and neither Common:CustomRoomTitle nor a second private-room block is shown

#### Scenario: Create dialog of a private room
- **WHEN** the create dialog is open on the Private type
- **THEN** the same block is shown, with the same icon, title and description as in the edit dialog

#### Scenario: Edit dialog of an ordinary Custom room
- **WHEN** the edit dialog of a Custom room without the private setting is open
- **THEN** the room type block shows Common:CustomRoomTitle as before

#### Scenario: Help article configured
- **WHEN** the help-center resources of the portal carry the entry `privaterooms` and the create dialog is open on the Private type
- **THEN** a Common:LearnMore link under the description opens that article in a new tab

#### Scenario: No help article
- **WHEN** the help-center resources carry no entry `privaterooms`, or no help-center domain
- **THEN** the block shows no link

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry a recovery key, active or disabled
- **THEN** Common:PrivateRoomPanelDescriptionWithRecoveryKey is shown in the place of Common:PrivateRoomPanelDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no recovery key
- **THEN** Common:PrivateRoomPanelDescription is shown

### Requirement: Invite panel hides external links for private rooms
The system SHALL NOT render the shared-links block in the invite panel of a private room.

#### Scenario: Invite panel opened
- **WHEN** the invite panel is opened for a private room
- **THEN** no external link, link settings or copy-link control is shown

### Requirement: Invite panel offers people only
The system SHALL hide the Guests tab, exclude groups and limit search to portal users when inviting into a private room. The panel SHALL describe the invitation as adding existing members (Common:InviteToRoomManuallyInfoMembers, placeholder Common:InviteToRoomAddPlaceholder) and SHALL NOT offer an invitation language, whatever the portal's guest setting.

#### Scenario: Searching invitees
- **WHEN** the user types in the invite input of a private room
- **THEN** only portal users are suggested; groups and guests do not appear and the Guests tab is absent

#### Scenario: Portal allows inviting guests
- **WHEN** the invite panel of a private room opens on a portal that allows inviting guests
- **THEN** its description and placeholder are those of adding existing members, with no mention of an invitation by email or of the Guests list, and no invitation-language choice is shown

### Requirement: Invite requires an unlocked identity
The system SHALL require the encryption identity of the inviter to be unlocked before any invitation into a private room is sent, and SHALL abort with Common:EncryptionLockedAddMembers when unlocking is declined.

#### Scenario: Unlock declined
- **WHEN** the inviter submits invitations and dismisses the passphrase prompt
- **THEN** no invitation is sent and Common:EncryptionLockedAddMembers is shown

#### Scenario: Invite opened from the list
- **WHEN** the inviter opens Invite people from the menu of a private room in the Private or Rooms list and submits invitations while locked
- **THEN** the passphrase prompt is raised as from inside the room, and no invitation is sent if it is dismissed

### Requirement: Invited members receive re-wrapped file keys
The system SHALL wrap the key of every encrypted file in the room for each newly invited member whose encryption key passes verification, showing re-encryption progress, so that every granted invitee either holds an access entry for every encrypted file or is shown as pending access. The backfill sweep for the room's current members SHALL run afterwards. The system SHALL NOT verify the written access list against the server's read of it, because that read returns only the caller's own entries.

#### Scenario: All invitees have verified keys
- **WHEN** invitations are sent to members with registered, verified keys
- **THEN** each invitee is granted access, every encrypted file in the room gains an access entry for each of them, and Common:UsersInvited is shown

#### Scenario: Order of operations
- **WHEN** an invitation to a private room is sent
- **THEN** room access is granted to the verified invitees before their file keys are wrapped, and each granted invitee ends up holding an access entry for every encrypted file in the room or shown as pending access

#### Scenario: Written list is not read back
- **WHEN** the re-encryption of a file completes
- **THEN** no drift warning is raised from comparing the written entries with the caller-only read

#### Scenario: Re-encryption aborted
- **WHEN** the inviter closes the panel or the unlock is cancelled during re-encryption
- **THEN** no invitee is left as a room member without either an access entry for every encrypted file or the pending-access marker, and the access entries already written stay in place

### Requirement: Invitees without usable keys are skipped with a warning
The system SHALL skip an invitee who has no encryption key or whose key changed and was refused, SHALL NOT grant them room access, and SHALL name them once the invitation ends with the reason (Common:EncryptedInviteNoKey or Common:EncryptedSkippedKeyMismatch): in a toast when somebody else was invited, above the buttons of the kept invite form when nobody was. The same reason SHALL NOT be shown twice.

#### Scenario: Invitee has no key
- **WHEN** an invitee has no registered encryption key
- **THEN** the invitee does not become a room member, no file access entry is created for them, and they are named with Common:EncryptedInviteNoKey

#### Scenario: Invitee key mismatch refused
- **WHEN** the current public key of an invitee differs from the pinned one and the inviter refuses it
- **THEN** the invitee does not become a room member, no file access entry is created, and their name is shown with Common:EncryptedSkippedKeyMismatch

#### Scenario: Mixed invitation
- **WHEN** some invitees have verified keys and others are skipped
- **THEN** only the verified invitees are granted access, the invite panel closes as the invite panel of any room does, and a toast names the skipped ones with the reason

#### Scenario: Reason shown once
- **WHEN** an invitee is skipped
- **THEN** the reason is shown once, in the toast or in the kept invite form, and not in both

#### Scenario: No result screen
- **WHEN** an invitation to a private room granted access to at least one invitee
- **THEN** no screen of invitation results replaces the invite form

### Requirement: Partial re-encryption failure is reported
The system SHALL report Common:EncryptedReencryptPartialFailure with the failure count when some files could not be re-wrapped, and Common:EncryptedReencryptFailed when the whole re-encryption fails. A member for whom some or all files could not be re-wrapped SHALL be shown in the Members panel as pending access (Common:EncryptedAccessPending) with a retry action that re-wraps the missing files, or every encrypted file of the room when the re-encryption failed as a whole.

#### Scenario: Some files fail
- **WHEN** re-wrapping fails for a subset of files after an invitation, for a reason other than a key the inviter no longer holds
- **THEN** Common:EncryptedReencryptPartialFailure is shown with the number of failed files and the member row shows Common:EncryptedAccessPending

#### Scenario: Re-encryption fails as a whole
- **WHEN** the re-wrap after an invitation fails as a whole
- **THEN** Common:EncryptedReencryptFailed is shown, every invitee's member row shows Common:EncryptedAccessPending, and their retry re-wraps every encrypted file in the room

#### Scenario: Retry succeeds
- **WHEN** an inviter with edit rights triggers the retry on a pending member and every missing file is re-wrapped
- **THEN** the pending marker disappears and Common:EncryptedAccessRestored is shown

#### Scenario: Retry still fails
- **WHEN** the retry cannot re-wrap some files, for a reason other than a key the inviter no longer holds
- **THEN** the pending marker stays and Common:EncryptedReencryptPartialFailure is shown again with the remaining count

#### Scenario: File keys of the room changed elsewhere
- **WHEN** the server announces a change of the file keys of the room whose members are shown, on a portal with a recovery key
- **THEN** the pending markers of its members are read again; on a portal without a recovery key nothing is read

#### Scenario: Many changes in a row
- **WHEN** the server announces many changes of the file keys of the shown room within a second
- **THEN** the pending markers are read once for all of them, and never by two requests at a time

### Requirement: Member removal confirmation for encrypted rooms
The system SHALL always ask for confirmation before removing a member from a private room, using Common:RemoveUserFromEncryptedRoomWarning as the confirmation text.

#### Scenario: Remove member
- **WHEN** the owner or manager chooses to remove a member of a private room
- **THEN** a confirmation dialog with Common:RemoveUserFromEncryptedRoomWarning is shown before anything changes

#### Scenario: Remove member of a room selected in a list
- **WHEN** the owner or manager selects a private room in the Private or Rooms list and removes a member from its Members tab
- **THEN** the same confirmation is shown before anything changes

### Requirement: Member removal is blocked during active uploads
The system SHALL refuse to start removing a member while uploads into the room or any folder inside it are in progress on this device, showing Common:CannotRemoveMemberWhileUploads with the upload count.

#### Scenario: Uploads in flight
- **WHEN** a removal is requested while files are still uploading into the room
- **THEN** no confirmation dialog opens and Common:CannotRemoveMemberWhileUploads is shown

#### Scenario: Uploads into a subfolder
- **WHEN** a removal is requested while files are still uploading into a subfolder of the room
- **THEN** no confirmation dialog opens and Common:CannotRemoveMemberWhileUploads counts those uploads

### Requirement: Removed member loses file access entries
The system SHALL remove a member of a private room through the role update alone, relying on the server to remove the member's wrapped keys from every encrypted file of the room when the share goes, and SHALL NOT rewrite the access entries of the room's files itself; the notice after the removal SHALL report the role update only. Existing ciphertext and file keys SHALL NOT be regenerated.

#### Scenario: Revocation succeeds
- **WHEN** the removal is confirmed and the role update succeeds
- **THEN** the member's keys are gone from the server and the client has written no access entry

#### Scenario: Removed member retains an old copy
- **WHEN** a removed member had already downloaded and decrypted a file
- **THEN** that local copy remains readable; only server-side access is withdrawn

#### Scenario: Removal from a room selected in a list
- **WHEN** a member is removed from the Members tab of a private room selected in the Private or Rooms list
- **THEN** the same role update runs as for a removal from inside the room, and nothing more

### Requirement: Leaving a room drops the role without a client revocation
The system SHALL drop the leaver's role without a revocation of its own when a member leaves a private room; the server removes the leaver's wrapped keys with the role, the room's current owner excepted.

#### Scenario: Leave succeeds
- **WHEN** a member confirms leaving a private room
- **THEN** the role is dropped and the leaver's keys are gone from every encrypted file of the room

#### Scenario: Cleanup fails
- **WHEN** the role update fails before the server has written the role
- **THEN** the member stays in the room with their keys and the failure is shown

### Requirement: New owner must hold a verified key
The system SHALL validate the chosen new owner of a private room before transferring ownership, whether the owner is changed from the owner panel or from the room's edit dialog, and SHALL refuse with Common:EncryptedChangeOwnerNoKeys or Common:EncryptedChangeOwnerKeyMismatch when the candidate has no key or a refused key change.

#### Scenario: Candidate without key
- **WHEN** the owner selects a candidate who has no encryption key
- **THEN** ownership is not transferred and Common:EncryptedChangeOwnerNoKeys names the candidate

#### Scenario: Owner changed in the room's edit dialog
- **WHEN** the owner picks a candidate with a refused key change in the edit dialog of a private room and saves
- **THEN** ownership MUST NOT be transferred and Common:EncryptedChangeOwnerKeyMismatch names the candidate, as in the owner panel

### Requirement: Owner candidates are current members
The system SHALL offer only current members of the private room, excluding the current owner, as ownership candidates; administrators who are not members SHALL be excluded. Every member and administrator SHALL be read for that, however many there are; when they cannot be read, no candidate SHALL be offered and Common:OwnerCandidatesLoadFailed SHALL be shown. A candidate who is not a member when chosen SHALL be refused with Common:EncryptedChangeOwnerNotMember.

#### Scenario: Owner selector opened
- **WHEN** the change-owner panel opens for a private room
- **THEN** the list contains room members only, without the current owner and without non-member administrators

#### Scenario: Room with more than 100 members
- **WHEN** the change-owner panel opens for a private room with 150 members, the last of whom is an administrator
- **THEN** that administrator is offered

#### Scenario: Portal with more than 100 administrators
- **WHEN** the change-owner panel opens on a portal with 150 administrators, the last of whom is not a member of the room
- **THEN** that administrator is not offered

#### Scenario: Members cannot be read
- **WHEN** the read of the room's members or of the administrators fails
- **THEN** no candidate is offered and Common:OwnerCandidatesLoadFailed is shown

#### Scenario: Candidate left the room meanwhile
- **WHEN** the owner chooses a candidate who left the room after the panel opened, in the change-owner panel, the owner change of the edit dialog or the SDK
- **THEN** ownership is not transferred and Common:EncryptedChangeOwnerNotMember names the candidate

### Requirement: No public sharing for private rooms
The system SHALL offer external links for a private room, its folders and its files to a member who may change the room's access, while the portal allows them, and SHALL NOT offer member links or embedding settings for them.

#### Scenario: Room context menu
- **WHEN** the context menu of a private room is opened by a member who may change its access
- **THEN** it contains the external-link entry and no link-for-room-members or embedding-settings entry

#### Scenario: Members view
- **WHEN** the Members tab of a private room is shown to a member who may change its access
- **THEN** the external links of the room are listed with a control to create one, and no member-link control is rendered

#### Scenario: Members view of a room selected in a list
- **WHEN** a private room is selected in the Private or Rooms list with the info panel open on its Members tab
- **THEN** the same block of external links is rendered as inside the room

#### Scenario: Member who may not change the access
- **WHEN** a member without the right to change the access opens the menus of a private item
- **THEN** no external-link entry and no control to create a link is shown

#### Scenario: Portal forbids external links of private rooms
- **WHEN** the portal setting for external links of private rooms is off
- **THEN** no external-link entry and no link block is shown for a private item

### Requirement: Share tab hidden for private items
The system SHALL show the Share tab of the info panel for a private room, a folder inside it, or an encrypted file only to a member who may manage the room's links, while the portal allows external links of private rooms, and SHALL NOT show it to anybody else.

#### Scenario: Encrypted file selected
- **WHEN** an encrypted file is selected by a member who may not manage the room's links and the info panel opens
- **THEN** the tabs do not include Share

#### Scenario: Private room selected in a list
- **WHEN** a private room is selected in the Private or Rooms list by a member who may not manage its links and the info panel opens
- **THEN** the tabs do not include Share

#### Scenario: Folder inside a private room selected
- **WHEN** a folder inside a private room is selected by a member who may not manage the room's links, while that room or one of its folders is open, and the info panel opens
- **THEN** the tabs do not include Share, even when the folder reports the share right

#### Scenario: Member who manages links
- **WHEN** the owner or a room manager selects a private room, a folder inside it or an encrypted file
- **THEN** the tabs include Share, with the external links of the item

#### Scenario: Portal forbids the links
- **WHEN** the portal setting for external links of private rooms is off
- **THEN** the tabs do not include Share for anybody

### Requirement: Room-level operations withheld for private rooms
The system SHALL NOT offer index editing, index export, save as template or duplicate in the context menu of a private room.

#### Scenario: Private room context menu
- **WHEN** the context menu of a private room is opened
- **THEN** edit-index, export-room-index, save-as-template and duplicate-room are absent

### Requirement: Standard room management stays available
The system SHALL keep archiving, quota, tags, logo and cover for a private room on the standard room flows. An archived private room SHALL be listed in the Archive of the Private section while that section is available.

#### Scenario: Archive a private room
- **WHEN** the owner archives a private room while the Private section is available
- **THEN** the standard archive flow runs, the room leaves the Private section list and appears in Private → Archive, not in Rooms → Archive

#### Scenario: Restore a private room
- **WHEN** the owner restores a private room from Private → Archive
- **THEN** the room returns to the Private section list

### Requirement: AI and plugin actions withheld
The system SHALL NOT offer AI actions or plugin actions for a private room, its folders or its files, neither in the context menu nor as plugin tabs or plugin widgets of the info panel.

#### Scenario: Context menu in a private room
- **WHEN** any item inside a private room is right-clicked
- **THEN** ask-ai and plugin entries are absent

#### Scenario: Info panel of a private item
- **WHEN** a plugin that adds an info-panel tab or an info-panel widget is enabled and the info panel shows a private room, a folder inside one or an encrypted file
- **THEN** neither the plugin tab nor the plugin widget MUST be shown

#### Scenario: Info panel of an item outside private rooms
- **WHEN** the same plugin is enabled and the info panel shows a room, folder or file outside private rooms that meets the plugin's own conditions
- **THEN** the plugin tab and the plugin widget are shown

### Requirement: Backfill re-wraps every member
The system SHALL let a room manager run a backfill sweep, once per room and page session and after each invitation, that reads from the server which current members lack an entry on which encrypted files of the room and wraps exactly those files for those members, with a verified key and other than the manager. When that read fails the sweep SHALL fall back to re-wrapping every encrypted file for every such member.

#### Scenario: Late-registered member
- **WHEN** a member who was invited without a key has since registered one and a room manager opens the room
- **THEN** every encrypted file the server lists as lacking the member's entry gains one, and the member can open the files

#### Scenario: Existing entries are kept
- **WHEN** the sweep runs for a member who already holds an entry on a file
- **THEN** the server does not list the file for them and the entry stays as it was, wrapped by its original sender

#### Scenario: Nothing missing
- **WHEN** the server lists no missing entry for the room
- **THEN** the sweep reads no file and writes nothing

#### Scenario: Existing wraps are replaced
- **WHEN** the missing-keys read fails and the fallback sweep runs for a member who already holds an entry on a file
- **THEN** the entry is replaced by a wrap from the manager, and the member still unwraps the file because the manager's public key is among the file's public keys and the room roster

#### Scenario: Member with a refused key change
- **WHEN** the sweep meets a member whose key differs from its pin
- **THEN** no dialog is shown, no wrap is written for that member, and the member is reconsidered on the next sweep

#### Scenario: Non-manager opens the room
- **WHEN** a member without room-edit rights opens the room
- **THEN** no sweep runs

#### Scenario: Room listed over several pages
- **WHEN** the fallback sweep lists the room and a folder of it holds subfolders and more files than one page of the server's listing returns
- **THEN** the sweep reaches every encrypted file of that folder, not only those on the first page

### Requirement: No AI chat in private rooms
The system SHALL NOT offer the AI chat while a private room, or a folder inside it, is open, whether the room is active or archived and whatever address it was opened under. The chat runs on the server, which holds the files of a private room only as ciphertext.

#### Scenario: Active private room
- **WHEN** a member opens a private room while AI services are enabled
- **THEN** no AI chat button is shown

#### Scenario: Archived private room under Rooms
- **WHEN** a member opens an archived private room, or a folder inside it, at `/rooms/archived/filter?folder={id}` while AI services are enabled
- **THEN** no AI chat button is shown

#### Scenario: Ordinary archived room
- **WHEN** a user opens an archived room without the private setting while AI services are enabled
- **THEN** the AI chat is offered as in any other archived room

### Requirement: AI and plugin actions withheld in archived private rooms
The system SHALL NOT offer AI actions or plugin actions for the folders and files of an archived private room, exactly as for an active private room. Plugins receive only an item id and fetch the content themselves, so they could neither decrypt it nor be trusted with it.

#### Scenario: Folder context menu with a folder plugin installed
- **WHEN** a plugin that adds a folder context-menu entry is enabled and the user right-clicks a folder inside an archived private room
- **THEN** the plugin entry and ask-ai are absent

#### Scenario: Encrypted file in an archived private room
- **WHEN** the context menu of an encrypted file in an archived private room is opened
- **THEN** ask-ai and plugin entries are absent

### Requirement: Room download offered for private rooms
The system SHALL offer "Download" and "Download without decryption" in the context menu of a private room that grants the download right. "Download" saves the room as one zip of its decrypted files and "Download without decryption" requests a server archive of the room's ciphertext, as `private-rooms/file-operations` describes them for a folder of the room.

#### Scenario: Private room with the download right
- **WHEN** the context menu of a private room that grants the download right is opened
- **THEN** download and download-encrypted are present

#### Scenario: Room downloaded
- **WHEN** the user picks "Download" on a private room holding encrypted files
- **THEN** a zip with the decrypted files under their original names is saved, and no server archive of the room's ciphertext is requested

#### Scenario: Room downloaded without decryption
- **WHEN** the user picks "Download without decryption" on a private room
- **THEN** the server archive of the room's ciphertext files is downloaded, and nothing is decrypted

### Requirement: Private-room invitations are sent one invitee per request
The system SHALL send the invitations of a private room one invitee per room security request, in the client and the SDK. An invitee whose request is refused SHALL NOT stop the others, and every invitee whose request succeeded SHALL be re-wrapped as "Invited members receive re-wrapped file keys" describes. Rooms that are not private keep one request for all invitees.

#### Scenario: One invitee has never registered a key
- **WHEN** the inviter invites A, who holds a key, and B, who never registered one, into a private room
- **THEN** A becomes a member and receives the file keys, and B does not become a member

#### Scenario: Every invitee refused
- **WHEN** every invitee of a private-room invitation is refused
- **THEN** no re-wrap runs

### Requirement: Leaving a private room ends its listing
The system SHALL treat a portal administrator or the portal owner who leaves a private room as any other member: the room SHALL leave the open list at once, and a user who leaves from inside the room SHALL be taken to the Private list without it. This covers the room's own leave action and the leave ticked in an ownership transfer. An ordinary room an administrator leaves SHALL stay listed, as before.

#### Scenario: Administrator leaves from the list
- **WHEN** a portal administrator leaves a private room from the Private list
- **THEN** the room's row is removed without a reload, and a later reload does not show it

#### Scenario: Administrator leaves through the owner change
- **WHEN** a portal administrator hands a private room over with the leave option ticked
- **THEN** the room's row is removed from the Private list once the transfer succeeds

#### Scenario: Administrator leaves from inside the room
- **WHEN** a portal administrator leaves a private room while it is open
- **THEN** they land on the Private list, which does not show the room

#### Scenario: Administrator leaves an ordinary room
- **WHEN** a portal administrator leaves a room without the private setting from the Rooms list
- **THEN** the room stays listed, as the server still lets them read it

### Requirement: Trusting a changed key wraps what the member missed
The system SHALL, when the user accepts a member's changed key, wrap the file keys that were skipped for that member while the key was refused, in every room where the open page recorded those files as left out for that member, without waiting for the next backfill sweep.

#### Scenario: Key trusted after a refusal
- **WHEN** files were uploaded into a private room while a member's changed key was refused, and the user later accepts that key
- **THEN** the member gets access entries for those files right away, and can open them without the uploader re-entering the room in a new session

### Requirement: Private room creation needs a Document Server that encrypts
The system SHALL refuse to create a private room, before any request and, in the Private section, before the creation dialog opens, when the files settings report that the connected Document Server cannot work with encrypted files, and SHALL show Common:PrivateRoomDocServiceNotSupported, as it SHALL when the server refuses the creation for that reason.

#### Scenario: Document Server without encryption
- **WHEN** the user confirms the creation of a private room and the files settings report no encrypted-editing support
- **THEN** no room is created and Common:PrivateRoomDocServiceNotSupported is shown

#### Scenario: Creation started in the Private section
- **WHEN** the user starts creating a room in the Private section and the files settings report no encrypted-editing support
- **THEN** Common:PrivateRoomDocServiceNotSupported is shown and no dialog opens

#### Scenario: Creation refused by the server
- **WHEN** the server refuses the creation of a private room because the Document Server cannot encrypt
- **THEN** Common:PrivateRoomDocServiceNotSupported is shown instead of the server's message

### Requirement: Ownership transfer wraps the candidate's missing files
The system SHALL, before it asks the server to transfer a private room to a verified candidate, read from the server which encrypted files of the room lack the candidate's entry, wrap those for the candidate with the current user's unlocked identity, and ask for the transfer only when no such file remains. Otherwise, and when the server refuses the transfer for a missing entry, the owner SHALL stay and Common:EncryptedReencryptPartialFailure SHALL count the files.

#### Scenario: Missing entries wrapped before the transfer
- **WHEN** the owner transfers a private room to a member who lacks an entry on some of its encrypted files
- **THEN** those files gain the member's entry before the transfer is asked, and the member becomes the owner

#### Scenario: Entries still missing
- **WHEN** some of those files cannot be wrapped for the candidate, because their key was refused, a write failed or the server did not store the entry
- **THEN** the transfer is not asked, the owner stays and Common:EncryptedReencryptPartialFailure counts the files

#### Scenario: Transfer refused by the server
- **WHEN** the server refuses the transfer because the candidate still lacks an entry on an encrypted file, for example one uploaded meanwhile
- **THEN** the owner stays and Common:EncryptedReencryptPartialFailure counts the files the server lists as missing

#### Scenario: Unlock declined
- **WHEN** the owner declines to unlock their identity for the transfer
- **THEN** nothing is read or written, the owner stays and Common:EncryptionUnlockRequired is shown

#### Scenario: Ordinary room
- **WHEN** the owner transfers a room that is not private
- **THEN** no unlock is asked, no file is read and the transfer is asked at once

### Requirement: Groups and guests are not members of a private room
The system SHALL NOT make a group or a guest a member of a private room in this version. The server refuses a group's share with 403 by a rule of its own, and it refuses a guest because a guest cannot store an encryption key. The invite panels offer neither.

#### Scenario: Group shared with a private room
- **WHEN** a group is sent in the share request of a private room
- **THEN** the server answers 403 and the group gets no access

#### Scenario: Guest shared with a private room
- **WHEN** a guest is sent in the share request of a private room
- **THEN** the server answers 403, since the guest holds no key, and the guest gets no access

#### Scenario: Guest tries to store a key
- **WHEN** a guest submits an encryption key pair
- **THEN** the server refuses it with 403 and stores nothing

### Requirement: Pending access is read from the server
The system SHALL read the room's missing file keys from the server whenever the members list of a private room loads for a user who may change its access, and SHALL show the listed members as pending access (Common:EncryptedAccessPending) for the listed files and no other member of the room, so the state survives a reload and reaches other devices. What this device records between two loads SHALL hold until the next one.

#### Scenario: Marker after a reload
- **WHEN** a member of a private room lacks the key of some encrypted file and a user who may change the room's access reloads the page and opens the members list
- **THEN** the member's row shows Common:EncryptedAccessPending, and its retry re-wraps the files the server listed

#### Scenario: Another room manager
- **WHEN** another user who may change the room's access opens the members list on another device
- **THEN** the same member is shown as pending access

#### Scenario: Member who misses nothing any more
- **WHEN** the members list loads and the server lists no missing key for a member this device had recorded as pending
- **THEN** the marker is gone from that member's row

#### Scenario: User who may not change the access
- **WHEN** a member who may not change the room's access opens the members list
- **THEN** the missing keys are not requested and no marker changes

#### Scenario: Record written while the list is loading
- **WHEN** an invitation or an upload records a member as pending while the server's list is on its way
- **THEN** that record is kept until the next load

### Requirement: Editor role of a private room does not promise form filling
The system SHALL describe the Editor role in the role list of a private room with Common:EditorDescription, which names viewing, editing, reviewing and commenting, and SHALL NOT use the description that adds form filling.

#### Scenario: Role list of a private room
- **WHEN** a room manager opens the role list for a member of a private room
- **THEN** the Editor role is described by Common:EditorDescription

#### Scenario: Role list of another room
- **WHEN** the role list is opened in a room that is not private
- **THEN** the Editor role keeps Common:RoleEditorDescription

### Requirement: An invitation that invited nobody keeps the invite form
The system SHALL keep the invite form of a private room, with its invitees still in the list, when an invitation ends with every invitee skipped or refused, SHALL show the reasons above the buttons of the form and announce them to assistive technology. When at least one invitee was granted access, the system SHALL close the invite panel and name the others as "Refused invitees are named after the invitation" describes.

#### Scenario: Only invitee has no key
- **WHEN** the inviter sends an invitation to one user who has no registered encryption key
- **THEN** the invite form stays with that user in the list, Common:EncryptedInviteNoKey names them above the buttons of the form, and no toast repeats it

#### Scenario: List corrected and sent again
- **WHEN** the inviter then removes that user, adds a user who holds a verified key and sends again
- **THEN** the new user is invited and the earlier reason is no longer shown

#### Scenario: Somebody was invited
- **WHEN** at least one invitee of the invitation was granted access
- **THEN** the invite panel closes, and the end of the re-wrap is announced in toasts: Common:UsersInvited when every invitee got every file key, otherwise the invitees left out by name and the files not shared

### Requirement: Private room type is labelled Private
The system SHALL label a private room with Common:PrivateRoomType wherever the client shows the type of a room: the type column of the room list, the room row, the room tile and the type line of the info panel. A room without the private setting SHALL keep the label of its type, and the room type sent to and read from the server SHALL stay Custom.

#### Scenario: Type column in the Private section
- **WHEN** a user opens the Private section in the table view with the type column shown
- **THEN** the type of each private room reads Common:PrivateRoomType

#### Scenario: Info panel
- **WHEN** a user selects a private room and opens the details of the info panel
- **THEN** the type line reads Common:PrivateRoomType

#### Scenario: Archive holds both kinds
- **WHEN** a user opens the Archive, which holds an archived private room and an archived Custom room without the private setting
- **THEN** the first is labelled Common:PrivateRoomType and the second Common:CustomRooms

### Requirement: People without a key are marked before the invitation is sent
The system SHALL mark, in the people list of the invite panel of a private room, each listed person who has no registered encryption key with Common:NoKey and an explanation (Common:NoEncryptionKeyMarkHint) that the person cannot be invited until they create a key. A person who holds a key SHALL carry no mark. The mark SHALL be a text, not colour alone. A marked person SHALL stay selectable, and what follows the sending is unchanged.

#### Scenario: Person without a key
- **WHEN** the people list of a private room's invite panel shows a person who has no registered key
- **THEN** the row carries Common:NoKey

#### Scenario: Person with a key
- **WHEN** the list shows a person who holds a key
- **THEN** the row carries no mark

#### Scenario: Explanation
- **WHEN** the mark is hovered or takes the keyboard focus
- **THEN** Common:NoEncryptionKeyMarkHint is shown and is read as the description of the mark

#### Scenario: Marked person selected and sent
- **WHEN** the inviter selects a marked person and sends the invitation
- **THEN** the person is left out and named with Common:EncryptedInviteNoKey, as before this change

#### Scenario: Room that is not private
- **WHEN** the invite panel opens for a room that is not private
- **THEN** no mark is shown and no key is read

### Requirement: The mark of a missing key follows the server's answer
The system SHALL decide the mark from the route of the keys of invitation candidates, which answers with the public keys of the listed users who hold one and leaves out the users who do not. The system SHALL ask it for every loaded page of the people list and SHALL NOT mark a person before the answer for their page has arrived. When the request fails the system SHALL show no mark for that page and the invitation SHALL work as without marks.

#### Scenario: Answer not yet arrived
- **WHEN** a page of people is shown and the answer about their keys is on its way
- **THEN** no row of that page carries the mark

#### Scenario: Next page
- **WHEN** the inviter scrolls and another page of people loads
- **THEN** the keys of the people of that page are asked for and their rows are marked when the answer arrives

#### Scenario: Search
- **WHEN** the inviter types in the search field and the list is replaced
- **THEN** the marks are decided for the people of the new list

#### Scenario: Request fails
- **WHEN** the request for the keys of a page fails
- **THEN** no row of that page is marked, no error is shown, and an invitation can still be sent

### Requirement: The mark of a missing key is a badge next to the name
The system SHALL draw the mark of a person without a key (Common:NoKey), in the people list of the invite panel of a private room, as a badge next to the person's name. The text of the badge SHALL have a contrast of at least 4.5:1 against the badge in the light and in the dark theme. The mark SHALL NOT be drawn like the note of a person already invited. A long name SHALL be shortened before the badge is.

#### Scenario: Badge next to the name
- **WHEN** the people list shows a person who has no registered key
- **THEN** Common:NoKey stands in a badge after the name, on the line of the name

#### Scenario: Readable in both themes
- **WHEN** the badge is shown in the light or in the dark theme
- **THEN** its text has a contrast of at least 4.5:1 against the badge

#### Scenario: Next to an invited person
- **WHEN** the list shows a person already invited and a person without a key
- **THEN** the mark and the note of the invited person differ in place and in colour

#### Scenario: Long name
- **WHEN** the name of a marked person does not fit in the row
- **THEN** the name is shortened and the badge is shown whole

### Requirement: The invite panel waits for the room it invites to
The system SHALL show neither the shared links nor the invitation form of a room's invite panel, and SHALL send no invitation, until the panel has read the room it invites to. When that read fails, the panel SHALL show Common:InviteRoomLoadFailed in place of the form and SHALL offer and send nothing.

#### Scenario: Room read fails
- **WHEN** the invite panel is opened from inside a room and reading that room fails
- **THEN** Common:InviteRoomLoadFailed is shown, no link, invitation input or send action is offered, and no share request is sent

#### Scenario: Room read still on its way
- **WHEN** the invite panel is opened from inside a private room and the read of the room has not answered yet
- **THEN** the panel shows its loader and no link or invitation input

#### Scenario: Room read succeeds
- **WHEN** the read of a private room answers
- **THEN** the panel offers the invitation of a private room, without links, and an invitation goes through the unlock, the key check and the re-wrap

### Requirement: The key check of invitees is sent in batches
The system SHALL ask for the keys of the invitees of a private room for at most 40 users per request, the size the marks of the people list use, so that an invitation of any size can be checked. When one of these requests fails, the system SHALL send no invitation and SHALL report the failure as for an invitation of a few people.

#### Scenario: Large invitation
- **WHEN** the inviter invites 200 people who hold keys into a private room
- **THEN** their keys are asked for in requests of at most 40 users each, and all 200 are invited and receive the file keys

#### Scenario: One batch fails
- **WHEN** one of the requests for the invitees' keys fails
- **THEN** no invitation is sent and an error is shown

### Requirement: A private-room invitation sends people only
The system SHALL send the invitation of a private room for portal users only. An item of the invite list that is not a portal user, such as a group or an e-mail address, SHALL NOT be sent, SHALL be named with Common:EncryptedInviteFailed in the invite result or, when nobody was invited, above the buttons of the invite form, and SHALL NOT be counted as invited. The panel SHALL NOT show Common:UsersInvited for an invitation that invited nobody.

#### Scenario: Group in the list
- **WHEN** a private-room invitation holds a user with a verified key and a group
- **THEN** only the user is sent and invited, and the result names the group with Common:EncryptedInviteFailed

#### Scenario: Only an e-mail address in the list
- **WHEN** a private-room invitation holds only an e-mail address
- **THEN** no share request is sent, the form stays and names the address with Common:EncryptedInviteFailed, and Common:UsersInvited is not shown

### Requirement: The backfill sweep starts from any folder of the room
The system SHALL start the backfill sweep that "Backfill re-wraps every member" describes when a room manager opens a private room or any folder inside it, on the first open of the page as on navigation, and SHALL decide whether the user may run it from the rights of the room, not of the folder.

#### Scenario: Page loaded inside a subfolder
- **WHEN** a room manager reloads the page while a subfolder of a private room is open and a member lacks entries on files of the room
- **THEN** the sweep runs for the room and the member gains those entries without the room root being opened

#### Scenario: Member opens a subfolder
- **WHEN** a member without room-edit rights opens a subfolder of a private room
- **THEN** no sweep runs

### Requirement: A re-wrap names a key the inviter no longer holds
When every file that could not be re-wrapped for a member is wrapped for a key the inviter no longer holds, the system SHALL show Common:PrivateRoomReplacedKeyBarText with the number of those files in place of Common:EncryptedReencryptPartialFailure: in the message after the invitation, in the invitation result and after a retry. The member SHALL stay pending, since another member who can open the files can still re-wrap them.

#### Scenario: Invitation by a user who replaced their key
- **WHEN** a user who replaced their key invites a member into a private room whose four files are wrapped for the previous key
- **THEN** the invitation result names the member under Common:EncryptedAccessPending with Common:PrivateRoomReplacedKeyBarText and the number four, not Common:EncryptedReencryptPartialFailure

#### Scenario: Retry by the same user
- **WHEN** that user triggers the retry on the pending member
- **THEN** Common:PrivateRoomReplacedKeyBarText is shown again and the pending marker stays

#### Scenario: Mixed causes
- **WHEN** one file is wrapped for a key the inviter no longer holds and another could not be re-wrapped for a different reason
- **THEN** Common:EncryptedReencryptPartialFailure is shown with the number two

### Requirement: Links of a private item follow the portal's restriction of external sharing
The system SHALL treat an external link of a private item as an ordinary link of a room while the portal restricts external sharing: the link is offered for DocSpace users only, and the address of a link for anybody is not copied while the portal blocks existing links.

#### Scenario: Link made under the restriction
- **WHEN** a member makes a link of a private item while external sharing is restricted for rooms
- **THEN** the link is for DocSpace users only, and no other audience is offered

#### Scenario: Link for anybody that the portal blocks
- **WHEN** a member copies a link made for anybody while the portal restricts external sharing and blocks existing links
- **THEN** no address is copied, and the text of a blocked link is shown

### Requirement: External link of a private item keeps the link model of the portal
The system SHALL offer for a private item the primary and the additional external links of an ordinary item, within the same limits, with the access to view and the settings title, end date, password, limit of uses and DocSpace users only. It SHALL NOT offer another access or the download ban. The address SHALL be shown for copying with its secret part and SHALL NOT be sent to the server whole. The settings of such a link SHALL say that its address carries the key to the files it covers.

#### Scenario: Link with the access to view
- **WHEN** a member creates a link with the access to view
- **THEN** the address is shown for copying and the link is listed with its access, title and end date

#### Scenario: Settings say the address carries the key
- **WHEN** the settings of an external link of a private item are shown, at its creation or later
- **THEN** they say that whoever has the whole address, with the password if the link has one, can open its files, and that the key is not sent to the server

#### Scenario: Accesses offered
- **WHEN** the access list of an external link of a private item is opened
- **THEN** it offers viewing only

#### Scenario: Download ban
- **WHEN** the settings of an external link of a private item are shown
- **THEN** no option to forbid the download is offered

#### Scenario: Limit of links reached
- **WHEN** a private item already holds as many links as an ordinary item of its kind may hold
- **THEN** no further link can be created

#### Scenario: Creator's key locked
- **WHEN** a member creates a link while their key is locked
- **THEN** the unlock is asked first and no link is created before it succeeds

### Requirement: Revoking an external link
The system SHALL let a member who may change the access revoke an external link of a private item at any time, after a confirmation that names the limit of a revocation.

#### Scenario: Link revoked
- **WHEN** the member confirms the revocation
- **THEN** the link leaves the list and its address no longer opens anything

### Requirement: A link without a password is limited to one file to view
The system SHALL require a password for an external link of a private item, except for a link to one file, which SHALL carry an end date instead, preset to seven days from its creation. It SHALL ask for the missing password or end date before the link is created or changed.

#### Scenario: Link to a file to view without a password
- **WHEN** a member creates a link to one file with no password
- **THEN** the end date is preset to seven days from now, and the link is created with it

#### Scenario: End date cleared
- **WHEN** the member clears the end date of such a link
- **THEN** the link is not created or changed until a date or a password is set

#### Scenario: Link to a folder or a room without a password
- **WHEN** a member creates a link to a folder or a private room without a password
- **THEN** the password is asked and no link is created without it

### Requirement: A private item shows its active links
The system SHALL mark a private room, a folder or a file that holds an external link which still works, with the number of such links, for a member who may see the access of the room.

#### Scenario: Item with links
- **WHEN** a member who may see the access looks at a private item with two links that work
- **THEN** the item carries the mark with the number two

#### Scenario: Last link revoked or expired
- **WHEN** the last link of a private item is revoked or passes its end date
- **THEN** the mark is gone

### Requirement: Address of an existing link is copied by the owner and the managers
The system SHALL let the owner and the room managers of a private room copy the address of any of its external links after unlocking their own key, and SHALL NOT offer the address to anybody else.

#### Scenario: Manager copies the address
- **WHEN** a room manager copies the address of a link another manager created
- **THEN** the full address is copied, with its part after `#`

#### Scenario: Key locked
- **WHEN** the manager's key is locked
- **THEN** the unlock is asked first and no address is shown before it succeeds

### Requirement: Password of a link is neither shown nor changed
The system SHALL keep for an external link of a private item the password it was made with, and SHALL NOT show that password to anybody or offer to change, add or remove it. It SHALL say in the settings of such a link that another password takes a new link.

#### Scenario: Looking for the old password
- **WHEN** the settings of a link with a password are opened
- **THEN** the password is not shown and no field takes a new one, and the settings say that another password takes a new link

#### Scenario: Password forgotten
- **WHEN** nobody remembers the password of a link
- **THEN** a manager revokes the link and makes another, whose address and password are new

#### Scenario: Link to a file made without a password
- **WHEN** the settings of a link to a file that asks for no password are opened
- **THEN** no password can be added to it

### Requirement: A link to a folder or a room is ready when every file has its key
The system SHALL, when a link to a folder or a room is created, wrap the keys of the files it covers for the link with a visible progress, and SHALL NOT offer the address for copying before every file has its wrap. An interrupted run SHALL leave the link listed as not ready and be continued by any member who manages links.

#### Scenario: Link to a room with many files
- **WHEN** a manager creates a link to a room
- **THEN** the progress of the wrapping is shown, and the address can be copied once it has finished

#### Scenario: Page closed during the wrapping
- **WHEN** the manager closes the page before the wrapping has finished
- **THEN** the link is listed as not ready, without an address to copy, and the wrapping goes on when a manager opens the room

#### Scenario: Link to one file
- **WHEN** a manager creates a link to one file
- **THEN** the address can be copied at once

### Requirement: External links stop in an archived private room
The system SHALL NOT offer an external link in an archived private room, and SHALL show the links the room held as not working while it is archived.

#### Scenario: Room archived
- **WHEN** a private room that holds links is archived
- **THEN** its links stop working and no link can be created

#### Scenario: Room restored
- **WHEN** the room is restored from the archive
- **THEN** the links it held work again

### Requirement: An administrator switches external links of private rooms
The system SHALL show a DocSpace admin a switch for external links of private rooms next to the setting of external links, while private rooms are available, and SHALL NOT show it to anybody else. A change SHALL go to the server at once, without the save of the page; the switch SHALL show the value the server answered, and the open pages of other users SHALL follow the change without a reload.

#### Scenario: Administrator turns the links off
- **WHEN** a DocSpace admin turns the switch off
- **THEN** the setting is stored off, and the link controls of private items are no longer shown

#### Scenario: Administrator turns the links on again
- **WHEN** a DocSpace admin turns the switch on
- **THEN** the setting is stored on, and the links made before work and are listed again

#### Scenario: Setting changed while a page is open
- **WHEN** the setting is changed while a member who manages links has a private room open
- **THEN** the link controls of that page follow the new value without a reload

#### Scenario: Private rooms not available
- **WHEN** private rooms are not available on the portal
- **THEN** the switch is not shown

#### Scenario: External sharing restricted for the portal
- **WHEN** external sharing is restricted for the portal
- **THEN** the switch is still shown, since the links of private items stay, for DocSpace users only

#### Scenario: Change refused
- **WHEN** the server refuses the change
- **THEN** the switch returns to the stored value and the failure is shown

### Requirement: Refused invitees are named after the invitation
The system SHALL name each refused invitee of a private-room invitation once the invitation ends: with Common:EncryptedInviteNoKey when the server refused with 403, which it does for a user who never registered a key, and with Common:EncryptedInviteFailed otherwise. When somebody was invited the names SHALL be shown in a toast; when nobody was they SHALL appear in the invite form, as "An invitation that invited nobody keeps the invite form" describes.

#### Scenario: Invitee without a key named
- **WHEN** the server refuses an invitee of a private room with 403 while another invitee is granted access
- **THEN** a toast names that invitee with Common:EncryptedInviteNoKey

#### Scenario: Other refusal named
- **WHEN** the request of an invitee fails with another error while another invitee is granted access
- **THEN** a toast names that invitee with Common:EncryptedInviteFailed

#### Scenario: Every invitee refused
- **WHEN** the server refuses every invitee of a private-room invitation
- **THEN** the invite form stays and names them with Common:EncryptedInviteNoKey or Common:EncryptedInviteFailed

### Requirement: The reasons kept in the invite form are readable
The system SHALL show the reasons kept in the invite form of a private room with a contrast of at least 4.5:1 against the panel, in the light and in the dark theme, and SHALL NOT show a reason in a smaller size than the names of the list.

#### Scenario: Reasons kept in the invite form
- **WHEN** nobody was invited and the reasons are shown in the invite form
- **THEN** they have a contrast of at least 4.5:1 in the light and in the dark theme

### Requirement: A selected invitee without a key carries the reason under the name
The system SHALL show, in the list of selected invitees of the invite panel of a private room, under the name of each person who has no registered encryption key, a line with a warning icon, Common:NoKey and the e-mail of the person, before the invitation is sent and without a hover. Common:NoEncryptionKeyMarkHint SHALL be the description of the line. The line SHALL NOT be told by colour alone and SHALL NOT promise an e-mail or later access. What follows the sending is unchanged.

#### Scenario: Person without a key selected
- **WHEN** the inviter adds a person who has no registered key to the list of the invite panel of a private room
- **THEN** the row shows the line with Common:NoKey and the e-mail under the name, described by Common:NoEncryptionKeyMarkHint

#### Scenario: Person with a key selected
- **WHEN** the inviter adds a person who holds a key
- **THEN** the row shows no such line

#### Scenario: Sent with a person without a key
- **WHEN** the inviter sends the invitation with such a person in the list
- **THEN** the person is left out and named with Common:EncryptedInviteNoKey, as before this change

#### Scenario: Room that is not private
- **WHEN** the invite panel opens for a room that is not private
- **THEN** no such line is shown and no key is read

### Requirement: A link is created once per confirmation
The system SHALL create one external link of a private item for one confirmation of the link panel, and SHALL NOT start another creation while one is running, whichever way the panel is confirmed.

#### Scenario: Enter pressed again while the link is created
- **WHEN** a member confirms a new link with Enter and presses Enter again before the creation ends
- **THEN** one link is created and the item lists one new link

#### Scenario: Creation failed and confirmed again
- **WHEN** the creation of a link fails and the member confirms the panel again
- **THEN** a new creation starts

### Requirement: The links shown belong to the selected item
The system SHALL show for a selected private item its own external links only. It SHALL NOT show the links read for an item selected before, and a read that failed SHALL NOT keep the links of a later selection from being read.

#### Scenario: Selection changed while the links are read
- **WHEN** a member selects another item before the links of the first one are answered
- **THEN** the links of the second item are read and shown, and the answer for the first one is not shown

#### Scenario: Read of the links failed
- **WHEN** the read of the links of an item fails and the member selects another item
- **THEN** the links of that item are read and shown

### Requirement: No link mark on a file or a folder of an archived private room
The system SHALL NOT mark a file or a folder of an archived private room with the number of its external links. The archived room itself SHALL keep its mark, which opens the links the room held, shown as not working.

#### Scenario: File with a link in an archived room
- **WHEN** a member who managed the links looks at a file that held a link, in a private room that is archived
- **THEN** the file carries no mark of links

#### Scenario: Archived room with a link
- **WHEN** the same member looks at the archived room that held a link
- **THEN** the room carries the mark, and the mark opens the list of its links

### Requirement: Refused change of an account that owns private rooms is explained
The system SHALL show a text of its own, and not the server's message, when the server refuses to disable an account or to turn it into a guest because of the private rooms the account owns. A failure of another kind SHALL be shown as before.

#### Scenario: Deactivated owner
- **WHEN** an administrator disables one or several accounts in the accounts list and the server refuses because one of them owns a private room
- **THEN** Common:PrivateRoomOwnerCannotBeDisabled is shown once and no account is shown as disabled

#### Scenario: Owner removes the own profile
- **WHEN** the owner of a private room confirms the removal of the own profile and the server refuses for that room
- **THEN** Common:PrivateRoomOwnerCannotBeDisabled is shown on the confirmation page and the profile stays

#### Scenario: Refused for a private room
- **WHEN** an administrator turns the owner of a private room into a guest and the server refuses because the user who would take the rooms cannot open them
- **THEN** Common:PrivateRoomsCannotPassToUser is shown and the type is not changed

#### Scenario: Another failure
- **WHEN** the same request fails for another reason
- **THEN** the failure is shown as it was before, and neither text is shown

### Requirement: Private rooms left with an account are named
The system SHALL tell the administrator, when a reassignment of a user's data ends, that private rooms stayed with the account, and who can hand such a room over, when the server names rooms it left there.

#### Scenario: Private rooms kept
- **WHEN** the reassignment of a user's data ends and its progress names private rooms left with the account
- **THEN** Common:PrivateRoomsKeptWithAccount is shown in place of the message of success

#### Scenario: Every private room moved
- **WHEN** the reassignment ends and its progress names no room, with an empty list or with none
- **THEN** the message of success is shown as before

### Requirement: A failed leave keeps the leave dialog open
The system SHALL show the failure and keep the leave dialog open, with its buttons enabled, when the leave of a room fails, whatever the status of the answer, so the user can try again or cancel.

#### Scenario: Leave fails
- **WHEN** a member confirms leaving a private room and the request fails
- **THEN** the failure is shown and the dialog stays open with its buttons enabled

#### Scenario: Leave succeeds
- **WHEN** a member confirms leaving a private room and the request succeeds
- **THEN** the dialog closes

### Requirement: A member without a key is marked in the members list
The system SHALL mark with Common:NoKey, in the members list of a private room, each member who is a user and for whom the room's key list holds no key, with Common:NoEncryptionKeyMarkHint as the description of the mark. The mark SHALL be a text, not colour alone. The system SHALL NOT mark anybody before the key list has arrived, or when its read fails, and SHALL NOT mark a group or a link.

#### Scenario: Member who reset the key
- **WHEN** a member of a private room has reset the key and created no new one, and another member opens the members list
- **THEN** the row of that member carries Common:NoKey

#### Scenario: Member with a key
- **WHEN** the key list holds a key of a member
- **THEN** the row carries no mark

#### Scenario: Key list not read
- **WHEN** the read of the room's key list fails or has not arrived
- **THEN** no row is marked and no error is shown

#### Scenario: Room that is not private
- **WHEN** the members list of a room that is not private is shown
- **THEN** no mark is shown and no key list is read

#### Scenario: Member invited while the list is open
- **WHEN** a member who holds a key is invited into the private room while its members list is open
- **THEN** the key list is read again and the row of the new member carries no mark

### Requirement: The header button of a private room follows the portal's setting of links
The system SHALL NOT show the header button that copies the link of a room (Files:ShareRoom) for a private room while the portal setting for external links of private rooms is off, and SHALL follow a change of the setting without a reload.

#### Scenario: Portal forbids the links
- **WHEN** the owner opens a private room that has a link while the portal setting is off
- **THEN** the header shows no Files:ShareRoom button

#### Scenario: Portal allows the links
- **WHEN** the setting is on and the owner opens a private room that has a link
- **THEN** the button is shown and copies the link as before

#### Scenario: Setting turned off while the room is open
- **WHEN** an administrator turns the setting off while the room is open
- **THEN** the button disappears without a reload

### Requirement: The password switch of a link that must have a password is disabled
The system SHALL show the password switch of the link panel turned on and disabled for a new link of a private room or of a folder inside one, which cannot be made without a password, and SHALL NOT draw it as a control that answers a click.

#### Scenario: New link of a private room
- **WHEN** a room manager opens the panel of a new link of a private room
- **THEN** the password switch is on and disabled, and a click on it changes nothing

#### Scenario: New link of an encrypted file
- **WHEN** a room manager opens the panel of a new link of an encrypted file
- **THEN** the password switch can be turned on and off

### Requirement: The search list of the invite panel marks a person without a key
The system SHALL show Common:NoKey next to a person who has no registered encryption key in the list the search field of the invite panel of a private room opens, decided by the same route as the mark of the people list. It SHALL show no mark before the answer arrives or when the request fails, and the person SHALL stay selectable.

#### Scenario: Person without a key found
- **WHEN** the inviter types a name in the search field of the invite panel of a private room and a person without a key is listed
- **THEN** the row of that person carries Common:NoKey

#### Scenario: Request fails
- **WHEN** the request for the keys of the listed people fails
- **THEN** no row is marked and a person can still be selected

#### Scenario: Room that is not private
- **WHEN** the search list opens for a room that is not private
- **THEN** no mark is shown and no key is read

### Requirement: Disabling a user names the file keys it deletes
The system SHALL say in the dialog that disables one or several users, on every portal, that their keys to files in encrypted rooms are deleted, and that files nobody else can open may be lost (ChangeUserStatusDialog:DisableUserFileKeys). It SHALL NOT say so of guests, who hold no such keys.

#### Scenario: User disabled
- **WHEN** an administrator opens the dialog that disables one or several users
- **THEN** ChangeUserStatusDialog:DisableUserFileKeys is shown after the text about their documents and data

#### Scenario: Guest disabled
- **WHEN** an administrator opens the dialog that disables guests
- **THEN** the text is not shown

#### Scenario: User enabled again
- **WHEN** an administrator opens the dialog that enables a user
- **THEN** the text is not shown
