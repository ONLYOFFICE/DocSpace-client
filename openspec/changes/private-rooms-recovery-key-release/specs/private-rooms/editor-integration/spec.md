# Spec Delta

## ADDED Requirements

### Requirement: The editor says how to open a file issued with a key that waits for its confirmation
When the user's access entry was issued with the present organization key and this device holds no confirmed pin of it, the editor SHALL show Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileIssuedUnconfirmedHint, which sends the user to the file list where the key is confirmed, and no editor component. It SHALL NOT ask about the key itself.

#### Scenario: Present key not confirmed on this device
- **WHEN** the key flow ends on such an entry
- **THEN** the page shows that header and that hint, not Common:SomethingWentWrong, and no request about the trust of the key is sent
