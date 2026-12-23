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
