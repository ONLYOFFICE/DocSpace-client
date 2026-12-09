# Spec Delta

## ADDED Requirements

### Requirement: An encrypted file in Shared with me or Recent offers no copy
The context menu of an encrypted file listed in Shared with me or in Recent SHALL NOT offer Copy or Duplicate. Such a file is there because the user opened its external link, and a copy needs a file key that the user does not hold. The encrypted download SHALL stay.

#### Scenario: Encrypted file in Shared with me
- **WHEN** a signed-in user opens the context menu of an encrypted file in Shared with me
- **THEN** the menu offers neither Copy nor Duplicate, and offers Common:DownloadWithoutDecryption

#### Scenario: Encrypted file in Recent
- **WHEN** a signed-in user opens the context menu of an encrypted file in Recent
- **THEN** the menu offers neither Copy nor Duplicate

#### Scenario: Encrypted file in its private room
- **WHEN** a member opens the context menu of an encrypted file in its private room
- **THEN** Copy and Duplicate follow the rules of the room, as before
