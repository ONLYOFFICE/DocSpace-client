# Spec Delta

## ADDED Requirements

### Requirement: File key wrapped for the recovery key without a sender
The system SHALL wrap a file key for the recovery key of the portal with HPKE in base mode (DHKEM X25519 / HKDF-SHA256 / AES-256-GCM), with no sender key, under a label of its own, binding the user id of whoever made it, the id of the recovery key and the server-assigned file id into the key schedule. The blob SHALL be 102 bytes, as a version 2 wrap, and SHALL carry version 3, the suite and the user id of whoever made it.

#### Scenario: Opened with the recovery key alone
- **WHEN** a version 3 wrap is opened with the private half of the recovery key, the id of that key and the id of the file
- **THEN** the file key is produced, and no key of the user who made the wrap is needed

#### Scenario: Wrap offered for another file
- **WHEN** a version 3 wrap made for file A is opened as the wrap of file B
- **THEN** opening fails

#### Scenario: Wrap offered for another recipient id
- **WHEN** a version 3 wrap made for one recovery key id is opened under another id
- **THEN** opening fails

#### Scenario: Another private key
- **WHEN** a version 3 wrap is opened with a private key other than the one of the recovery key it was made for
- **THEN** opening fails and no file key is produced

#### Scenario: Malformed blob
- **WHEN** a blob offered as a version 3 wrap has the wrong length, magic or suite
- **THEN** it is rejected before decryption

#### Scenario: Version 2 blob offered as a recovery-key wrap
- **WHEN** a version 2 wrap is offered where a version 3 wrap is expected
- **THEN** it is rejected before decryption

#### Scenario: Erased private key
- **WHEN** a version 3 wrap is opened with a private key of 32 zero bytes
- **THEN** it is refused as an invalid key, as a version 2 wrap is

#### Scenario: Maker's id altered in a stored wrap
- **WHEN** the 16 bytes of the maker's id of a version 3 wrap are changed after it was made
- **THEN** opening fails

#### Scenario: File id that is no file id
- **WHEN** a version 3 wrap is asked for a file id that is zero, negative or not an integer
- **THEN** it is refused and nothing is wrapped

### Requirement: The maker named in a recovery-key wrap is not proof
The system SHALL NOT treat the user id carried in a version 3 wrap as proof of who made the wrap or of who wrote the file. It is a hint for a record of events, and nothing SHALL be shown or decided as verified on its strength.

#### Scenario: Wrap that names another user
- **WHEN** a version 3 wrap was made with the id of a user who did not make it
- **THEN** it opens as any version 3 wrap for that file and recovery key, and nothing reports that user as its verified maker

### Requirement: Version 3 is used for the recovery key only
The system SHALL NOT produce a version 3 wrap for a room member, for an external link or for the secret of a link. Their wraps SHALL stay version 2, made and opened as before.

#### Scenario: Wrap for a member
- **WHEN** a file key is wrapped for a room member or for an external link
- **THEN** the blob is version 2 and opens with the sender key, as before

#### Scenario: Secret of a link
- **WHEN** the secret of an external link is wrapped for a manager and opened by that manager
- **THEN** the blob is version 2 and the address is the one the creator got

#### Scenario: Version 3 blob offered as the secret of a link
- **WHEN** a version 3 blob is offered as the wrapped secret of a link
- **THEN** it is rejected and no secret is produced

### Requirement: File operations write no entry for the recovery key
The system SHALL NOT add an entry for the recovery key to the access list of a file on upload, creation, copy, invitation, link creation or re-wrap, whether or not the portal has a recovery key. Coverage of files is the subject of a later change.

#### Scenario: Upload on a portal with a recovery key
- **WHEN** a member uploads a file into a private room on a portal whose files settings carry an active recovery key
- **THEN** the access list is written for the uploader, the members and the covering links only, as on a portal without a recovery key

### Requirement: The recovery-key wrap is absent from the Document Server library
The system SHALL NOT export the making or the opening of a version 3 wrap, or the derivation of the recovery key pair, from the crypto library built for the Document Server. What that library exports for version 2 wraps SHALL stay as it is.

#### Scenario: Library exports inspected
- **WHEN** the exports of the library built for the Document Server are listed
- **THEN** the list equals the recorded list of its exports, so nothing for a version 3 wrap or a recovery key pair was added, and the version constant it exports is 2

### Requirement: The recovery secret is 24 generated words
The system SHALL generate the secret of a recovery key as 24 words from 256 random bits with a checksum, from the word list of the personal recovery phrase. It SHALL NOT take a secret chosen by a person: generation has no input, and the system SHALL offer no way to create a recovery key from words a caller supplies.

#### Scenario: Secret generated
- **WHEN** a recovery secret is generated twice
- **THEN** each result is 24 words that pass the checksum, and the two differ

#### Scenario: Words offered for a new key
- **WHEN** a caller holds 24 valid words and wants a recovery key made from them
- **THEN** no function of the system accepts them for creating a key; typed words are accepted by the check of a secret only

### Requirement: The recovery key pair is derived from the secret alone
The system SHALL derive the X25519 key pair of the recovery key from the 24 words alone, so that the same words give the same key pair in any browser at any time. The derivation SHALL use no value supplied by the server and nothing stored, and SHALL run under a label that no other key of the product is derived under.

#### Scenario: Same words
- **WHEN** a key pair is derived twice from the same 24 words, in whatever case and spacing they are typed
- **THEN** both derivations give the same public and private key

#### Scenario: Known answer
- **WHEN** the key pair is derived from the words of the recorded test vector
- **THEN** the public key equals the recorded one

#### Scenario: Different words
- **WHEN** key pairs are derived from two different valid secrets
- **THEN** their public keys differ

#### Scenario: Words that are no secret
- **WHEN** the input has a word count other than 24, a word outside the list or a failing checksum
- **THEN** it is refused before any derivation and no key is produced

### Requirement: Only the public half of the recovery key leaves the browser
The system SHALL send the server nothing of a recovery key but its public half. The 24 words, the private half and any sealed form of either SHALL NOT be sent, and nothing sealed SHALL be kept on the server for the recovery key.

#### Scenario: Key registered
- **WHEN** a recovery key is created
- **THEN** new words are generated, the request carries the 32-byte public key derived from them and nothing else, and the words, the answer's key id and the fingerprint of that public key are returned to the caller once

#### Scenario: Registration refused
- **WHEN** the server refuses the registration
- **THEN** the refusal is reported with its cause, and nothing of the key stays in the browser

### Requirement: The recovery private key lives for one operation
The system SHALL hold no reference to the private half of a recovery key or to its words once the operation that asked for them has ended, and SHALL zero every buffer of key material it created or got from the crypto library, whether the operation succeeded or failed. Neither SHALL enter the cache of the personal key, a remembered-device record, a passkey record, any storage of the browser, the text of an error or a log. Copies inside the browser engine are out of reach: erasing is best effort.

#### Scenario: Operation ends
- **WHEN** an operation that derived the recovery key ends, with a result or with an error
- **THEN** the buffers the operation held are zeroed and no later call can use the key without the words

#### Scenario: Error raised
- **WHEN** an operation with the recovery key fails
- **THEN** the text of the error carries neither a word of the secret nor a byte of the key

#### Scenario: Browser storage after an operation
- **WHEN** a recovery key was registered or checked on a device that remembers the user's personal key and has a passkey enrolled
- **THEN** IndexedDB, localStorage and sessionStorage hold nothing derived from the recovery secret

#### Scenario: Page reloaded
- **WHEN** the page is reloaded after an operation with the recovery key
- **THEN** the next operation needs the 24 words again

#### Scenario: Personal key locked or unlocked
- **WHEN** the user's personal key is locked, unlocked or expires while a recovery key operation runs
- **THEN** neither key affects the other

### Requirement: The recovery secret can be checked against the published key
The system SHALL check a recovery secret by deriving the key pair again and comparing its public half with the public key the portal publishes, and SHALL name the id and the fingerprint of the key it compared with. The check SHALL send the server nothing, and SHALL tell a secret that is no valid secret from a valid one that belongs to another key.

#### Scenario: Secret of the published key
- **WHEN** the 24 words of the portal's recovery key are checked
- **THEN** the check reports a match

#### Scenario: Valid secret of another key
- **WHEN** 24 valid words that derive another key are checked
- **THEN** the check reports that the secret does not belong to the published key

#### Scenario: Words that are no secret
- **WHEN** the input fails the word count, the word list or the checksum
- **THEN** the check reports invalid words and derives nothing

#### Scenario: No published key
- **WHEN** a secret is checked on a portal whose files settings carry no recovery key
- **THEN** the check reports that there is nothing to compare with, and MUST NOT report a match

### Requirement: The recovery key of the portal is read from the files settings
The system SHALL take the recovery key of the portal (its id, public key and state) from the files settings it already loads, and SHALL treat a portal whose settings carry none as having no recovery key. It SHALL compute the fingerprint of that key in the browser, as the fingerprint of a personal key. A key whose state is not active, or whose public key is not 32 bytes, SHALL NOT count as active. Being active is no statement of trust: no wrap is made on its strength in this change.

#### Scenario: Settings without the key
- **WHEN** the files settings carry no recovery key
- **THEN** the portal counts as having no recovery key

#### Scenario: Active key
- **WHEN** the files settings carry a recovery key in the active state
- **THEN** its id, public key and the fingerprint computed from the public key are available to the client

#### Scenario: State the client does not know
- **WHEN** the recovery key comes with a state other than active
- **THEN** the key is kept for display and MUST NOT count as active

#### Scenario: Malformed public key
- **WHEN** the public key of the recovery key does not decode to 32 bytes
- **THEN** the key MUST NOT count as active

#### Scenario: Key changed while the page is open
- **WHEN** the portal announces a change of its recovery key to an open page
- **THEN** the page reads the files settings again and holds their key, or no key, without a reload

### Requirement: Nothing changes on a portal without a recovery key
The system SHALL NOT send a new request, show a new dialog or show a new text on a portal whose files settings carry no recovery key. The requests of an upload, a download, an invitation, a link and a re-wrap SHALL be the ones sent before this change.

#### Scenario: Upload without a recovery key
- **WHEN** a member uploads a file into a private room on a portal without a recovery key
- **THEN** the requests sent, in their order and with their bodies' fields, are those of an upload before this change

#### Scenario: Page opened without a recovery key
- **WHEN** a user opens a private room on a portal without a recovery key
- **THEN** no request names the recovery key, and no dialog, notice or text about it is shown

## MODIFIED Requirements

### Requirement: DEK wrapped per recipient with authenticated HPKE
The system SHALL wrap the DEK once per room member, and once per external link that covers the file, using HPKE in authenticated mode (DHKEM X25519 / HKDF-SHA256 / AES-256-GCM) under the sender's identity key, binding the sender user id, recipient user id and the server-assigned file id into the key schedule. The wrap blob SHALL carry its version, which is 2, its suite and the sender id. The recovery key of the portal gets a wrap of another kind.

#### Scenario: Wrap bound to file id
- **WHEN** a wrap produced for file A is presented as the wrap for file B
- **THEN** unwrapping fails

#### Scenario: Wrap bound to recipient
- **WHEN** a wrap produced for user X is unwrapped with user Y's identity
- **THEN** unwrapping fails

#### Scenario: Malformed wrap blob
- **WHEN** a wrap blob has the wrong length, magic, version or suite
- **THEN** it is rejected before decryption

#### Scenario: Version 3 blob offered as a member's wrap
- **WHEN** a version 3 blob stands where the wrap of a member or of a link is expected
- **THEN** it is rejected before decryption, and no file key is produced from it
