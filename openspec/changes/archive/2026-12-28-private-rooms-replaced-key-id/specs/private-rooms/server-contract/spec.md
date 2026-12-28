## MODIFIED Requirements

### Requirement: The recovery key is changed by the owner or a recovery administrator
The server SHALL change the recovery key of a self-hosted portal to a new 32-byte X25519 public key sent by the portal owner or a recovery administrator, with or without entries for the current key, and SHALL answer 200 with the key under a new id, issued as at creation. The request SHALL carry the id of the key it replaces and say whether its words may be known to others. That key SHALL become a former key that keeps its entries. The server SHALL announce the new id to open pages.

#### Scenario: Key without wraps replaced
- **WHEN** the owner or a recovery administrator sends a new public key while no file has an entry for the current recovery key
- **THEN** the server answers 200 with a new id, that public key and the active state, the files settings carry the new key, and the change has ended with the answer

#### Scenario: Key with wraps
- **WHEN** a new public key is sent while files have entries for the current recovery key
- **THEN** the server answers 200 with the new key, every one of those entries is stored as before under the id of the former key, and those files count as files without an entry for the active key

#### Scenario: Change not ended
- **WHEN** a new public key is sent while an entry of a former key is stored, of a file outside the private rooms too
- **THEN** the server answers 409 and the stored keys stay as they were

#### Scenario: Entry written at the same moment
- **WHEN** an entry for the current key is written while the key is changed
- **THEN** it is stored under the former id before the change, or its id is among the skipped after it, and it is never stored under the new id

#### Scenario: No key to replace
- **WHEN** the request is sent on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Disabled key
- **WHEN** the request is sent while the key is disabled
- **THEN** the server answers 409 and changes nothing

#### Scenario: Replacement by somebody else or on SaaS
- **WHEN** anybody but the portal owner and the recovery administrators sends the request, or it is sent on a SaaS portal
- **THEN** the server answers 403 and replaces nothing

#### Scenario: Public key refused
- **WHEN** the public key is one the creation refuses
- **THEN** the server answers 400 and replaces nothing

#### Scenario: The public key the portal already has
- **WHEN** the public key of the current recovery key is sent with any id, as after a lost answer
- **THEN** the server answers 200 with the current key and changes nothing

#### Scenario: Id of the replaced key missing
- **WHEN** the request carries no id, or one of zeros
- **THEN** the server answers 400 and replaces nothing

#### Scenario: Another key by then
- **WHEN** the request carries an id that is not the one of the current key, and a public key that is not the current one
- **THEN** the server answers 409 and the stored keys stay as they were

### Requirement: A change of the recovery key is announced to open pages
The server SHALL announce the creation of the recovery key, its replacement, every change of its state and its deletion to the open pages of the portal's signed-in users. The announcement carries the id and the state of the key only, never its public key. A page that receives it SHALL read the files settings again and take the key from that answer.

#### Scenario: Key created
- **WHEN** the owner creates the recovery key while another user has a page open
- **THEN** that page receives the id and the state of the key
- **AND** it reads the files settings again to get the public key

#### Scenario: Key replaced
- **WHEN** the owner replaces a recovery key that has no wraps while another user has a page open
- **THEN** that page receives the new id and reads the files settings again

#### Scenario: Key deleted
- **WHEN** the key is deleted, by the owner or by the server on its date
- **THEN** open pages receive its id with the state `deleted`
