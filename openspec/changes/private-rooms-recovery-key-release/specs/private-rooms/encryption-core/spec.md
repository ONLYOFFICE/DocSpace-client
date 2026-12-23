# Spec Delta

## ADDED Requirements

### Requirement: The words of the recovery key open every covered file
The system SHALL NOT limit by cryptography what a holder of the 24 words can open: the words, together with the stored entries and files, open every file that has an entry for the recovery key. The list of recovery administrators decides who may act through the portal and whose name the audit trail carries. It is no protection against a person who knows the words and has the stored data.

#### Scenario: Administrator taken off the list
- **WHEN** a recovery administrator who knows the words is removed from the list
- **THEN** the portal refuses their recovery actions, and the words still fit the recovery key until it is changed

### Requirement: Disabling the recovery key takes nothing back
The system SHALL NOT claim that disabling or deleting the recovery key ends the access somebody already obtained with it. The deletion removes the stored entries of the recovery key; the keys of the files stay the same, so whoever took the key of a file from such an entry can still open that file.

#### Scenario: Key deleted after a recovery
- **WHEN** access was returned to a user, the user's own entry replaced the issued one, and the recovery key is then disabled and deleted
- **THEN** the user still opens the file

### Requirement: No protection against a recipient key substituted in a recovery
The system SHALL NOT protect a recovery against a server that presents a key of its own as the key of the user access is returned to. The fingerprint shown before the words are asked is the only means to compare that key with its owner outside the portal. The comparison is left to the recovery administrator, and the system SHALL NOT report a recipient as verified.

#### Scenario: Fingerprint not compared
- **WHEN** a recovery administrator goes on without comparing the fingerprint
- **THEN** the file keys are wrapped for the key the server named, and nothing says that the recipient was verified

### Requirement: The words of the recovery key are entered on a page the server delivers
The system SHALL NOT protect the 24 words against the code of the page they are entered on: the page comes from the portal's server, as every page of private rooms does. It SHALL keep to what a page can keep: nothing of the words is sent or stored, and the private half lives for one operation.

#### Scenario: Words entered for an operation
- **WHEN** a recovery administrator enters the 24 words
- **THEN** no request carries them, and nothing derived from them is left in the storage of the browser

## MODIFIED Requirements

### Requirement: A new device cannot prove that the key it is shown is the latest
The system SHALL NOT claim to a user on a device without a pin that the recovery key it is shown is the latest one of the organization: a server that returns earlier settings together with an earlier record of the user is not told apart from one that is up to date. The same holds for the mark of a former key whose words may be known. The fingerprint, compared outside the portal, is the only means; the date shown with it comes from the server and proves nothing.

#### Scenario: Earlier settings and record
- **WHEN** a device without a pin is given an earlier recovery key and an earlier record that names it
- **THEN** the key is pinned as the record says, and Keys management shows its fingerprint and its date

#### Scenario: Device that knows a later record
- **WHEN** a device that opened a later record is given the earlier ones
- **THEN** the earlier record is ignored, and the pin MUST NOT be replaced without the user

#### Scenario: Earlier settings without a record
- **WHEN** a device without a pin is given an earlier recovery key and no record of the user
- **THEN** the key is pinned as first seen, and the notice shows its fingerprint

### Requirement: A change of the recovery key does not change the keys of the files
The system SHALL NOT give a file a new key when the recovery key is changed, and SHALL NOT claim that it does: whoever read the key of a file with the former words keeps it. The change protects the entries written after it. The deletion of the entries of the former key ends their use on the portal and does not reach copies of its database made earlier, which the former words still open.

#### Scenario: File after a change
- **WHEN** the recovery key is changed and the file is carried over
- **THEN** the content of the file and the entries of its members are unchanged

#### Scenario: What the dialog says
- **WHEN** the caller says that the former words may be known to others
- **THEN** the dialog says that the files keep their keys and that the entries of the former key should be deleted soon

#### Scenario: Copy of the database made before the deletion
- **WHEN** somebody has the former words and a copy of the database and the storage from before the entries of the former key were deleted
- **THEN** they open the files that had an entry for the former key in that copy
