## MODIFIED Requirements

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
