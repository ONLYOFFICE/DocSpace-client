# Spec Delta

## MODIFIED Requirements

### Requirement: Invite panel offers people only and reports the invitation result
The SDK invite panel of a private room SHALL offer portal users only, with no Guests tab and no groups. It SHALL grant room access to the verified invitees before wrapping their file keys. When somebody was invited it SHALL close as the client's does and name the skipped and refused invitees in a toast with the reason (Common:EncryptedInviteNoKey, Common:EncryptedSkippedKeyMismatch or Common:EncryptedInviteFailed); when nobody was invited it SHALL keep the invite form. It SHALL NOT show a reason twice.

#### Scenario: People selector
- **WHEN** the user opens "choose from list" in the invite panel of a private room
- **THEN** no Guests tab and no group is shown

#### Scenario: Order of operations
- **WHEN** an invitation to a private room is sent from the SDK
- **THEN** room access is granted to the verified invitees before their file keys are wrapped, and each granted invitee ends up holding an access entry for every encrypted file in the room or shown as pending access

#### Scenario: Mixed invitation
- **WHEN** some invitees have verified keys and others are skipped
- **THEN** only the verified invitees are granted access, the panel closes, and a toast names the skipped ones with the reason

#### Scenario: Nobody invited
- **WHEN** the only invitee of an SDK invitation into a private room has no registered encryption key
- **THEN** the invite form stays with that user in the list, Common:EncryptedInviteNoKey names them above the list, and no toast with the same sentence is shown

### Requirement: SDK invitations into a private room are sent one invitee per request
The SDK SHALL invite into a private room as the room-membership requirements "Private-room invitations are sent one invitee per request" and "Refused invitees are named after the invitation" describe.

#### Scenario: One invitee has never registered a key
- **WHEN** the SDK invite panel invites A, who holds a key, and B, who never registered one, into a private room
- **THEN** A becomes a member and receives the file keys, and a toast names B with Common:EncryptedInviteNoKey
