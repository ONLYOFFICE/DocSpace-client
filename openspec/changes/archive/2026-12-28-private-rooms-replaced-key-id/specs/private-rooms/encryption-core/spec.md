## MODIFIED Requirements

### Requirement: The recovery key is changed through the steps of the creation
The system SHALL let the portal owner and recovery administrators change the recovery key, with or without files wrapped for it, through the three steps of the creation, with the answer whether the words of the former key may be known to others. The change SHALL name the key it replaces, the one the steps were opened for. A change whose answer does not arrive SHALL be sent again as it was. It SHALL report a refusal with its cause and leave the published key as it is.

#### Scenario: Key replaced
- **WHEN** the caller confirms new words and the server accepts the change
- **THEN** the id of the new key is returned and the files settings carry the new key

#### Scenario: Files already wrapped for the key
- **WHEN** files are wrapped for the current key when it is changed
- **THEN** the change is accepted, and those files go on resting on the former key until they are carried over or prepared again

#### Scenario: Change not ended
- **WHEN** the server refuses the change because an earlier one has not ended
- **THEN** the refusal is reported with that cause and the published key stays

#### Scenario: Answer to a replacement lost
- **WHEN** the answer to a change does not arrive and the same request is sent again
- **THEN** the answer carrying that public key ends the change as a success with its id, and no new words are generated

#### Scenario: Replacement before confirmation
- **WHEN** a change is asked for a generated key whose words were not confirmed
- **THEN** it is refused and no request is sent

#### Scenario: Another key by then
- **WHEN** the server refuses the change because the key it names is not the current one any more
- **THEN** the refusal is reported and the published key stays

### Requirement: An announced recovery key the settings do not show yet is read again
The system SHALL, when the portal announces a recovery key whose id or state the files settings read afterwards do not carry, read the settings again with pauses until both appear, the key the client held is gone from them, or five minutes have passed. For a key announced as deleted it SHALL read them until they do not carry that key. A later announcement SHALL supersede the waiting one. Meanwhile the client SHALL hold the key of the last settings it read.

#### Scenario: Id appears on a later read
- **WHEN** the announced id is missing from the first read and present in a later one
- **THEN** the client holds the key of that later read and stops reading

#### Scenario: Id never appears
- **WHEN** five minutes pass and no read carried the announced id
- **THEN** the reads stop and the client holds what the last read gave

#### Scenario: Newer announcement
- **WHEN** another announcement arrives while the client is still reading for an earlier one
- **THEN** the reads go on for the newer id only

#### Scenario: State appears on a later read
- **WHEN** the key is announced as disabled or enabled and the first read carries its id with the state before
- **THEN** the settings are read again, and the client holds the announced state once a read carries it

#### Scenario: Key deleted
- **WHEN** the key the client holds is announced and a read carries no key
- **THEN** the client holds no key and stops reading

#### Scenario: Earlier read that answers later
- **WHEN** a settings read that started earlier answers after a later one
- **THEN** the client keeps the key of the later read

#### Scenario: Key deleted, page that never held it
- **WHEN** a key is announced as deleted on a page that holds no key or another one, and a read does not carry it
- **THEN** the client stops reading and holds what that read gave
