## MODIFIED Requirements

### Requirement: A file wrapped for a key the user no longer holds is reported as such
The system SHALL treat an encrypted file as wrapped for a key the user no longer holds only when its access entry for the user names a key that is not in the user's key list and the user's key does not open that entry. It SHALL report such a file with Common:EncryptedFileKeyReplaced when the user downloads, copies, moves or opens in the media viewer that file alone, and SHALL name it in the report of the batch when it is one of several. It SHALL NOT report a file that the user's key opens.

#### Scenario: Download of one such file
- **WHEN** a user who replaced their key downloads one encrypted file that is wrapped for the previous key
- **THEN** Common:EncryptedFileKeyReplaced is shown, not Common:EncryptionDownloadFailed, and nothing is saved

#### Scenario: Media viewer
- **WHEN** that user opens such an image in the media viewer
- **THEN** the viewer shows Common:EncryptedFileKeyReplaced, not Common:EncryptionDecryptPartialFailed

#### Scenario: Key locked
- **WHEN** that user's key is locked and they copy one such file out of the private room
- **THEN** the passphrase is asked for first, Common:EncryptedFileKeyReplaced is shown once the key is unlocked, and nothing is uploaded or deleted

#### Scenario: One file of several
- **WHEN** that user copies two encrypted files out of a private room and one of them is wrapped for the previous key
- **THEN** the other file is copied and Common:EncryptedCopyFailed names the file that is wrapped for the previous key

#### Scenario: Entry without a key id
- **WHEN** the user's access entry of a file names no key, or the all-zero id
- **THEN** the file is handled as a file wrapped for the user, as before

#### Scenario: Key list not known
- **WHEN** the access entries of a file arrive without the user's key list
- **THEN** the file is not reported with Common:EncryptedFileKeyReplaced

#### Scenario: Key imported again
- **WHEN** the user deleted their key and imported the same key again from its export, so that the wraps of earlier files name a key id that the key list no longer holds
- **THEN** those files download, copy, move and open as before, and Common:EncryptedFileKeyReplaced is not shown

#### Scenario: Entry issued by the organization for a former key
- **WHEN** the entry was issued with a confirmed key of the organization, names a personal key that is not in the user's key list, and does not open
- **THEN** the file is reported and marked as one wrapped for a key the user no longer holds

## ADDED Requirements

### Requirement: A file the organization issued says why it does not open
The system SHALL, when one file whose key the organization issued does not open in a download, a copy, a move or the media viewer because the key of the organization is not confirmed on the device, show Common:EncryptedFileIssuedUnconfirmedHint, and Common:EncryptedFileIssuedClosedHint when only a new return of the access opens it. A toast SHALL name the failed operation above that text.

#### Scenario: Key not confirmed
- **WHEN** the user downloads or copies one such file and does not trust the key in the dialog
- **THEN** Common:EncryptedFileIssuedUnconfirmedHint is shown and nothing is saved or uploaded

#### Scenario: Access to be returned again
- **WHEN** the user downloads or copies one file issued with a former key whose words may be known to others
- **THEN** Common:EncryptedFileIssuedClosedHint is shown

#### Scenario: One of several
- **WHEN** such a file is one of several in the operation
- **THEN** it is named in the report of the batch as before
