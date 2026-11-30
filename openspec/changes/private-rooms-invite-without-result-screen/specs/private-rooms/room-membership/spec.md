# Spec Delta

## MODIFIED Requirements

### Requirement: Invitees without usable keys are skipped with a warning
The system SHALL skip an invitee who has no encryption key or whose key changed and was refused, SHALL NOT grant them room access, and SHALL name them once the invitation ends with the reason (Common:EncryptedInviteNoKey or Common:EncryptedSkippedKeyMismatch): in a toast when somebody else was invited, above the list of the kept invite form when nobody was. The same reason SHALL NOT be shown twice.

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
The system SHALL keep the invite form of a private room, with its invitees still in the list, when an invitation ends with every invitee skipped or refused, SHALL show the reasons above the list and announce them to assistive technology. When at least one invitee was granted access, the system SHALL close the invite panel and name the others as "Refused invitees are named after the invitation" describes.

#### Scenario: Only invitee has no key
- **WHEN** the inviter sends an invitation to one user who has no registered encryption key
- **THEN** the invite form stays with that user in the list, Common:EncryptedInviteNoKey names them above the list, and no toast repeats it

#### Scenario: List corrected and sent again
- **WHEN** the inviter then removes that user, adds a user who holds a verified key and sends again
- **THEN** the new user is invited and the earlier reason is no longer shown

#### Scenario: Somebody was invited
- **WHEN** at least one invitee of the invitation was granted access
- **THEN** the invite panel closes, and the end of the re-wrap is announced in toasts: Common:UsersInvited when every invitee got every file key, otherwise the invitees left out by name and the files not shared

## ADDED Requirements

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
The system SHALL show the reasons kept above the list of the invite form of a private room with a contrast of at least 4.5:1 against the panel, in the light and in the dark theme, and SHALL NOT show a reason in a smaller size than the names of the list.

#### Scenario: Reasons kept in the invite form
- **WHEN** nobody was invited and the reasons are shown above the list of the invite form
- **THEN** they have a contrast of at least 4.5:1 in the light and in the dark theme

## REMOVED Requirements

### Requirement: Refused invitees are named in the invite result
**Reason**: The invite panel of a private room no longer shows a screen of invitation results (decided on 2026-11-30); refused invitees are named in a toast.
**Migration**: See "Refused invitees are named after the invitation".

### Requirement: The invitation result is readable
**Reason**: The screen of invitation results is removed; the reasons that stay on screen are those of the kept invite form.
**Migration**: See "The reasons kept in the invite form are readable".
