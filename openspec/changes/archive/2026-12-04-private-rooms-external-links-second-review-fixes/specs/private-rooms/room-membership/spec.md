# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: A private-room invitation sends people only
The system SHALL send the invitation of a private room for portal users only. An item of the invite list that is not a portal user, such as a group or an e-mail address, SHALL NOT be sent, SHALL be named with Common:EncryptedInviteFailed in the invite result or, when nobody was invited, above the buttons of the invite form, and SHALL NOT be counted as invited. The panel SHALL NOT show Common:UsersInvited for an invitation that invited nobody.

#### Scenario: Group in the list
- **WHEN** a private-room invitation holds a user with a verified key and a group
- **THEN** only the user is sent and invited, and the result names the group with Common:EncryptedInviteFailed

#### Scenario: Only an e-mail address in the list
- **WHEN** a private-room invitation holds only an e-mail address
- **THEN** no share request is sent, the form stays and names the address with Common:EncryptedInviteFailed, and Common:UsersInvited is not shown

### Requirement: The reasons kept in the invite form are readable
The system SHALL show the reasons kept in the invite form of a private room with a contrast of at least 4.5:1 against the panel, in the light and in the dark theme, and SHALL NOT show a reason in a smaller size than the names of the list.

#### Scenario: Reasons kept in the invite form
- **WHEN** nobody was invited and the reasons are shown in the invite form
- **THEN** they have a contrast of at least 4.5:1 in the light and in the dark theme
