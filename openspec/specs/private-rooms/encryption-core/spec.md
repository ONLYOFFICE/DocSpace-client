# Private Rooms Encryption Core Specification

## Purpose
Defines the client-side end-to-end encryption model behind private rooms: how a user's identity key is protected, how each file gets its own content key, how that key is handed to room members, what the encrypted file looks like on the server, where secrets live in the browser, how peer keys are trusted, and which threat-model limitations v1 accepts on purpose. Everything here is observable through the wire formats, the server's stored data and the user-visible outcomes; it is the contract the other private-rooms capabilities build on. Implementation: `packages/shared/services/encryption/*` (identity, hpke, streaming-encryption, file-keys, room-file-access, tofu-store, secret-storage, device-unlock-store, passkey-unlock, recovery, select-user-key) and `packages/shared/services/private-room/*`; the wire-format reference is the stashed `FORMAT.md` (v2), which the code matches except for the newer IS_FORM flag. Device-unlock policy: a remembered device survives auto-lock by design and its record expires after 30 days, so auto-lock bounds the post-XSS window only on devices that are not remembered; on a remembered device the bound is the record age.

## Requirements

### Requirement: Per-user identity key pair
The system SHALL give each user an X25519 identity key pair. The private key SHALL never leave the browser unencrypted: it is stored on the server only inside an identity envelope that the user's passphrase (and optionally recovery phrase) can open.

#### Scenario: Identity registered
- **WHEN** a user generates encryption keys
- **THEN** the server receives the public key and the sealed envelope, and never the raw private key

### Requirement: Identity envelope format and passphrase slot
The system SHALL seal the private key in a versioned envelope (version 2) that carries the public key, a passphrase slot with Argon2id parameters, salt and AES-256-GCM ciphertext, and an optional recovery slot. The public key SHALL be bound as associated data so a swapped public key makes the envelope unreadable.

#### Scenario: Default KDF cost
- **WHEN** a new envelope is created
- **THEN** the passphrase slot uses Argon2id with 64 MiB memory, 3 iterations, 4 lanes and a 32-byte derived key

#### Scenario: Tampered public key
- **WHEN** the public key stored next to an envelope differs from the key bound inside it
- **THEN** opening the envelope fails and no private key is produced

#### Scenario: Out-of-range KDF parameters
- **WHEN** an envelope declares memory above 1 GiB or iterations or lanes above 64
- **THEN** the envelope is rejected before any key derivation runs

### Requirement: Recovery slot from a 24-word phrase
The system SHALL derive the optional recovery slot from a 24-word BIP-39 phrase generated from 256 bits of entropy with a checksum word, normalised with NFKD, using the same Argon2id cost as the passphrase slot.

#### Scenario: Phrase opens the envelope
- **WHEN** the user enters the 24 words of their recovery phrase
- **THEN** the private key is recovered without the passphrase

#### Scenario: Wrong word count
- **WHEN** a phrase with a word count other than 24 is entered
- **THEN** it is rejected without a key-derivation attempt

### Requirement: Per-file content key
The system SHALL encrypt every file in a private room with its own random 32-byte AES-256 key (DEK), a file re-imported from a container downloaded without decryption included. There SHALL be no room-level key.

#### Scenario: Two files in one room
- **WHEN** two files are uploaded to the same private room
- **THEN** each is encrypted with a different DEK

#### Scenario: Re-imported copy
- **WHEN** a container downloaded without decryption is uploaded back while the file it came from is still in the room
- **THEN** the new file is encrypted with a DEK different from that of the file it came from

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

### Requirement: File access list holds one wrap per member
The system SHALL store the per-member wraps in the file's access list on the server, one entry per user id. Each entry carries the user id, the public key id it was wrapped for, and the wrap blob. A wrap SHALL only be produced for a member key that passed the pin check; a batch of uploads SHALL meet a changed member key once.

#### Scenario: Upload fan-out
- **WHEN** a member uploads a file into a private room
- **THEN** the file's access list is written with a wrap for the uploader and one per room member, for that member's selected key, when the key matches its pin or was pinned on first sight; at most one entry per user

#### Scenario: Member key mismatch on upload
- **WHEN** a listed member key differs from its pin and the uploader refuses it or no resolver is registered
- **THEN** no wrap is written for that member, the file is still uploaded, and Common:EncryptedUploadNotSharedWith names the member

#### Scenario: Member key change accepted on upload
- **WHEN** a listed member key differs from its pin and the uploader accepts it in the key-change dialog
- **THEN** the new key is pinned and the wrap is written for it

#### Scenario: Batch meets one changed key
- **WHEN** several files of one upload batch finish while a member's key differs from its pin
- **THEN** the key-change dialog is shown once, the user's decision applies to every file of the batch, and a file whose fan-out started before the decision still gets the wrap when the user accepts

#### Scenario: Unanswered request is not a refusal
- **WHEN** a fan-out's key-change request is still waiting when another fan-out asks about the same key
- **THEN** the waiting request MUST NOT be counted as refused and MUST NOT be remembered as a refusal for the session

### Requirement: DSE3 chunked file format
The system SHALL store every encrypted file as a DSE3 version-2 container: a header (magic, version, suite, flags, chunk plaintext size, chunk count, 16-byte file nonce, optional encrypted name) followed by 1 MiB plaintext chunks, each encrypted with AES-256-GCM under a fresh random 12-byte IV and carrying its tag.

#### Scenario: Chunk size
- **WHEN** a 3 MiB file is encrypted
- **THEN** the container holds three chunks of 1 MiB plaintext each

#### Scenario: Chunk IVs are unique
- **WHEN** any two chunks of any files are compared
- **THEN** their IVs differ, because each IV comes from the browser's cryptographic random source

### Requirement: Chunk authentication binds position and length
The system SHALL bind the file nonce, total chunk count, chunk index and last-chunk flag into each chunk's associated data, and SHALL reject a container whose chunks were reordered, replayed, removed, truncated or extended.

#### Scenario: Reordered chunks
- **WHEN** two chunks of a container are swapped
- **THEN** decryption fails with an authentication error

#### Scenario: Truncated container
- **WHEN** the last chunk is removed or cut short
- **THEN** decryption fails and no partial plaintext is returned

#### Scenario: Extended container
- **WHEN** extra bytes are appended after the last chunk
- **THEN** decryption fails

### Requirement: Encrypted original filename in the header
The system SHALL encrypt the original filename under the file's DEK, bound to the file nonce, and store it in the DSE3 header with the has-name flag set, so the name can be recovered from the first few kilobytes of the file.

#### Scenario: Name recovery by range request
- **WHEN** a member lists a private room
- **THEN** the original names are recovered by fetching only the head of each file and decrypting the name field

#### Scenario: Flag and name length disagree
- **WHEN** the has-name flag is set but the name length is zero, or vice versa
- **THEN** the header is rejected

### Requirement: Opaque upload name with visible extension
The system SHALL upload every encrypted file under an opaque random UUID name that keeps the original extension, so the server never sees the original name but can still classify the file by type.

#### Scenario: Upload name
- **WHEN** `Report Q3.docx` is uploaded to a private room
- **THEN** the server stores a file named `<uuid>.docx`

#### Scenario: Non-opaque name refused
- **WHEN** an encrypted upload is attempted under a non-UUID name
- **THEN** the upload is refused before any bytes are sent

#### Scenario: Conflict check
- **WHEN** files are uploaded or copied into a private room
- **THEN** their original names are not sent to the server's upload conflict check, and MUST NOT appear in any request before or during the upload

### Requirement: PDF form flag in the header
The system SHALL set the IS_FORM header flag when the plaintext is detected as a PDF form, so the server can classify the encrypted file as a form without decrypting it. The detection SHALL apply the server's own plaintext rule to the first 300 bytes of a `.pdf` upload (the PDF binary comment, the first object, the form signature before the stream marker), so an encrypted upload is classified exactly as its plaintext would be by the server.

#### Scenario: Form uploaded
- **WHEN** a PDF form is uploaded to a private room
- **THEN** the DSE3 header carries the IS_FORM flag and the server lists the file as a form

#### Scenario: Marker outside the server's window
- **WHEN** a `.pdf` whose form marker lies beyond the first 300 bytes, or lacks the first-object prefix, is uploaded to a private room
- **THEN** the flag is not set, because the server would not classify the plaintext as a form either

#### Scenario: Non-PDF upload
- **WHEN** a file whose extension is not `.pdf` is uploaded to a private room
- **THEN** the flag is not set and the plaintext is not inspected for the form signature

### Requirement: Secure context required
The system SHALL refuse every encryption operation when WebCrypto is unavailable (non-HTTPS origin or unsupported browser), and SHALL tell the user with Common:EncryptionRequiresHttps where a user action triggered it.

#### Scenario: Plain HTTP portal
- **WHEN** a user tries to generate keys or create a private room over HTTP
- **THEN** the action is refused with Common:EncryptionRequiresHttps

### Requirement: Unlocked identity lives in memory with idle expiry
The system SHALL keep the unlocked private key only in process memory, in a single slot bound to the user id, and SHALL discard it after 30 minutes without use. Idle expiry and auto-lock affect this slot only; a remembered-device record is governed by its own maximum age.

#### Scenario: Idle expiry
- **WHEN** 30 minutes pass without any encryption operation
- **THEN** the next operation finds the identity locked

#### Scenario: User switch
- **WHEN** a different user id requests the slot
- **THEN** the stored key is wiped and nothing is returned

#### Scenario: Idle expiry on a remembered device
- **WHEN** the in-memory slot expires and a remembered-device record within its age limit exists
- **THEN** the next operation restores the key from the record without a prompt

### Requirement: Remembered device keeps the key in IndexedDB
The system SHALL, when the user opts to remember the device, store the private key in IndexedDB encrypted with AES-GCM under a non-extractable wrapping key kept in the same database, together with the time it was written. It SHALL restore the key silently on the next identity request, including after auto-lock, until the user locks or forgets the device, deletes or resets the key, or the record is older than the maximum age (30 days by default).

#### Scenario: Silent restore
- **WHEN** a remembered device needs the identity after a page reload
- **THEN** the key is restored without a passphrase prompt

#### Scenario: Explicit lock forgets the device
- **WHEN** the user chooses Lock now or Forget device
- **THEN** the IndexedDB record is deleted

#### Scenario: Key deletion forgets the device
- **WHEN** the user deletes the key the record holds, or resets all keys, on this device
- **THEN** the IndexedDB record is deleted in the same action

#### Scenario: Record older than the maximum age
- **WHEN** a restore finds a record written more than 30 days ago, or with a timestamp in the future
- **THEN** the record is deleted and no key is returned, so the caller prompts the user

#### Scenario: Successful passphrase unlock refreshes the record
- **WHEN** the user unlocks with the passphrase and the remember option on a device whose record expired
- **THEN** a new record with the current time replaces the old one

### Requirement: Passkey unlock derives the key-encryption key from WebAuthn PRF
The system SHALL support unlocking with a platform passkey: the private key is sealed under a key derived (HKDF-SHA256) from the WebAuthn PRF extension output, and the credential id, PRF salt, IV and ciphertext are kept in IndexedDB. Without PRF support enrolment SHALL fail cleanly.

#### Scenario: Passkey unlock
- **WHEN** an enrolled user confirms the passkey prompt
- **THEN** the identity is unlocked without a passphrase

#### Scenario: PRF unsupported
- **WHEN** the authenticator does not return a PRF output
- **THEN** enrolment reports failure and no record is written

### Requirement: Peer public keys are pinned on first use
The system SHALL pin each peer's public key the first time it is seen, per current user, in IndexedDB, and in memory for the session only when the browser gives the page no IndexedDB. A key SHALL count as first seen only once its pin is stored. Later keys SHALL be compared with the peer's pinned and accepted keys in constant time. A pin that cannot be read or stored SHALL count as a refused key change, never as a first sight.

#### Scenario: First sight
- **WHEN** a peer's key is seen for the first time
- **THEN** it is stored as the pinned key for that user before the operation that needed it goes on

#### Scenario: IndexedDB unavailable
- **WHEN** the browser gives the page no IndexedDB, or refuses it any database
- **THEN** pins are kept in memory for the session and the operation continues

#### Scenario: Pin cannot be read
- **WHEN** the pin store is open but reading a peer's pin fails
- **THEN** the key is not pinned, no file is decrypted with it, no wrap is produced for it, and the stored pin is not overwritten

#### Scenario: Pin cannot be stored
- **WHEN** a peer's key is seen for the first time and storing its pin does not complete
- **THEN** the operation that needed the key is refused: no file is decrypted with it and no wrap is produced for it

#### Scenario: Pin store cannot be opened
- **WHEN** the browser offers IndexedDB but the current user's pin store cannot be opened, or its opening is blocked by another tab
- **THEN** the operation that needed a peer key is refused, and the next operation that needs one opens the store again

#### Scenario: Last-seen time not recorded
- **WHEN** a peer's key matches its pin and recording the time it was last seen does not complete
- **THEN** the key is used as a match

### Requirement: Key mismatch on unwrap is refused unless a resolver accepts it
The system SHALL compare the sender's public key with the pins when it unwraps a DEK, trying keys that match a pin first. It SHALL ask the key-change resolver only about a changed key that opened the wrap, and release that DEK only once the key is accepted and stored; without a resolver, or on refusal, the DEK SHALL be wiped and the unwrap fail with an authentication error. A key seen first SHALL be pinned only after it opened the wrap, and its DEK released only once the pin is stored.

#### Scenario: No resolver registered
- **WHEN** a sender key mismatch is detected in a context with no dialog
- **THEN** the file is not decrypted and the file key the changed key opened is wiped without being handed over

#### Scenario: User accepts the new key
- **WHEN** the key-change dialog is accepted
- **THEN** the new key joins the peer's trusted keys and the unwrap proceeds

#### Scenario: Unwrap waits for the decision
- **WHEN** a sender key differs from its pin and the key-change dialog has not been answered
- **THEN** the file key is not handed over and nothing is decrypted until the user accepts the key

#### Scenario: Listed changed key that does not open the wrap
- **WHEN** a sender with a pin is listed with two changed keys and the wrap was made with the second
- **THEN** the key-change dialog asks about the second key only, and the first is not trusted

#### Scenario: Pinned key listed beside a changed one
- **WHEN** the sender is listed with a pinned key and a changed key, and the wrap was made with the pinned key
- **THEN** the file is decrypted and no key-change dialog is shown

#### Scenario: Listed key that does not open the wrap
- **WHEN** a sender without a pin is listed with two keys and only the second opens the wrap
- **THEN** only the second key is pinned for the sender

#### Scenario: Sender pin cannot be stored
- **WHEN** a sender key seen for the first time opens the wrap and its pin cannot be stored
- **THEN** the file is not decrypted and the file key is not handed to the caller

### Requirement: Accepted peer keys stay trusted
The system SHALL NOT withdraw trust from a peer key once it was pinned or accepted, because the server may list several key pairs for one user and files are wrapped by any of them. A key the server lists again for that peer is used without a dialog, even after a later key was accepted; protection against a re-listed key whose private half leaked rests on the server.

#### Scenario: Peer with several keys
- **WHEN** a peer whose two keys were both accepted sends files wrapped by either of them
- **THEN** every file opens without the key-change dialog

#### Scenario: Earlier key listed again
- **WHEN** a peer's earlier accepted key is listed again after a newer key was accepted
- **THEN** it is used without the key-change dialog

### Requirement: Member keys are verified against pins when granting access
The system SHALL check each member's public key against its pin before wrapping a file key for them during invitation, backfill and upload fan-out, and SHALL skip members whose key mismatches and was not accepted. A changed key the user accepts SHALL be used only once it is stored among the member's trusted keys.

#### Scenario: Invited member with changed key
- **WHEN** a member being granted access has a key that mismatches its pin and the user refuses it
- **THEN** no wrap is produced for that member and the invitation reports the skipped member

#### Scenario: Unpinned member at upload
- **WHEN** the server lists a member whose key has never been seen on this device
- **THEN** the key is pinned and the wrap is produced once the pin is stored

#### Scenario: Accepted key cannot be stored
- **WHEN** the user accepts a member's changed key and storing it among the trusted keys does not complete
- **THEN** no wrap is produced for that key and the member is reported as a key that could not be checked

#### Scenario: Two keys of one peer accepted at once
- **WHEN** two tabs of the same user accept different changed keys of one peer at the same time
- **THEN** both keys are among the peer's trusted keys

### Requirement: Decrypted filenames are session-scoped
The system SHALL cache decrypted filenames only in sessionStorage and SHALL clear the cache whenever the identity is locked, an unlocked session that expires on its own included.

#### Scenario: Lock clears names
- **WHEN** the identity locks (explicitly or on idle)
- **THEN** the filename cache is emptied and the list shows opaque names until the next unlock

#### Scenario: Unlocked session expires
- **WHEN** the unlocked identity expires without an explicit lock
- **THEN** the filename cache is emptied as on any other lock

### Requirement: Preferences stored in localStorage are validated on read
The system SHALL keep the auto-lock preset in localStorage and SHALL ignore values outside the allowed set when reading it back. No key choice and no migration progress is stored.

#### Scenario: Tampered auto-lock value
- **WHEN** the stored auto-lock value is not one of the offered presets
- **THEN** the default preset is used

### Requirement: Revocation removes access-list entries only
The system SHALL NOT generate a new DEK or re-encrypt file content when a member is removed from a private room. The server deletes the removed member's wrapped keys from the files of the room itself when their share of the room is removed, the room's current owner excepted; the ciphertext stays as it is, so what the member saved or decrypted before stays readable to them.

#### Scenario: Member removed
- **WHEN** a member is removed from a private room
- **THEN** the ciphertext is unchanged, the member's entries are gone from each file's access list, and the server no longer lets the member read the files

### Requirement: No forward secrecy for already-decrypted content
The system SHALL NOT attempt to revoke access to content a removed member already decrypted or to a DEK they already unwrapped; protection of such content rests on the server refusing further downloads.

#### Scenario: Removed member keeps a local copy
- **WHEN** a removed member downloaded a file before removal
- **THEN** that copy stays readable to them

### Requirement: File extension is visible to the server
The system SHALL NOT hide the file extension from the server; only the base name is encrypted.

#### Scenario: Server-side filter by type
- **WHEN** the server filters a private room by document type
- **THEN** encrypted files are classified by their visible extension

### Requirement: Identity is per device
The system SHALL NOT synchronise unlocked identities or passphrases across devices. A new device SHALL need the passphrase-protected envelope or the recovery phrase of the user's key; only a user without a key generates one.

#### Scenario: Second device
- **WHEN** a user signs in on a second device
- **THEN** encrypted files show as inaccessible until the identity is unlocked or set up on that device

### Requirement: One access-list entry per user
The system SHALL write at most one wrap per user into a file's access list, because the server keys the list by file and user, and SHALL wrap for that user's selected key. A write SHALL never name the same user twice.

#### Scenario: Multi-key user at upload
- **WHEN** a file is wrapped for a user the server lists with two key pairs
- **THEN** the access list holds one entry for that user, wrapped for the selected key, and the write succeeds

### Requirement: No Web Worker isolation
The system SHALL NOT run key material in a Web Worker; all cryptography runs on the page's main thread within the page origin.

#### Scenario: Same-origin script
- **WHEN** a script runs in the page origin while the identity is unlocked
- **THEN** it can reach the unlocked key

### Requirement: No cross-device pin sync and no key transparency
The system SHALL NOT synchronise peer-key pins between devices and SHALL NOT consult a key-transparency log; each device builds its own pins. The pin of the recovery key of the portal is the one exception: it reaches the user's other devices as a record sealed to the user's own key.

#### Scenario: Key accepted on one device
- **WHEN** a changed peer key is accepted on device A
- **THEN** device B still shows the key-change dialog for the same peer

#### Scenario: Recovery key accepted on one device
- **WHEN** a changed recovery key is accepted on device A
- **THEN** device B, once it reads the record written by device A, trusts that key without a dialog

### Requirement: Whole files are buffered in memory
The system SHALL buffer the complete ciphertext in memory when encrypting and the complete plaintext when decrypting; peak memory is about twice the file size and no explicit size cap is enforced.

#### Scenario: Large file
- **WHEN** a file close to the browser's memory limit is encrypted or decrypted
- **THEN** the operation may fail with a memory error rather than streaming to disk

### Requirement: One selected key per user
The system SHALL operate with exactly one identity key per user. When the server lists several envelopes for a user, the system SHALL use the one with the newest server-set date, ties going to the last one listed, for the current user's own key and for every room member's key alike, and SHALL NOT register a second key for a user who already has one.

#### Scenario: Own key with leftover envelopes
- **WHEN** the server lists two envelopes for the current user
- **THEN** the envelope with the newer date is the user's key on every device and the other one is not used

#### Scenario: Member listed with two keys
- **WHEN** the room access list holds two keys for one member
- **THEN** the member's key with the newer date is the one used for that member

#### Scenario: File wrapped for an unused key
- **WHEN** the user's only access entry on a file was wrapped for an envelope that is not the selected one
- **THEN** the file cannot be unwrapped and the ghost-state notification applies

### Requirement: DSE3 header flags, chunk size and name length are not authenticated
The system SHALL NOT authenticate the flags byte, the chunk size or the name length of a DSE3 version-2 header; only the chunk payloads with their count and position, the file nonce and the encrypted name are authenticated. Someone able to rewrite a stored ciphertext can change the flags the header carries or remove the encrypted name without decryption detecting it. A rewritten chunk size breaks the framing of the chunks, so decryption fails.

#### Scenario: Form flag cleared in storage
- **WHEN** the IS_FORM flag is cleared in the header of a stored encrypted PDF form
- **THEN** the file decrypts to its original content, its header no longer marks it as a form, and decryption reports no error

#### Scenario: Encrypted name stripped in storage
- **WHEN** the encrypted name is removed from the header of a stored encrypted file, with the has-name flag cleared and the name length set to zero
- **THEN** the file decrypts to its original content and shows under its opaque upload name, because no original name can be recovered

#### Scenario: Content still authenticated
- **WHEN** the chunk bytes, the chunk count or the file nonce of a stored encrypted file are changed
- **THEN** decryption fails with an authentication or format error and MUST NOT return any plaintext

#### Scenario: Chunk size rewritten in storage
- **WHEN** the chunk size in the header of a stored encrypted file of more than one chunk is changed
- **THEN** decryption fails with an authentication or format error and MUST NOT return any plaintext

### Requirement: A lock wipes only the cache slot
The system SHALL hand each caller of the unlocked identity its own copy of the key material, and a lock, a key deletion, a user switch or an idle expiry SHALL wipe only the cache slot. An operation that obtained the identity before the lock SHALL finish with intact key material; the next operation SHALL find the identity locked.

#### Scenario: Lock now during an upload
- **WHEN** the user chooses Lock now while an encrypted upload that already obtained the identity is wrapping its file key
- **THEN** the upload completes with wraps that the uploader and the room members can open, and the next encryption operation asks for the unlock

#### Scenario: Idle expiry during a re-wrap
- **WHEN** the in-memory slot expires while a re-wrap that already obtained the identity is running
- **THEN** the re-wrap completes with valid wraps

### Requirement: Wrapping refuses an erased key
The system SHALL refuse to wrap or unwrap a file key with a private key whose bytes are all zero, and SHALL report it as an encryption failure instead of storing a wrap.

#### Scenario: All-zero private key
- **WHEN** a wrap is requested with a private key of 32 zero bytes
- **THEN** the wrap fails and no access entry is written

### Requirement: Older versions of a file are not detected
The system SHALL NOT detect that the server returned an older version of the same file in place of the current one. Every version of a file is encrypted under that file's one data key, and the chunk authentication binds the version's file nonce, the chunk count and each chunk's position, but neither the file id nor a version number. The ciphertext of another file still fails, because it was encrypted under another key.

#### Scenario: Older version served
- **WHEN** the server returns an earlier stored version of an encrypted file in place of its current version
- **THEN** the earlier version decrypts without an error and the user sees its content

#### Scenario: Another file served
- **WHEN** the server returns the ciphertext of another encrypted file in place of this one
- **THEN** decryption fails with an authentication error and MUST NOT return any plaintext

### Requirement: Encryption protects against a storage leak and a passive server
The system SHALL keep the content and the original name of every file of a private room unreadable to anyone who holds the stored data without a member's unlocked key: a copy of the file storage, of the database or of a backup, and a server that stores and returns what clients send it without altering it. This is the protection the encryption is designed to give; the limits of it are requirements of their own.

#### Scenario: Stored data copied
- **WHEN** someone obtains the stored files, the access lists and the identity envelopes of a portal, and no member's passphrase or recovery phrase
- **THEN** no file content and no original file name of a private room can be read from them

#### Scenario: Server relays without altering
- **WHEN** the server stores and returns ciphertext, wraps and public keys exactly as the clients sent them
- **THEN** it MUST NOT be able to decrypt any file of a private room

### Requirement: No protection against an active server
The system SHALL NOT protect the files of a private room against a server that alters what it answers. The server names the members a file key is wrapped for and supplies their public keys, and a key seen for the first time is pinned without a question. A server that lists a key of its own for a member, or adds a member, receives a wrap of every file uploaded or re-wrapped after that.

#### Scenario: Key supplied by the server for an unseen member
- **WHEN** the server lists, for a member this device has never seen, a public key that is not that member's
- **THEN** the key is pinned as first seen, no dialog is shown, and the files uploaded afterwards are wrapped for it

#### Scenario: Member added by the server
- **WHEN** the server lists among the members of a private room a user the room's people never invited
- **THEN** the next upload wraps its file key for that user as for any member

#### Scenario: Key replaced for a pinned member
- **WHEN** the server lists a different key for a member whose key is already pinned on this device
- **THEN** the key-change dialog is shown and no wrap is produced for the new key unless the user accepts it

### Requirement: A first-seen peer key is not offered for verification
The system SHALL NOT show the fingerprint of a peer key that is seen for the first time, and SHALL NOT let a user mark a peer key as verified. A user's own fingerprint is shown in Keys management, and a peer's known and new fingerprints only in the key-change dialog, so a key can be compared with its owner outside the portal only after it changed.

#### Scenario: Key of a new member
- **WHEN** a file key is wrapped for a member whose key this device sees for the first time
- **THEN** no fingerprint of that key is shown and nothing asks the user to compare it

#### Scenario: Members of a private room
- **WHEN** a user opens the members of a private room
- **THEN** no key fingerprint of another member is shown and no action marks a member's key as verified

### Requirement: Metadata is visible to the server
The system SHALL NOT hide from the server the title of a private room and of its folders, the size of each file, the length of its encrypted name, the number of its chunks, whether it is a PDF form, which user wrapped each file key, the room's members and roles, and the times of upload and change. Only the file content and the base name of a file are encrypted.

#### Scenario: Room and folder titles
- **WHEN** a private room or a folder in it is created or renamed
- **THEN** its title is sent to the server and stored as plain text

#### Scenario: File size
- **WHEN** an encrypted file is stored
- **THEN** the size of its content follows from the stored size, which adds a fixed header, the encrypted name and a fixed overhead per chunk

#### Scenario: Sender of a wrap
- **WHEN** a file key is wrapped for a member
- **THEN** the access entry names the user who wrapped it

### Requirement: The first sight of a peer key is decided once per peer
The system SHALL decide the first sight of a peer's key once per current user and peer, also when several operations or tabs see keys of that peer at the same time: exactly one key SHALL be pinned as first seen, and every other key seen meanwhile SHALL be compared with that pin.

#### Scenario: Two keys of one peer seen at once
- **WHEN** two operations see different keys of a peer without a pin at the same time
- **THEN** one key is pinned as first seen, and the other is treated as a changed key and MUST NOT be used unless the user accepts it

#### Scenario: One key of one peer seen twice at once
- **WHEN** two operations see the same key of a peer without a pin at the same time
- **THEN** the key is pinned once, both operations go on, and no key-change dialog is shown

#### Scenario: Two tabs see a new peer
- **WHEN** two tabs of the same user see different keys of a peer without a pin at the same time
- **THEN** exactly one key is pinned as first seen, and the other tab treats its key as a changed key

### Requirement: A peer key that could not be checked is reported per operation
The system SHALL refuse the part of an operation that needs a peer key whose pin could not be read or stored, or whose pin store could not be opened. It SHALL NOT show the key-change dialog for it, SHALL NOT report it as a refused key change or remember it as one, SHALL NOT raise the ghost-state notification for it, and SHALL tell the user in the operation's own terms.

#### Scenario: Upload with a key that could not be checked
- **WHEN** a member's key cannot be checked during the fan-out of an upload
- **THEN** the file is uploaded, no wrap is written for that member, the member is kept as pending access for the file, and Common:EncryptedUploadShareFailed names the member, not Common:EncryptedUploadNotSharedWith

#### Scenario: Next file of the batch checks again
- **WHEN** a member's key could not be checked for one file of an upload batch
- **THEN** the next file of the batch checks that key again and does not treat it as refused

#### Scenario: Invitee whose key could not be checked
- **WHEN** an invitee's key cannot be checked
- **THEN** the invitee does not become a room member, no file access entry is created for them, and the invite panel names them under Common:EncryptedInviteFailed

#### Scenario: Re-wrap for a member whose key could not be checked
- **WHEN** a member's key cannot be checked while the files they lack are wrapped for them
- **THEN** no wrap is written for them, Common:EncryptedReencryptPartialFailure counts the files, and the member row shows Common:EncryptedAccessPending

#### Scenario: Backfill with a key that could not be checked
- **WHEN** the backfill sweep cannot check a member's key
- **THEN** no dialog is shown, no wrap is written for that member, and the member is reconsidered on the next sweep

#### Scenario: Download, copy or preview with a sender key that could not be checked
- **WHEN** the sender key of a file cannot be checked during a download, a copy or a preview
- **THEN** the file is not decrypted, Common:EncryptedKeyCheckFailed is shown, and the ghost-state toast is not shown

#### Scenario: Name recovery with a sender key that could not be checked
- **WHEN** the sender key of a file in the list cannot be checked while its original name is recovered
- **THEN** the file keeps its opaque name and the ghost-state toast is not shown

### Requirement: An unusable member key affects only that member
The system SHALL treat a listed public key that is not a well-formed X25519 public key as unusable for that member alone: it SHALL NOT be pinned or wrapped for, the other members of the same fan-out, invitation, re-wrap or backfill SHALL still get their wraps, and an unwrap SHALL go on to the sender's next candidate key.

#### Scenario: Upload with one unusable member key
- **WHEN** one member of a private room is listed with an unusable key during an upload
- **THEN** the file is uploaded, every other member gets a wrap, the member is kept as pending access for the file, and Common:EncryptedUploadShareFailed names only that member

#### Scenario: Invitation with one unusable key
- **WHEN** one invitee of several is listed with an unusable key
- **THEN** that invitee does not become a room member and is named under Common:EncryptedInviteFailed, and every other verified invitee gets a wrap of every file

#### Scenario: Backfill with one unusable key
- **WHEN** the backfill sweep meets a member listed with an unusable key
- **THEN** every other member gets their wraps, and the member is reconsidered on the next sweep

#### Scenario: Unusable sender candidate
- **WHEN** one of the sender's listed keys is unusable and another opens the wrap
- **THEN** the file is decrypted

#### Scenario: Unusable key is not pinned
- **WHEN** a member without a pin is listed with an unusable key
- **THEN** no pin is stored for the member, and a well-formed key listed later for them is seen for the first time

### Requirement: An external link has a key pair of its own
The system SHALL give each external link of a private item an X25519 key pair made in the creator's browser, and SHALL wrap for the link's public key the key of every file the link covers, as for a member, with the id of the link as the recipient. The private key of the link SHALL NOT reach the server unsealed.

#### Scenario: Link to a file created
- **WHEN** a member creates an external link to an encrypted file
- **THEN** the server receives the link's public key, its sealed private key and one wrap of the file key for the link

#### Scenario: File added under a linked folder
- **WHEN** a member uploads a file into a folder or a room that an external link covers
- **THEN** the file key is wrapped for the link as well as for the members

#### Scenario: Wrap made for a member offered to a link
- **WHEN** a wrap made for a member, or for another link, is opened with the key of a link
- **THEN** opening fails

### Requirement: The secret of a link stays in the address
The system SHALL seal the private key of a link under a key derived from 256 random bits placed after `#` in the address, mixed with the link's password when one is set, and SHALL derive the value shown to the server as a proof under a separate label, so that the proof does not open the sealed key.

#### Scenario: Address without the secret
- **WHEN** the address of a link is opened without the part after `#`
- **THEN** nothing is decrypted and the page says the link is incomplete

#### Scenario: Wrong password
- **WHEN** a visitor enters a wrong password for a link that has one
- **THEN** the sealed key does not open and no file key is produced

#### Scenario: Proof seen by the server
- **WHEN** the server holds the proof value of a link and its sealed private key
- **THEN** the proof value does not open the sealed key

### Requirement: A link holder reads what the link covers
The system SHALL NOT claim that a private item with an external link is closed to anybody but its members: whoever holds the address, and the password when one is set, reads every file the link covers. Revoking a link SHALL NOT be presented as recalling what was already opened or downloaded.

#### Scenario: Link created
- **WHEN** a member creates an external link
- **THEN** the interface says that anybody with the address can read the item, and offers a password and an end date

#### Scenario: Link revoked
- **WHEN** a member revokes an external link
- **THEN** the interface says that what was opened through it stays with whoever opened it

### Requirement: The page of a visitor keeps the secret of a link to the address
The system SHALL read the secret of an opened link from the part of the address after `#` and leave it there, so that the address opens the item again. It SHALL NOT write the secret to a log, to browser storage or to statistics, send it to any server, or load on that page a script from an origin other than the portal and its Document Server.

#### Scenario: Link opened
- **WHEN** a visitor opens the address of a link
- **THEN** the item is shown and no request of the page carries the part after `#`

#### Scenario: Page reloaded
- **WHEN** the visitor reloads the page
- **THEN** the item opens again from the same address, after the password when the link has one

#### Scenario: Script from another origin
- **WHEN** code on the page of a visitor asks for a script from an origin other than the portal and its Document Server
- **THEN** the policy of the page itself refuses it, whatever policy the answer of the server carried

#### Scenario: Error report
- **WHEN** an error report is made, on its own or by hand, on the page of a visitor or in the editor opened through a link
- **THEN** the address it names ends before `#`, and no other field of the report carries the part after it

#### Scenario: Address in another letter case
- **WHEN** the path of the visitor page is opened in another letter case
- **THEN** the visitor page is not shown at that path

### Requirement: Texts name who was given access, not who is a member
The system SHALL describe a private item that can carry an external link by who the user gave access to: the members of the room and the holders of the links the user made, with the service holding no key. It SHALL NOT say that only members can read, or use the term zero-knowledge.

#### Scenario: Description of private rooms
- **WHEN** the interface describes who can read a private room
- **THEN** it names the members and the holders of links the user made, and says the service has no key

#### Scenario: Link created
- **WHEN** a link is created
- **THEN** the interface says the link carries the key, so anybody who has it opens the item, and that the server does not get the key

### Requirement: The secret of a link is wrapped for those who manage links
The system SHALL wrap the secret of an external link for the public key of the room's owner and of each room manager, as a file key is wrapped and bound to the link, so that any of them can show the address again. It SHALL NOT store the secret anywhere else, SHALL NOT store the private key of the link anywhere but sealed on the server, and SHALL wrap the secret for a manager named later from the browser of one who holds it.

#### Scenario: Address copied by another manager
- **WHEN** a room manager who did not create the link copies its address
- **THEN** the secret is unwrapped with that manager's key and the address is the one the creator got

#### Scenario: Wrap offered to another link
- **WHEN** the wrap made for one link is opened as the wrap of another link, or with the key of another user
- **THEN** opening fails

#### Scenario: Manager named later
- **WHEN** a member becomes a room manager after a link was created
- **THEN** the secret is wrapped for them the next time a manager who holds it, with the key unlocked, looks at the links of the item or copies the address

#### Scenario: Links listed with the key locked
- **WHEN** a manager who holds the secret looks at the links of an item while their key is locked
- **THEN** no unlock is asked and no wrap is made

#### Scenario: Manager whose key does not pass the check
- **WHEN** the key the room lists for a manager differs from the one seen before, or the manager has no key
- **THEN** no wrap is made for that manager, and the others get theirs

#### Scenario: Member who does not manage links
- **WHEN** a member with a lower role looks at a link of the room
- **THEN** no wrap of its secret exists for them and the address cannot be shown

### Requirement: The page asks before a new link is left without its wrapped secret
The system SHALL ask before the page is closed or reloaded while a new link exists on the server and its secret is not yet wrapped for those who manage links.

#### Scenario: Page closed before the secret is wrapped
- **WHEN** the creator closes or reloads the page after the server has created a link and before its secret is wrapped
- **THEN** the browser asks to confirm leaving the page first, and does not ask once the secret is wrapped

### Requirement: The secret of a link is encoded for an address
The system SHALL write the secret of a link after `#` as 43 characters of the URL-safe base64 alphabet without padding, and SHALL check the length and the alphabet of what it reads before any request to the server. A secret that fails the check SHALL be reported as an address copied incompletely, not as a wrong password or a missing link.

#### Scenario: Secret cut short
- **WHEN** a visitor opens an address whose part after `#` has fewer than 43 characters
- **THEN** the page says the address was copied incompletely and sends nothing

#### Scenario: Foreign character in the secret
- **WHEN** the part after `#` holds a character outside the alphabet
- **THEN** the page says the address was copied incompletely

#### Scenario: Shortened address
- **WHEN** the secret is appended to the shortened form of the link's address
- **THEN** the address opens the item as the long one does

### Requirement: A new link without the creator's wrap is revoked
The system SHALL end the creation of a link either with its secret wrapped for the creator on the server or with the link revoked and the creation reported as failed (Common:PrivateLinkNotSaved). It SHALL NOT leave a link whose address its creator cannot read again.

#### Scenario: Wrap of the creator not stored
- **WHEN** the request that stores the wrapped secret fails, or its answer holds no wrap for the creator
- **THEN** the link is revoked, its address is not copied or shown, and the creator sees Common:PrivateLinkNotSaved

#### Scenario: Revocation fails as well
- **WHEN** the link cannot be revoked after its wrap was not stored
- **THEN** the creation is still reported as failed and the link stays listed for a manager to revoke

### Requirement: Wraps passed on keep the settings of a link
The system SHALL send the wraps of a link's secret made for other managers, beside what the user does, with the settings of the link as the server holds them just before the request, so that the request does not undo a change of its title, end date, audience or primary flag made elsewhere.

#### Scenario: Settings changed by another manager
- **WHEN** another manager changed the end date of a link after this page listed it, and this page then passes the secret on
- **THEN** the link keeps the end date the other manager set

#### Scenario: Link revoked meanwhile
- **WHEN** the link is no longer on the server when the wraps are about to be sent
- **THEN** no request is sent for it

### Requirement: The page of a visitor is one page with and without a closing slash
The system SHALL treat the path of the page of a visitor the same with and without a closing slash: the policy of the page and the layout of a public page, without the navigation of the portal, SHALL apply to both spellings.

#### Scenario: Address with a closing slash
- **WHEN** a visitor opens the address of a link whose path ends with a slash
- **THEN** the page carries its own policy and shows no navigation of the portal, as without the slash

#### Scenario: Another path that begins the same
- **WHEN** a page whose path only begins with the path of the visitor page is opened
- **THEN** neither the policy nor the layout of the visitor page applies

### Requirement: The former address of the visitor's page leads to it for one release
In version 4.1 the system SHALL replace `/share/private`, with or without a closing slash, with `/share/encrypted`, keeping the query and the part after `#`. The page at the former address SHALL carry the policy of the visitor's page until it is replaced. The release after 4.1 SHALL NOT serve this replacement.

#### Scenario: Link handed out before the change
- **WHEN** a visitor opens `/share/private?key=<key>#<secret>`
- **THEN** the address is replaced with `/share/encrypted?key=<key>#<secret>` and the item opens as from the new address

#### Scenario: Script from another origin before the replacement
- **WHEN** code on the page at `/share/private` asks for a script from an origin other than the portal and its Document Server
- **THEN** the policy of the page refuses it, as on the visitor's page

#### Scenario: Former address in another letter case
- **WHEN** `/Share/Private` is opened
- **THEN** it is not replaced and the visitor's page is not shown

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
The system SHALL send the server nothing of a recovery key but its public half. The 24 words, the private half and any sealed form of either SHALL NOT be sent, and no sealed form of either SHALL be kept on the server.

#### Scenario: Key registered
- **WHEN** a recovery key is created
- **THEN** new words are generated, the words and the fingerprint are given to the caller once, and after the words were confirmed the request carries the 32-byte public key derived from them and nothing else

#### Scenario: Registration refused
- **WHEN** the server refuses the registration
- **THEN** the refusal is reported with its cause, and nothing of the key stays in the browser

#### Scenario: Pin record
- **WHEN** the record of a user's pin is written
- **THEN** it holds the id and the public key of the recovery key and nothing of the words or the private half

### Requirement: The recovery private key lives for one operation
The system SHALL hold no reference to the private half of a recovery key or to its words once its operation has ended, and SHALL zero every buffer of key material it created or got from the crypto library, on success or failure. One recovery, one hand-out, one check of the entries and one run that carries files over are one operation each. Neither SHALL enter the personal key cache, a remembered-device record, a passkey record, browser storage, an error text or a log. Erasing is best effort.

#### Scenario: Operation ends
- **WHEN** an operation that derived the recovery key ends, with a result or with an error
- **THEN** the buffers the operation held are zeroed and no later call can use the key without the words

#### Scenario: Error raised
- **WHEN** an operation with the recovery key fails
- **THEN** the text of the error carries neither a word of the secret nor a byte of the key

#### Scenario: Browser storage after an operation
- **WHEN** a recovery key was registered or checked, or a recovery, a hand-out or a check of the stored entries was run, on a device that remembers the user's personal key and has a passkey enrolled
- **THEN** IndexedDB, localStorage and sessionStorage hold nothing derived from the recovery secret

#### Scenario: Page reloaded
- **WHEN** the page is reloaded after an operation with the recovery key
- **THEN** the next operation needs the 24 words again

#### Scenario: Personal key locked or unlocked
- **WHEN** the user's personal key is locked, unlocked or expires while a recovery key operation runs
- **THEN** neither key affects the other

#### Scenario: Recovery of one user
- **WHEN** a recovery administrator returns access to the files of one user
- **THEN** the words are typed once for that recovery, and the key is gone when it ends

#### Scenario: Hand-out after a recovery
- **WHEN** a recovery administrator hands file keys to a member of a room right after a recovery of a user
- **THEN** the words are asked for again

#### Scenario: Personal key cache
- **WHEN** the modules that cache the personal key, remember a device or hold a passkey are inspected
- **THEN** none of them imports the module that holds the private half of the recovery key

#### Scenario: Run that carries files over
- **WHEN** the run ends, is stopped or fails
- **THEN** the former key is gone, and the next run asks for both phrases again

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

The system SHALL take the recovery key of the portal (its id, public key and state) from the files settings it already loads, and SHALL treat a portal whose settings carry none as having no recovery key. It SHALL compute the fingerprint of that key in the browser, as the fingerprint of a personal key. A key whose state is not active, or whose public key is not 32 bytes, SHALL NOT count as active. Being active is no statement of trust.

#### Scenario: Settings without the key
- **WHEN** the files settings carry no recovery key
- **THEN** the portal counts as having no recovery key

#### Scenario: Active key
- **WHEN** the files settings carry a recovery key in the active state
- **THEN** its id, public key and the fingerprint computed from the public key are available to the client

#### Scenario: State the client does not know
- **WHEN** the recovery key comes with a state other than active or disabled
- **THEN** the key is kept for display and MUST NOT count as active

#### Scenario: Malformed public key
- **WHEN** the public key of the recovery key does not decode to 32 bytes
- **THEN** the key MUST NOT count as active

#### Scenario: Key changed while the page is open
- **WHEN** the portal announces a change of its recovery key to an open page
- **THEN** the page reads the files settings again and holds their key, or no key, without a reload

#### Scenario: Settings read again with the same key
- **WHEN** the files settings are read again and carry the recovery key the client already holds as active
- **THEN** the active key stays available at every moment of the read, and MUST NOT be absent in between

#### Scenario: Disabled key
- **WHEN** the files settings carry the recovery key in the disabled state
- **THEN** the key does not count as active, its fingerprint is available to the tab of the organization key, and the page prepares no file for it

#### Scenario: Key deleted
- **WHEN** the files settings read again carry no recovery key
- **THEN** the portal counts as having no recovery key

### Requirement: Nothing changes on a portal without a recovery key
The system SHALL NOT send a new request, show a new dialog or show a new text on a portal whose files settings carry no recovery key. The requests of an upload, a download, an invitation, a link and a re-wrap SHALL be the ones sent before this change. The one exception is the tab of the portal settings, shown on a self-hosted portal to the portal owner and to the recovery administrators the list names, where the key is created.

#### Scenario: Upload without a recovery key
- **WHEN** a member uploads a file into a private room on a portal without a recovery key
- **THEN** the requests sent, in their order and with their bodies' fields, are those of an upload before this change

#### Scenario: Page opened without a recovery key
- **WHEN** a user opens a private room on a portal without a recovery key
- **THEN** no request names the recovery key, and no dialog, notice or text about it is shown

#### Scenario: Key unlocked without a recovery key
- **WHEN** a user unlocks the personal key on a portal without a recovery key
- **THEN** no pin record is requested or written, no report of uncovered files is requested, and no pass runs

#### Scenario: Keys management without a recovery key
- **WHEN** a user opens Keys management on a portal without a recovery key
- **THEN** the page is the one shown before this change, with no block about a recovery key

#### Scenario: Accounts list without a recovery key
- **WHEN** the portal owner or an administrator opens the accounts list on a portal without a recovery key
- **THEN** no request names a recovery administrator, and the menu of a user holds no new entry

#### Scenario: File opened without a recovery key
- **WHEN** a member opens a file of a private room on a portal without a recovery key, on a device that holds no pin of one
- **THEN** the file key is released as before this change, with the same requests

#### Scenario: Portal settings without a recovery key
- **WHEN** an administrator who is neither the portal owner nor named in the list of recovery administrators opens the Security category of the portal settings on a portal without a recovery key
- **THEN** the tabs are those before this change

#### Scenario: Nobody appointed
- **WHEN** a portal has no recovery key and its list of recovery administrators is empty
- **THEN** nobody but the portal owner sees the tab, and nobody but the owner on that tab sends a request that names a recovery administrator

#### Scenario: Own entry that does not open without a recovery key
- **WHEN** a member's own entry of a file does not open on a portal without a recovery key
- **THEN** the file fails to open as before this change, and no request removes the entry

### Requirement: A recovery key is registered only after its words are confirmed
The system SHALL create the recovery key in three steps: generate the words and derive the public key, show the words and have some of them typed back, and only then send the public key. It SHALL register only a key its own generation step issued on this page, and only once the words of that key were confirmed. The private half SHALL be erased in the first step.

#### Scenario: Words generated
- **WHEN** the first step has run
- **THEN** the words and the fingerprint are available for display and no request has been sent

#### Scenario: Words typed back wrongly
- **WHEN** the words typed for the positions asked differ from the generated ones
- **THEN** the key is not confirmed and no request is sent

#### Scenario: Registration before confirmation
- **WHEN** registration is asked for a generated key whose words were not confirmed
- **THEN** it is refused and no request is sent

#### Scenario: Key the generation step did not issue
- **WHEN** registration is asked for anything but a key the generation step issued on this page
- **THEN** it is refused, so that MUST NOT become a way to register a key from words a caller supplies

#### Scenario: Words confirmed
- **WHEN** the words were confirmed and registration is asked
- **THEN** one request carries the 32-byte public key and nothing else, and the id the server issued is returned

### Requirement: A registration whose answer is lost is settled from the files settings
The system SHALL, when the answer to the registration of a recovery key does not arrive or has a status of 5xx, read the files settings again and decide by the public key they carry: the same key is a success, no key means the same public key is sent again, and another key is reported to the portal owner as a key that is not the one just shown. It SHALL NOT generate new words to repeat a registration.

#### Scenario: Settings carry the same public key
- **WHEN** the answer is lost and the settings read again carry the public key that was sent
- **THEN** the creation ends as a success with the id of the settings

#### Scenario: Settings carry no key
- **WHEN** the answer is lost and the settings read again carry no recovery key
- **THEN** the same public key is sent again, and the words the owner confirmed stay the secret of the key

#### Scenario: Settings carry another key
- **WHEN** the answer is lost and the settings read again carry a different public key
- **THEN** the owner is told that the portal has another recovery key and that the words shown do not belong to it, and nothing is sent again

#### Scenario: Answer of 5xx
- **WHEN** the registration is answered with a status of 5xx and the settings read again carry the public key that was sent
- **THEN** the creation ends as a success with the id of the settings

#### Scenario: Pressed again after the key was stored
- **WHEN** the first request of a registration is answered 409 and the settings carry the public key that was sent
- **THEN** the creation ends as a success, and nobody else is named as the creator of the key

#### Scenario: Settings that cannot be read
- **WHEN** the answer is lost and a read of the settings fails too
- **THEN** the read counts as one that found no key, the same public key is sent again, and the owner is told of a failure only when the requests are used up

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

### Requirement: The recovery key is pinned per user under a constant name
The system SHALL pin the recovery key of the portal per current user under one constant name, in the store that holds the pins of peers, and never under the id of the key. A recovery key that differs from the pin in its public key or its id SHALL be a changed key, never a first sight. The pin SHALL be made and compared only while the personal key is unlocked. A pin that cannot be read or stored SHALL leave the key untrusted.

#### Scenario: First sight
- **WHEN** an active recovery key is seen by a user who has no pin and no record of one
- **THEN** it is pinned before any entry is written for it

#### Scenario: Same key seen again
- **WHEN** the recovery key of the settings equals the pin
- **THEN** it is trusted without a notice or a dialog

#### Scenario: New id on the same portal
- **WHEN** the settings carry a recovery key with another id or another public key than the pin
- **THEN** it is a changed key and MUST NOT be pinned as first seen

#### Scenario: Pin store cannot be read
- **WHEN** the pin cannot be read or stored
- **THEN** the recovery key is not trusted and no entry is written for it

#### Scenario: Personal key locked
- **WHEN** the personal key is locked
- **THEN** no pin is made, no record is requested and no notice or dialog about the recovery key is shown

### Requirement: The pin of the recovery key is recorded for the user's other devices

The system SHALL keep the pin as a record sealed to the user's own key and stored on the server: the id and the public key of the pinned key, the origin of its trust, the decision about existing files, the mark of the first-sight notice and the time of writing. A record that does not open SHALL give no trust and SHALL be replaced only by an answer of the user. The record SHALL be requested and written only on a portal with a recovery key and while the personal key is unlocked.

#### Scenario: Record written at first sight
- **WHEN** the recovery key is pinned at first sight
- **THEN** a record naming it, with the origin seen for the first time, no decision about existing files and the mark of whether the notice was shown, is sealed and stored

#### Scenario: Second device
- **WHEN** a device without a pin reads a record that opens and names the recovery key of the settings
- **THEN** the key is pinned and trusted with no dialog, the decision of the record applies, and no notice is shown unless the record says none was shown yet

#### Scenario: Record names another key
- **WHEN** a device without a pin reads a record that opens and names another key than the settings carry
- **THEN** it is a changed key, not a first sight

#### Scenario: Record that does not open
- **WHEN** the record is malformed or does not open with the user's key
- **THEN** a device without a pin behaves as at first sight, and a device whose pin equals the key of the settings keeps trusting it with the decision it remembers

#### Scenario: Record older than the device's pin
- **WHEN** the device holds a pin of another key and the record naming the key of the settings was written before the last record the device opened or wrote
- **THEN** the record MUST NOT replace the pin, and the key is a changed key

#### Scenario: Record cannot be read
- **WHEN** the request for the record fails
- **THEN** a key equal to the device's pin stays trusted for new files, no first sight is declared, and the pass over existing files does not start

#### Scenario: Record that does not open is kept
- **WHEN** the page starts, pins a key at first sight or shows the notice while the stored record does not open
- **THEN** no request writes a record

#### Scenario: User answers while the record does not open
- **WHEN** the user confirms the key or decides about existing files
- **THEN** a new record is written in place of the one that does not open

#### Scenario: No record
- **WHEN** the server holds no record for the user
- **THEN** a device without a pin behaves as at first sight and writes the record

### Requirement: A record stored elsewhere is read again
The system SHALL, when the server announces that the user's record of the recovery key was stored, read the record again and decide the trust of the key anew, while the page holds a recovery key and the personal key is unlocked. It SHALL write the record only when what it would write differs from the record it read.

#### Scenario: Decision made in another tab or on another device
- **WHEN** the user allows existing files elsewhere while this page is open and unlocked
- **THEN** this page reads the record again, applies the decision, and the pass over existing files may start from it

#### Scenario: Change trusted elsewhere
- **WHEN** the user trusts a changed recovery key elsewhere while this page waits for the same change
- **THEN** this page reads the record again and trusts the new key without its dialog

#### Scenario: Announcement while locked or without a key
- **WHEN** the announcement comes while the personal key is locked or the page holds no recovery key
- **THEN** no request is made

#### Scenario: Own write announced back
- **WHEN** the page's own write of the record is announced to it
- **THEN** it reads the record once more and writes nothing

### Requirement: A changed recovery key is used only after the user confirms it
The system SHALL NOT write an entry for a recovery key that differs from the user's pin, on upload, creation, copy or in the pass, until the user accepted the change. An accepted key SHALL replace the pin and the record, and a change accepted on one device SHALL be honoured on another through a record whose origin is confirmed. A refused change SHALL stay refused for the page.

#### Scenario: Upload while a change waits
- **WHEN** a file is uploaded while a changed recovery key is not confirmed
- **THEN** the upload succeeds and no entry for the recovery key is written

#### Scenario: Change accepted
- **WHEN** the user accepts the changed key
- **THEN** the pin and the record name the new key, the record names the origin confirmed, and the next upload writes an entry for it

#### Scenario: Change refused
- **WHEN** the user refuses the changed key
- **THEN** the pin and the record are unchanged, and no entry is written for the new key

#### Scenario: Accepted on another device
- **WHEN** a device with a pin of the former key reads a record that names the key of the settings, has the origin confirmed and is not older than the last record the device knows
- **THEN** the new key is pinned and trusted without a dialog

#### Scenario: Seen for the first time on another device
- **WHEN** a device with a pin of the former key reads a record that names the key of the settings with the origin seen for the first time
- **THEN** no entry is written for that key until the user confirmed the change on this device

### Requirement: Existing files are covered only after one confirmation
The system SHALL NOT write an entry for the recovery key to a file that existed before, unless the user confirmed once that the organization may open the files made earlier. The decision SHALL be kept in the record, for every device of the user, and next to the device's pin. It SHALL carry over to a changed key the user accepts. Where no record opens, the decision the device remembers SHALL count, and only a device that remembers none SHALL ask.

#### Scenario: Not asked yet
- **WHEN** the recovery key is trusted and the user gave no decision
- **THEN** new files get the entry and no existing file does

#### Scenario: Allowed
- **WHEN** the user allows it
- **THEN** the record holds the decision and the pass over existing files may start

#### Scenario: Declined
- **WHEN** the user declines
- **THEN** the record holds the decision, the pass does not start, and the question is not raised again on its own

#### Scenario: Changed key accepted after allowing
- **WHEN** a user who allowed existing files accepts a changed recovery key
- **THEN** the record names the new key with the decision allowed, no question is raised, and the pass goes on with the new key

#### Scenario: Changed key accepted after declining
- **WHEN** a user who declined accepts a changed recovery key
- **THEN** the decision stays declined and no existing file is covered

#### Scenario: Changed key accepted with no record
- **WHEN** a user accepts a changed recovery key on a device that remembers the decision allowed, and no record opens at that moment
- **THEN** the decision allowed is carried to the new key and written into the new record, and no question is raised

#### Scenario: Device that remembers no decision
- **WHEN** no record opens on a device that holds no decision
- **THEN** new files get the entry, no existing file does, and the user is asked

#### Scenario: Decision changed on another device while no record opens
- **WHEN** the user changed the decision on another device and this device can open no record
- **THEN** this device acts on the decision it remembers, until a record opens

#### Scenario: Changed key not accepted yet
- **WHEN** a user who allowed existing files has not accepted a changed recovery key
- **THEN** no existing file gets an entry for the new key

### Requirement: Upload, creation and copy write an entry for the trusted recovery key

The system SHALL add one version 3 entry for the recovery key to a file it uploads, creates or copies into a private room, while that key is active, pinned and no change waits: recipient id and key id are the id of the recovery key, and the maker inside the wrap is the uploader. The entry SHALL be sent apart from the uploader's own entry, once more after a failure that may pass, and its failure SHALL NOT fail or remove the upload.

#### Scenario: Upload with a trusted recovery key
- **WHEN** a member uploads a file into a private room on a portal whose recovery key the member's browser trusts
- **THEN** the file gets the entries of the uploader, the members and the covering links as before, and one version 3 entry for the recovery key

#### Scenario: Creation and copy
- **WHEN** a member creates a file in a private room or copies one into it
- **THEN** the new file gets one entry for the recovery key, as an uploaded file does

#### Scenario: Entry skipped or already stored
- **WHEN** the answer names the id of the recovery key among the skipped ids or among the entries already stored
- **THEN** the upload is a success and nothing is reported to the user

#### Scenario: Entry refused
- **WHEN** the server refuses the entry for the recovery key, or its second write fails too
- **THEN** the uploaded file stays with the entries of the uploader and the members, and the upload is a success

#### Scenario: Entry sent again
- **WHEN** the first write of the entry gets no answer, or an answer with 429 or 5xx
- **THEN** it is sent once more, and not a third time

#### Scenario: Key no longer trusted before the entry is sent again
- **WHEN** the first write failed and the recovery key stopped being trusted meanwhile
- **THEN** the entry is not sent again

#### Scenario: Key not trusted
- **WHEN** the recovery key is not active, not pinned, or a change of it waits for the user
- **THEN** no entry for it is written and the requests of the upload are those of a portal without a recovery key

#### Scenario: Public key the wrap refuses
- **WHEN** the public key of the recovery key is one the key exchange refuses
- **THEN** no entry is written and no file key is sent anywhere for it

#### Scenario: Upload while the trust is being decided
- **WHEN** an upload ends while the trust of the recovery key is still being decided, right after the personal key was unlocked
- **THEN** the entry waits for that decision for five seconds at most and is written when the key is trusted; the shares of the members do not wait

### Requirement: Invitation, link creation and member re-wrap write no entry for the recovery key
The system SHALL NOT add an entry for the recovery key when a member is invited, a link is created or files are re-wrapped for members. The recovery key SHALL NOT be treated as a member: no name is requested for its id, and it appears in no message about skipped or unreachable members.

#### Scenario: Member invited
- **WHEN** a member is invited into a private room on a portal with a trusted recovery key
- **THEN** the file-key writes of the invitation carry the entries of members and links only

#### Scenario: Link created
- **WHEN** a link is created for a private room or one of its items
- **THEN** the file-key writes carry no entry for the recovery key

#### Scenario: Id of the recovery key in an answer
- **WHEN** an answer names the id of the recovery key among skipped ids
- **THEN** no profile is requested for that id and no message names it as a member

### Requirement: Existing files are covered by a pass in the background

The system SHALL, once the recovery key is active and pinned, existing files are allowed and the personal key is unlocked, go through the private rooms the user may create in: per room, read the files without an entry for the recovery key page by page, read the user's own entries of a page in one request, wrap in the browser, and write the entries in one request. Its state SHALL live on the server only.

#### Scenario: Rooms covered without being opened
- **WHEN** the pass has ended without interruption
- **THEN** the report of every room the user may create in lists no file the user holds a key for, and the user opened none of those rooms

#### Scenario: Decision missing or declined
- **WHEN** existing files are not allowed
- **THEN** no report is requested and nothing is written

#### Scenario: Room where the user cannot create
- **WHEN** the user is a viewer of a private room
- **THEN** no request of the pass names that room

#### Scenario: Archived room
- **WHEN** a private room of the user is archived
- **THEN** no request of the pass names that room

#### Scenario: File refused by the server
- **WHEN** the item of a file carries a refusal with status 403 or 400
- **THEN** that file is not sent again in this run, and the other files of the batch are covered

#### Scenario: File the server could not store
- **WHEN** the item of a file carries a refusal with status 500
- **THEN** that file is tried again later, and MUST NOT be counted as refused for good

#### Scenario: Entry already stored
- **WHEN** the item of a file names the recovery key among the entries already stored
- **THEN** the file counts as covered

#### Scenario: Own entry that does not open
- **WHEN** the user's own entry of a file does not open
- **THEN** the file is left as it is, no dialog is shown, and the pass goes on with the next file

#### Scenario: Interrupted pass
- **WHEN** the page is closed in the middle of a room and opened again
- **THEN** the pass starts from the report of each room, and no mark of progress is kept on the device

#### Scenario: Recovery key changes during the pass
- **WHEN** the recovery key of the settings stops being the pinned one while the pass runs
- **THEN** the pass stops before the next write

#### Scenario: Entry the user wrote
- **WHEN** the user's own entry of a file was written by the user
- **THEN** the file is covered with no request for its content

#### Scenario: Entry somebody else wrote
- **WHEN** the user's own entry was written by another member, and its key decrypts the name in the header of the file
- **THEN** the file is covered

#### Scenario: Entry of somebody else that does not fit the file
- **WHEN** the key from the entry does not decrypt the name in the header
- **THEN** no entry for the recovery key is written for the file, and the pass goes on

#### Scenario: Header that cannot be read
- **WHEN** the header bytes of the file cannot be read or hold no name
- **THEN** the file is left for the next run and MUST NOT be reported as damaged

#### Scenario: Room with nothing to cover
- **WHEN** the report of a room names no file
- **THEN** no other request of the pass names that room

#### Scenario: Key trusted while an earlier run is ending
- **WHEN** the user trusts the changed recovery key, or the key is enabled or the personal key unlocked again, before the run that stops for it has ended
- **THEN** the pass runs once more after that run, for the key trusted now

#### Scenario: Decision taken back and given again
- **WHEN** the user declines existing files and allows them again on the same page
- **THEN** the pass runs once more, for the files uploaded meanwhile too

### Requirement: The client shows a pass that writes as an operation
The system SHALL show, in the client, a run of the pass that writes entries in the panel of operations with the text Common:ReEncryptingFiles, as the re-wrap for invited members is shown, and SHALL show nothing for a run with nothing to write.

#### Scenario: Pass with files to write
- **WHEN** a run of the pass writes its first batch
- **THEN** the panel of operations shows Common:ReEncryptingFiles with the share of the rooms done, until the run ends

#### Scenario: Nothing to write
- **WHEN** the reports of every room name no file
- **THEN** no operation is shown

#### Scenario: Pass that did not reach every file
- **WHEN** a run that wrote entries was stopped, by a lock of the personal key, a change of the recovery key or a refused write, or could not read a room, or the server refused or did not store a file
- **THEN** the operation ends as one with an error, not as one done

### Requirement: The pass takes the personal key anew for every batch
The system SHALL read the unlocked personal key from its cache for each batch of the pass and SHALL NOT keep it between batches, suspend the auto-lock or ask the user to unlock. A lock SHALL stop the pass at the boundary of a batch.

#### Scenario: Key locked during the pass
- **WHEN** the personal key is locked, by the user or by the auto-lock, while a batch is processed
- **THEN** no further batch is started, and no unlock dialog is raised by the pass

#### Scenario: Auto-lock during a long pass
- **WHEN** the pass runs longer than the auto-lock timeout with no user activity
- **THEN** the key locks as it would without the pass

#### Scenario: Key unlocked again
- **WHEN** the key is unlocked after a pass stopped
- **THEN** the pass starts again from the report

### Requirement: One tab runs the pass at a time
The system SHALL run the pass in one tab of the user per portal at a time, by a lock of the browser shared by the tabs of the origin. A tab that does not get the lock SHALL NOT run the pass and SHALL NOT queue for it. A browser without such a lock SHALL run no pass.

#### Scenario: Two tabs unlocked
- **WHEN** two tabs of the user fulfil the conditions of the pass at the same time
- **THEN** one of them sends the requests of the pass and the other sends none

#### Scenario: Tab with the lock closed
- **WHEN** the tab that runs the pass is closed
- **THEN** another tab may run it the next time its conditions are checked

### Requirement: The pass does not rewrite entries issued by the organization
The system SHALL write, in the pass, entries for the recovery key only, and SHALL leave every entry of a user or a link as it is. It SHALL open a user's entry issued by the organization under the same check as every reader. An entry the pass opened counts as opened for its replacement by the user's own entry, which is a write apart from the pass.

#### Scenario: Batch written by the pass
- **WHEN** the pass writes a batch
- **THEN** every entry in it is a version 3 entry for the recovery key, and no entry of a user or a link is sent

#### Scenario: Entry issued with the former key
- **WHEN** the recovery key was changed, and the user's entry of a file was issued with the former key, which the user confirmed on the device
- **THEN** the pass covers the file for the present key

#### Scenario: Entry issued with a former key that was not confirmed
- **WHEN** the device holds no confirmed pin of the former key that issued the entry
- **THEN** the pass writes nothing for the file and goes on with the next one

### Requirement: The editor and the link visitor page take no part in recovery-key trust
The system SHALL NOT, in the editor or on the page of a link visitor, pin the recovery key, request or write its record, show a notice, a dialog or a block about it, write an entry for it, replace or remove an issued entry or run the pass, whether or not the portal has a recovery key. Both SHALL open a file key issued by the organization by reading the device's confirmed pin only. On the page of a link visitor this holds by its address alone.

#### Scenario: Encrypted file opened in the editor
- **WHEN** a user opens an encrypted file in the editor on a portal with a recovery key that changed
- **THEN** the file opens as before, with no notice, dialog or request about the recovery key

#### Scenario: Link visitor
- **WHEN** a visitor opens the external link of a private item
- **THEN** no request names the recovery key or its record, and nothing about it is shown

#### Scenario: Issued file in the editor on a pinned device
- **WHEN** a user opens in the editor a file whose entry was issued with the recovery key the device pinned and confirmed
- **THEN** the file opens, no entry is written and nothing about the recovery key is shown

#### Scenario: Issued file in the editor on a device without a pin
- **WHEN** a user opens such a file in the editor on a device that holds no pin of the recovery key
- **THEN** the file does not open, no dialog about the recovery key is shown, and no record is requested

#### Scenario: Issued file in the editor on a device that only saw the key
- **WHEN** a user opens such a file in the editor on a device that pinned the key at first sight and did not confirm it
- **THEN** the file does not open and no dialog about the recovery key is shown

#### Scenario: Link visitor signed in with an unlocked key
- **WHEN** a signed-in user with an unlocked personal key opens the page of a link visitor on a portal with a recovery key
- **THEN** no notice is shown, no pin record is requested and no pass starts

#### Scenario: Link visitor reads an issued file
- **WHEN** a signed-in user reads on the page of a link visitor a file whose own entry was issued by the organization
- **THEN** no entry is written in its place and no entry is removed

### Requirement: No protection against a recovery key substituted at first sight
The system SHALL NOT protect a user against a server that presents a recovery key of its own the first time that user's browser sees one: the key is pinned without a question, and the files uploaded afterwards get an entry for it. The fingerprint shown to the user is the only means to compare the key outside the portal. A server that withholds or returns an earlier record SHALL cause a question at most, never a silent change of a device's pin.

#### Scenario: Key supplied by the server at first sight
- **WHEN** the server presents, to a user with no pin and no record, a recovery key that is not the organization's
- **THEN** it is pinned as first seen, the notice shows its fingerprint, and new files get an entry for it

#### Scenario: Record withheld from a device with a pin
- **WHEN** the server returns no record to a device whose pin differs from the key of the settings
- **THEN** the key-change dialog is shown and no entry is written for the new key unless the user accepts it

### Requirement: A pin record says how the recovery key came to be trusted
The system SHALL write into every pin record of the recovery key the origin of its trust: seen for the first time, or confirmed by the user with the fingerprint shown. A record that carries no origin SHALL be read as seen for the first time. A device that holds the pin of another key SHALL follow only a record whose origin is confirmed; a device without a pin SHALL follow a record of either origin.

#### Scenario: Record written at first sight
- **WHEN** the recovery key is pinned at first sight, in the client or in the SDK
- **THEN** the record names the origin seen for the first time

#### Scenario: Record written after the user's confirmation
- **WHEN** the user trusts a key in a dialog that shows its fingerprint
- **THEN** the record names the origin confirmed

#### Scenario: Record of the earlier format
- **WHEN** a record written before this change opens
- **THEN** its key, decision, notice mark and time are read as before, and its origin is seen for the first time

#### Scenario: Pinned device and a record seen for the first time elsewhere
- **WHEN** a device with the pin of one key opens a record that names the key of the settings with the origin seen for the first time
- **THEN** the key of the settings is a changed key, the dialog is due, and the pin MUST NOT be replaced

#### Scenario: Origin that is neither value
- **WHEN** a record opens whose origin is no known value
- **THEN** it counts as no record

### Requirement: A pin record older than the last one the device knows is ignored
The system SHALL remember on the device the time of writing of the last pin record it opened and took or wrote itself, and SHALL treat a record with an earlier time as no record. A device that remembers no such time SHALL use the last sight of its pinned key in its place. A record the device writes SHALL NOT carry a time earlier than the one it remembers.

#### Scenario: Earlier record returned
- **WHEN** the record the server returns was written before the last record this device opened or wrote
- **THEN** its key, its decision and its notice mark are not applied, and the pass over existing files MUST NOT start from it

#### Scenario: Earlier record that allowed existing files
- **WHEN** the device last wrote a record with the decision declined and then reads an earlier record with the decision allowed
- **THEN** the decision stays declined

#### Scenario: Device pinned before this change
- **WHEN** a device whose pin holds no remembered time reads a record
- **THEN** the record is compared with the last sight of the pinned key

#### Scenario: Clock behind
- **WHEN** the device's clock is behind the time it remembers
- **THEN** the record it writes carries a time later than the remembered one

### Requirement: A newer record that names another key is answered by reading the settings again
The system SHALL, when the device's pin equals the recovery key of the settings and a pin record that is not older than the last one the device knows names another key, read the files settings again and SHALL NOT write the record. While the settings still carry the pinned key it SHALL keep trusting it for new files by the device's pin.

#### Scenario: Settings moved on
- **WHEN** the settings read again carry the key the record names
- **THEN** trust is decided anew for that key, by the record

#### Scenario: Settings unchanged
- **WHEN** the settings read again still carry the pinned key
- **THEN** the key stays trusted for new files, and the record is not overwritten

#### Scenario: Two devices with different keys
- **WHEN** two devices of one user hold the pins of different keys and both pages are open
- **THEN** neither writes the record in answer to the other's

### Requirement: Trust in the recovery key ends with its conditions

The system SHALL stop writing entries for the recovery key the moment the files settings carry no key, the key is not active, the key differs from the trusted one, or the personal key is locked: on upload, creation and copy, and in the pass before its next write. Files issued with a key the user confirmed on the device SHALL go on opening, unless the words of that key may be known to others.

#### Scenario: Key removed from the settings
- **WHEN** the files settings read again carry no recovery key
- **THEN** the next upload writes no entry for the former key

#### Scenario: Key no longer active
- **WHEN** the recovery key of the settings comes with a state other than active
- **THEN** no entry is written for it and the pass stops

#### Scenario: Personal key locked during the pass
- **WHEN** the personal key is locked while the pass runs
- **THEN** no further batch is written, and the page holds no trusted recovery key

#### Scenario: Personal key unlocked again
- **WHEN** the personal key is unlocked again
- **THEN** trust is decided anew from the pin and the record

#### Scenario: Key disabled during the pass
- **WHEN** the key is disabled on another screen while the pass or a recovery runs
- **THEN** the pass and the recovery stop before their next write

#### Scenario: Issued file while the key is disabled
- **WHEN** a device with a confirmed pin reads an issued file while the key is disabled
- **THEN** the file opens

#### Scenario: Key enabled again
- **WHEN** the portal owner enables the key and the device pinned it before
- **THEN** entries for new files are written again with no dialog, and the pass covers the files uploaded meanwhile

#### Scenario: Key changed during the pass
- **WHEN** the key is changed on another screen while the pass or a recovery runs
- **THEN** both stop before their next write

#### Scenario: Another key in the settings
- **WHEN** the settings come with another key than the trusted one, and the decision about it is still running
- **THEN** no entry is written for the former key

### Requirement: A replaced recovery key stops being active at once
The system SHALL stop counting a recovery key as active as soon as the files settings carry another key, and SHALL count the new key as active only once its fingerprint is computed. When the server names the id of the recovery key among the recipients it skipped in a file-key write, the system SHALL read the files settings again. Ids of the recovery key SHALL be compared without regard to case.

#### Scenario: Fingerprint of the new key not computed
- **WHEN** the settings carry another key and its fingerprint cannot be computed
- **THEN** no key is active, and the former key MUST NOT stay active

#### Scenario: Key id among the skipped
- **WHEN** a file-key write answers with the id of the recovery key among the skipped recipients
- **THEN** the files settings are read again, and the file is not counted as covered

#### Scenario: Id in another case
- **WHEN** the server names the id of the key in another letter case than the settings
- **THEN** it is the same key

#### Scenario: Key id among the skipped in a batch of the pass
- **WHEN** the answer to a batch of the pass names the id of the recovery key among the skipped recipients of its files
- **THEN** the files settings are read again once for the batch, and the pass stops with no further write

### Requirement: An earlier trust decision does not replace a later state
The system SHALL NOT publish the outcome of a trust decision that started before the user answered a dialog, saw the notice or gave the decision about existing files on that page, and SHALL NOT write a pin record from it. Once the files settings name another recovery key, an answer, a notice or a decision about the key before it SHALL NOT end the trust decision about the new key, and the first-sight notice SHALL name only the key the trust decision was made for.

#### Scenario: Change refused while a read is running
- **WHEN** the user refuses a changed key while an earlier read of the record is still running
- **THEN** the refusal stands for the page, and the dialog is not raised again by that read

#### Scenario: Decision given while a read is running
- **WHEN** the user declines existing files while an earlier read is still running and returns the decision allowed
- **THEN** the page holds the decision declined, and no pass starts

#### Scenario: Another key in the settings while the page answers for the one before it
- **WHEN** the files settings name another recovery key while the shown notice, a decision or an answer about the key before it is being recorded
- **THEN** the page comes to the trust state of the new key, and no notice names the new key as seen for the first time

### Requirement: The pass asks for the decision before every batch
The system SHALL, before every batch of the pass over existing files, check that the recovery key is still the trusted one, that the pin record was read and that existing files are allowed, and SHALL end the run otherwise. A write the server refuses as a whole SHALL end the run. A page of the report that is empty or whose last id is not greater than the id asked after SHALL end the room.

#### Scenario: Decision withdrawn during the pass
- **WHEN** the user declines existing files on another device while the pass runs
- **THEN** no batch is written after the record was read again

#### Scenario: Write refused
- **WHEN** the server refuses a batch write as a whole
- **THEN** no further request of the pass is made in this run

#### Scenario: Report that does not move on
- **WHEN** a page of the report ends with an id that is not greater than the id it was asked after
- **THEN** the pass leaves that room and goes on with the next

### Requirement: A file key issued by the organization opens only with the pinned recovery key

The system SHALL treat a version 2 wrap whose sender is the id of a recovery key the device pinned, or of a current or former one in the files settings the page holds, as issued by the organization, and SHALL open it only with the public key the device pinned under that very id and whose trust is confirmed. It SHALL NOT use a key the server lists under that id, SHALL NOT pin a key under that id as a peer, and SHALL NOT ask the peer key-change question for it.

#### Scenario: Wrap of the pinned key
- **WHEN** a user's entry of a file was issued with the recovery key the device pinned and the trust of that pin is confirmed
- **THEN** the file key is released

#### Scenario: Pin seen for the first time
- **WHEN** the entry was issued with the recovery key the device pinned at first sight, and the trust was not confirmed since
- **THEN** the file key MUST NOT be released by that pin alone

#### Scenario: Key listed under the same id
- **WHEN** the entry names the id of the recovery key as its sender, and the keys of the room or of the file hold a public key under that id
- **THEN** that key MUST NOT be tried, and nothing is pinned under that id

#### Scenario: Wrap of a key that is not pinned
- **WHEN** the entry opens with no public key the device pinned for the recovery key
- **THEN** the file key is not released and the file does not open

#### Scenario: Recovery key changed and not confirmed
- **WHEN** the entry was issued with the recovery key of the settings while the device pins the former key and the change is not confirmed
- **THEN** the file does not open until the user confirmed the change

#### Scenario: Every reader
- **WHEN** such an entry is read by the list, the viewer, a download, a copy, an invitation, a link creation, the member re-wrap or the pass
- **THEN** the same check applies before the file key is used

#### Scenario: Wrap that names another pinned key
- **WHEN** the device pinned two recovery keys and an entry names the id of one but opens with the other
- **THEN** the file key MUST NOT be released

#### Scenario: Key deleted from the portal
- **WHEN** the files settings carry no recovery key any more, and the entry names a key the device pinned and the user confirmed
- **THEN** the file opens

#### Scenario: Key deleted, device without the pin
- **WHEN** the files settings carry no recovery key and the device holds no confirmed pin under the id the entry names
- **THEN** the file does not open and no dialog about the recovery key is shown

#### Scenario: Former key the user confirmed
- **WHEN** the entry names a former key without the mark of known words, which the device pinned and the user confirmed
- **THEN** the file opens

#### Scenario: Former key on a device without its pin
- **WHEN** the entry names a former key of the files settings and the device holds no confirmed pin under that id
- **THEN** the file does not open, no dialog about the recovery key is shown, and nothing is pinned under that id

#### Scenario: Files settings not read yet
- **WHEN** a page of the client, of the SDK or of the editor reads such an entry while its files settings are being read
- **THEN** the check waits for that read and decides by the keys it names

#### Scenario: Files settings not read
- **WHEN** the files settings were not asked for yet or their read failed, and the entry names a key the device pinned
- **THEN** the file key MUST NOT be released, the answer is that the check is unavailable, and nobody is asked about the key

### Requirement: An issued file key waits for a confirmed pin of the recovery key

The system SHALL, on a device that holds no confirmed pin of the recovery key that issued it, open a file key issued by the organization only after the trust was confirmed: by the user's own pin record that opens, names the key of the settings and has the origin confirmed, or by the user's confirmation in a dialog that shows the fingerprint of that key. Without either the file SHALL NOT open. The dialog SHALL be raised by the client only.

#### Scenario: Own record names the key
- **WHEN** the device has no confirmed pin and the user's record opens, names the recovery key of the settings and has the origin confirmed
- **THEN** the key is pinned as confirmed and the file opens with no dialog

#### Scenario: Own record of a key seen for the first time
- **WHEN** the user's record opens and names the recovery key of the settings with the origin seen for the first time
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: No record
- **WHEN** the device has no pin and no record opens
- **THEN** the dialog with the fingerprint is shown, and the file key is not released before the answer

#### Scenario: Pinned at first sight on this device
- **WHEN** the device pinned the key of the settings at first sight and reads an issued file key
- **THEN** the dialog with the fingerprint is shown, and new files go on getting an entry for the key whatever the answer

#### Scenario: Confirmed
- **WHEN** the user trusts the key in that dialog
- **THEN** the key is pinned, the device and the record name the origin confirmed, and the file opens

#### Scenario: Not confirmed
- **WHEN** the user does not trust the key or closes the dialog
- **THEN** the file does not open, the origin stays as it was, and the page does not ask again on its own

#### Scenario: Asked again after the user's own action
- **WHEN** the user did not trust the key and then opens, downloads, copies or moves an encrypted file on the same page
- **THEN** the next read of an issued file key shows the dialog again, one time for that action

#### Scenario: Several files at once
- **WHEN** several issued files are read while the dialog is open
- **THEN** one dialog is shown, and its answer settles all of them

#### Scenario: Disabled key
- **WHEN** the recovery key of the settings is disabled and an issued file is read on a device without a confirmed pin
- **THEN** the same dialog is shown, and trusting the key opens the file and writes no entry for the key

#### Scenario: Confirmed in another tab
- **WHEN** the user confirms the key in another tab or on another device while the dialog is open
- **THEN** the dialog closes, the file opens, and this page writes no second record

### Requirement: An opened issued entry is replaced by the user's own entry
The system SHALL, in the client, after it opened entries issued by the organization, write the user's own entry in their place, several files in one read and one write, with the personal key taken from its cache. An entry the server does not let the user replace SHALL stay issued and keep opening by the pin, with no error and no new attempt on that page. An issued entry that nothing opened SHALL NOT be rewritten, and an entry that is already the user's own SHALL NOT be written or counted.

#### Scenario: List of a room opened
- **WHEN** the names of fifty files with issued entries are decrypted for a list
- **THEN** their own entries are written in one request, not one per file

#### Scenario: Entry replaced
- **WHEN** an issued entry was replaced
- **THEN** the file opens with the user's own entry, and its entry for the recovery key stays as it is

#### Scenario: Personal key locked
- **WHEN** the personal key is locked before the write
- **THEN** nothing is written, and no unlock is asked for

#### Scenario: Member without the right to add content
- **WHEN** the server refuses the replacement because the user may not add content to the room
- **THEN** the file still opens with the issued entry, no error is shown, and the write is not sent again on this page

#### Scenario: File never opened
- **WHEN** a file with an issued entry is opened neither by the user nor by the pass
- **THEN** no write names it, and the entry stays issued

#### Scenario: File opened by the pass
- **WHEN** the pass opened an issued entry to prepare the file for the present recovery key
- **THEN** the user's own entry is written in its place, as after an opening by the user

#### Scenario: Same file opened in two tabs
- **WHEN** two tabs of the user open the same issued file and the first has replaced its entry
- **THEN** the second writes nothing for that file and does not count it

### Requirement: A recipient whose entry the caller may not replace keeps it
The system SHALL treat a recipient the server names as refused in the answer of a file-key write, of one file or of a batch, as a recipient that already holds its entry: the upload, the invitation, the link creation and the re-wrap SHALL complete for the other recipients, SHALL NOT count that recipient as left without access, SHALL NOT report a failure for it and SHALL NOT send that recipient's entry again in the same operation. No interface SHALL be shown for it.

#### Scenario: Upload with a refused recipient
- **WHEN** the write of an upload answers with one member among the refused recipients
- **THEN** the upload succeeds, the other members get their entries, and no error is shown

#### Scenario: Invitation with a refused recipient
- **WHEN** the re-wrap after an invitation answers with a refused recipient for some files
- **THEN** the invitation completes and the re-wrap is not repeated for that recipient

#### Scenario: Answer without the list
- **WHEN** the answer of a write carries no list of refused recipients
- **THEN** the operation behaves as before this change

### Requirement: The private half of the recovery key is held by one recovery session
The system SHALL derive the private half of a recovery key only from words that derive its published key, and SHALL keep it inside one session that serves one operation: a recovery of one user, a hand-out to one member of one room, a check of the stored entries, or carrying files over. The session SHALL give its holder no way to read the key or a file key. It SHALL be closed, and the key zeroed, when the operation ends, when it is stopped and when the page is closed or hidden for unloading.

#### Scenario: Words of another key
- **WHEN** the words derive a public key other than the published one
- **THEN** no session is opened and nothing derived is kept

#### Scenario: Stopped
- **WHEN** the administrator presses the stop control during a recovery, a hand-out or a check
- **THEN** the session is closed, and no further file key can be issued or checked without the words

#### Scenario: Recovery ended
- **WHEN** the recovery of the user ends, with a result or with an error
- **THEN** the session is closed

#### Scenario: Page closed
- **WHEN** the tab is closed or reloaded during a recovery, a hand-out or a check
- **THEN** the key is zeroed before the page goes, and the page opened again asks for the words

#### Scenario: Next user
- **WHEN** the administrator starts the recovery of another user
- **THEN** the words are asked for again

#### Scenario: Entry checked
- **WHEN** the session checks a stored entry against the header of its file
- **THEN** its holder learns whether the entry opens the file and gets neither the file key nor the name of the file

#### Scenario: Files carried over
- **WHEN** files are carried over from the former key
- **THEN** the session holds the private half of the former key only, and the new words are checked against the current key and dropped before the first request for an entry

### Requirement: Access is returned to a user from the organization's entries

The system SHALL, in a recovery, read room by room the files that need access and have an entry for the recovery key, open each entry with the session, compare its key with the header of the file, wrap it for the user's active key, chosen as the user's own client chooses it, as a version 2 wrap whose sender is the recovery key, and write one entry per file in batches per room. Its state SHALL live on the server only. A file with a bad entry SHALL NOT be written and SHALL be counted apart.

#### Scenario: Files returned
- **WHEN** a recovery ends without interruption
- **THEN** the user opens the returned files with the personal key they hold now

#### Scenario: User with several keys
- **WHEN** the user holds more than one key pair
- **THEN** every entry is written for the pair the user's own client unlocks, and for no other

#### Scenario: File of an author who replaced the key
- **WHEN** the user's entry of a file was written by an author who has replaced the own key since
- **THEN** the file is returned like any other

#### Scenario: Interrupted recovery
- **WHEN** a recovery is interrupted and started again
- **THEN** the words are asked for again, and only the files not yet returned are read

#### Scenario: Entry that does not open
- **WHEN** the organization's entry of a file does not open with the session
- **THEN** the file is counted as not returned, and the recovery goes on with the next file

#### Scenario: Wrap for the user's key fails
- **WHEN** the file key cannot be wrapped for the user's key
- **THEN** nothing is written for that file, and it is counted as not returned

#### Scenario: Batch sent twice
- **WHEN** a write is repeated after its answer was lost and the server answers that the files need no access
- **THEN** those files count as returned, and the recovery goes on

#### Scenario: Key changed during a recovery
- **WHEN** the server answers 409 for a file, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, the files of that batch do not count as returned, and nothing more is written

#### Scenario: Key changed before the entries were read
- **WHEN** an entry does not open with the session, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, nothing is written for that batch, and none of its files counts as returned

#### Scenario: Key changed before the files were carried over
- **WHEN** a room ends with fewer files returned than the server had counted as recoverable, because the server lists or gives no entry for them any more, and the settings read again name another recovery key than the one of the session
- **THEN** the recovery ends as interrupted, and no further room is read

#### Scenario: Entry gone while the key stays
- **WHEN** the server gives no entry for a file it has listed, and the settings read again name the key of the session
- **THEN** the file is counted as not returned, and the recovery goes on with the next room

#### Scenario: Nothing kept in the browser
- **WHEN** a recovery ended on a device that remembers the administrator's personal key and has a passkey enrolled
- **THEN** IndexedDB, localStorage and sessionStorage hold nothing derived from the recovery secret and no mark of the recovery

#### Scenario: Entry with the key of another file
- **WHEN** the entry opens and its key does not decrypt the name in the header of the file
- **THEN** nothing is written for the file, and it is counted as having a bad entry

#### Scenario: Header without a name, or not given
- **WHEN** the header of a file holds no name, or the server gives none for it
- **THEN** the file is returned and counted among those not checked

#### Scenario: Header request failed
- **WHEN** the request for the header bytes of a batch fails
- **THEN** no file of the batch is counted as bad; the room is reported as not finished

#### Scenario: One room fails
- **WHEN** the server refuses a room in the middle of a recovery
- **THEN** the recovery goes on with the next room, and its end names the rooms that were not finished

#### Scenario: Archived room
- **WHEN** the user has files to return in an archived room
- **THEN** they are returned like those of any other room

#### Scenario: Own access
- **WHEN** a recovery administrator returns the access to themselves
- **THEN** the returned files open on the page without a reload

#### Scenario: User who lost one of the rooms during the write
- **WHEN** the server refuses the entries of a room because the user stopped reading it during the write
- **THEN** these files are counted as not returned, and the recovery goes on with the next room

### Requirement: Issued file keys use the member wrap format unchanged
The system SHALL NOT change the version 2 wrap of a member or the secret of a link for the recovery, and SHALL NOT add the recovery session, the check for an issued file key or any use of version 3 to the library built for the Document Server.

#### Scenario: Issued wrap inspected
- **WHEN** a wrap issued in a recovery is inspected
- **THEN** it is a version 2 wrap of 102 bytes whose sender id is the id of the recovery key

#### Scenario: Library exports inspected
- **WHEN** the library built for the Document Server is built after this change
- **THEN** its exports are those before this change

### Requirement: The device remembers how its pin of the recovery key came to be trusted

The system SHALL keep with every recovery key the device pinned the id of that key and the origin of its trust, seen for the first time or confirmed, and SHALL read a key without them as seen for the first time. A record that names a pinned key as confirmed SHALL raise the origin of that key alone; a record seen for the first time SHALL NOT lower it. A key pinned at first sight SHALL get entries for new files and in the pass as before.

#### Scenario: Pin made before this change
- **WHEN** a device holds a pin of the recovery key that carries no origin
- **THEN** it is read as seen for the first time

#### Scenario: Confirmed on another device
- **WHEN** a device that pinned the key at first sight opens a record that names that key with the origin confirmed
- **THEN** the device remembers the origin confirmed, and issued files open with no dialog

#### Scenario: Record seen for the first time read by a confirmed device
- **WHEN** a device whose pin is confirmed opens a record that names the same key with the origin seen for the first time
- **THEN** the device's origin stays confirmed

#### Scenario: New file on a device that only saw the key
- **WHEN** a file is uploaded on a device that pinned the key at first sight and did not confirm it
- **THEN** an entry for the recovery key is written as before

#### Scenario: Key confirmed after another
- **WHEN** the device confirmed one recovery key, and later pins its successor at first sight or confirms it
- **THEN** each key keeps an origin of its own

#### Scenario: Pins of several keys made before this change
- **WHEN** a device holds several pinned recovery keys and one id and origin for all of them
- **THEN** they count for the key pinned last, and the earlier ones are read as seen for the first time

### Requirement: The dialog for an issued file accepts no changed recovery key

The system SHALL NOT offer the dialog for an issued file, and SHALL NOT release the file key, while the key of the settings is a changed key for the device or for the user's record, or after the user refused the change on this page: a changed key is accepted by the change dialog only. The answer SHALL count for the key whose fingerprint was shown and for no other. A key this dialog pins on a device without a pin SHALL be recorded with no decision about existing files.

#### Scenario: Changed key and an issued file
- **WHEN** an issued file is read while the recovery key of the settings differs from the device's pin or from the key the user's record names
- **THEN** the dialog for an issued file is not shown, the file does not open, and the change dialog is the only way to accept the key

#### Scenario: Change refused
- **WHEN** the user refused the changed key on this page and then reads a file issued with it
- **THEN** no dialog is shown and the file does not open

#### Scenario: Key pinned by the dialog
- **WHEN** the user trusts the key in the dialog for an issued file on a device without a pin
- **THEN** the record carries no decision about existing files, so the pass does not start before the user answered that question

#### Scenario: Pinned key confirmed by the dialog
- **WHEN** the user confirms in that dialog the key the device already pinned at first sight
- **THEN** the decision about existing files and the notice mark the device remembers stay as they were

#### Scenario: Key changed while a dialog is open
- **WHEN** the recovery key of the settings changes, or the personal key is locked, while a dialog about the recovery key waits for the answer
- **THEN** the answer pins and records nothing, and the file does not open

#### Scenario: Request failed
- **WHEN** the dialog could not be shown or its answer not be stored because a request failed
- **THEN** this is no refusal, and the next issued file asks again

### Requirement: The user's own entry is wrapped for the unlocked personal key
The system SHALL wrap the user's own entry of a file, at an upload and when it replaces an issued entry, for the public half of the personal key the page unlocked, and SHALL take from the server's list of the user's keys only the id of that pair. When the list names no pair with that public key, the own entry SHALL NOT be written.

#### Scenario: List names another pair first
- **WHEN** the server's list of the user's keys holds a pair other than the unlocked one
- **THEN** the own entry is wrapped for the unlocked pair and carries its id

#### Scenario: Unlocked pair not in the list
- **WHEN** the list holds no pair with the public key of the unlocked personal key
- **THEN** no own entry is written, and an upload ends as an upload whose own entry could not be written

### Requirement: File keys are handed to a member the organization added

The system SHALL, after a recovery administrator added a member to a private room, hand that member the file keys of that room only, by the run of a recovery: the entries of the recovery key opened with the session, wrapped for the member's active key as version 2 wraps whose sender is the recovery key, one entry per file, by the same comparison with the file. A file without an entry for the recovery key and a file with a bad one SHALL be counted apart as not handed over.

#### Scenario: Keys handed over
- **WHEN** the hand-out ends without interruption
- **THEN** the member opens the files of the room that had an entry for the recovery key

#### Scenario: Other rooms of the member
- **WHEN** the member needs access to files of another room
- **THEN** the hand-out writes nothing for that room

#### Scenario: File without an entry for the recovery key
- **WHEN** a file of the room has no entry for the recovery key
- **THEN** it is counted as not handed over, and nothing is written for it

#### Scenario: Interrupted hand-out
- **WHEN** a hand-out is interrupted and started again
- **THEN** the words are asked for again, and only the files the member still lacks are read

#### Scenario: Bad entry
- **WHEN** the key from the entry of a file does not decrypt the name in its header
- **THEN** nothing is written for the file, and it is counted apart from the files without an entry

#### Scenario: Member of an archived room
- **WHEN** an administrator hands keys to a person who already is a member of an archived room
- **THEN** the keys are handed over, and no member is added

### Requirement: Stored entries of the recovery key are checked against the files
The system SHALL, in a check run by a recovery administrator, read room by room the entries stored for the key of the session, named in every read, with the header bytes of their files, and decrypt the name in each header with the file key from the entry. An entry that opens and decrypts the name is good; one that does not open, or whose key fails on the name, is bad. A file whose header holds no name, or cannot be read, SHALL be counted as not checked and SHALL NOT be counted as bad.

#### Scenario: Entry made with the key
- **WHEN** an entry holds the file key of its file, wrapped for the recovery key
- **THEN** it is counted as good

#### Scenario: Entry with another file key
- **WHEN** an entry opens with the session and its key does not decrypt the name of the file
- **THEN** it is counted as bad, with the id of the user who wrote it

#### Scenario: Entry that does not open
- **WHEN** an entry does not open with the session
- **THEN** it is counted as bad, with the id of the user who wrote it

#### Scenario: Header without a name
- **WHEN** the header of a file holds no encrypted name
- **THEN** the file is counted as not checked

#### Scenario: Name that does not fit
- **WHEN** the encrypted name of a file is longer than the header bytes the server gives hold
- **THEN** the file is counted as not checked

#### Scenario: Nothing kept of the files
- **WHEN** an entry was checked
- **THEN** the file key is wiped, and the page keeps neither the key nor the decrypted name

#### Scenario: Key replaced while the check reads
- **WHEN** the recovery key is replaced while a check of the former one runs
- **THEN** no entry stored for the new key is read by that check or counted as bad

### Requirement: The check deletes nothing on its own
The system SHALL NOT ask the server to delete an entry of the recovery key during the check. It SHALL delete the entries it found bad only after the recovery administrator confirmed the deletion in a separate step that names their number and takes the password of the administrator's own account, and SHALL NOT delete a good entry or one it did not check.

#### Scenario: Check ended with bad entries
- **WHEN** a check ends and found bad entries
- **THEN** no request has deleted anything

#### Scenario: Deletion confirmed
- **WHEN** the administrator confirms the deletion with the password of the own account
- **THEN** the bad entries are deleted room by room, at most 200 of a room in one request, and their files are reported as files without an entry for the recovery key again

#### Scenario: Deletion not confirmed
- **WHEN** the administrator closes the result without confirming
- **THEN** every entry stays as it was

#### Scenario: Password refused
- **WHEN** the server refuses the password sent with the deletion, or answers that further attempts are blocked, each told by the type of the error and not by its text
- **THEN** the whole deletion stops, no further request is sent, and every entry not deleted yet stays as it was

#### Scenario: Room refused in a deletion
- **WHEN** the server refuses the deletion for one room for another reason than the password
- **THEN** the entries of that room stay, and the deletion goes on with the next room

#### Scenario: Deletion names the key of the check
- **WHEN** the client asks the server to delete entries a check found bad
- **THEN** every request names the recovery key the check was made for

#### Scenario: Entry stored again since the check
- **WHEN** an entry the check found bad was stored again or removed before the deletion is confirmed
- **THEN** no request names its file, and it is no longer listed as bad

### Requirement: The time of the check is written only after a full pass

The system SHALL ask the server to record a check, with the id of its recovery key, only when it read every private room, archived ones included, to its end without a refused request, and no damaged entry it found is left. The time sent SHALL be the one the server named with the first page of rooms the check read, unchanged, also after an interruption. Any other check SHALL record no time. When the server does not record the time, the position of the check SHALL stay for the next run.

#### Scenario: Full pass
- **WHEN** a check read every room to its end and found no damaged entry
- **THEN** one request records the time the check began

#### Scenario: Check gone on with after an interruption
- **WHEN** an interrupted check is started again and reads the remaining rooms
- **THEN** the time recorded is the one its first run began at

#### Scenario: Stopped check
- **WHEN** the administrator stops a check
- **THEN** no time is recorded

#### Scenario: Archived room
- **WHEN** the list names an archived room
- **THEN** its entries are checked like those of any other room

#### Scenario: Room refused
- **WHEN** the server refuses the entries or the headers of a room
- **THEN** the check goes on with the next room and records no time at its end

#### Scenario: Recovery key replaced during the check
- **WHEN** the server answers that the key the check names is not the current one
- **THEN** no time is recorded or shown, and the files settings are read again

#### Scenario: Damaged entry found
- **WHEN** a check read every room to its end and found an entry that does not open its file
- **THEN** no time is recorded while such an entry is left

#### Scenario: Damaged entries deleted
- **WHEN** every damaged entry such a check found was deleted
- **THEN** one request records the time the check began, and no room is read again for it

#### Scenario: Time that could not be saved
- **WHEN** the server fails to record the time of a full check, and the check is started again within 24 hours
- **THEN** no room read before the saved position is read again, and the time is asked for once more

### Requirement: An interrupted check goes on from where it stopped

The system SHALL keep in the browser, per user and recovery key, the position of a running check: the room, the last file, the counts, and the bad entries with their authors and digests. A check started again SHALL ask for the words and go on from the first listed room whose id is not below the saved one. The position SHALL be dropped when the check ends, unless its time could not be saved, and ignored when over 24 hours old or of another recovery key. It SHALL hold no word, key or file name.

#### Scenario: Page reloaded during a check
- **WHEN** the page is reloaded in the middle of a check and the check is started again
- **THEN** the words are asked for again, the rooms already read are not read again, and the saved room is read after the saved file

#### Scenario: Saved room no longer listed
- **WHEN** the room of the kept position was removed meanwhile
- **THEN** the check goes on with the next listed room of a higher id

#### Scenario: Recovery key replaced meanwhile
- **WHEN** the kept position belongs to another recovery key than the settings carry
- **THEN** it is dropped and the check starts from the first room

#### Scenario: What the position holds
- **WHEN** the storage of the browser is inspected during a check
- **THEN** it holds ids, counts and digests of the stored bad entries only, and nothing derived from the recovery secret

#### Scenario: Position older than a day
- **WHEN** a check is started more than 24 hours after the last position was saved
- **THEN** the position is dropped and the check starts from the first room

#### Scenario: Position without a time
- **WHEN** the kept position does not name when it was saved or when its check began
- **THEN** it is dropped like an old one

#### Scenario: Check started in a second tab
- **WHEN** a check is started while another tab of the user runs one
- **THEN** it starts from the first room, and neither reads nor writes the kept position

### Requirement: An own entry that does not open stays until the user decides

The system SHALL leave a user's own file-key entry on the server when it does not open, whatever the reason, and SHALL report the file as closed to that user. It SHALL send no request that removes the entry unless the user asked for it in the dialog made for that.

#### Scenario: Entry that opens with no sender key
- **WHEN** the user's entry for the unlocked pair opens with none of the keys pinned or listed for its sender
- **THEN** the file is reported as closed, and no request removes the entry

#### Scenario: Author with a new key, reader on a new device
- **WHEN** an author replaced the personal key and the reader opens the list on a device that never pinned the former one
- **THEN** no request removes the reader's entry

#### Scenario: Editor, link visitor and SDK
- **WHEN** such an entry is read in the editor, on the page of a link visitor or in the SDK
- **THEN** no request removes it

### Requirement: A former key whose words may be known opens no issued file
The system SHALL release no file key issued with a former recovery key that the files settings mark as possibly known to others, whatever pin the device holds, in the client, in the editor and in the SDK. A device that read the mark SHALL keep it with the pin for good. An entry the user's own client has already put in the place of an issued one SHALL go on opening.

#### Scenario: Marked key
- **WHEN** an entry names a marked former key that the device pinned and the user confirmed
- **THEN** the file key MUST NOT be released, and no dialog offers to trust that key

#### Scenario: Mark missing later
- **WHEN** a device that read the mark gets files settings without it
- **THEN** the file key MUST NOT be released

#### Scenario: Page open during the change
- **WHEN** the key is changed with the mark while a room is open
- **THEN** the settings are read again, and an issued file opened after that stays closed

#### Scenario: Own entry
- **WHEN** the user opened the issued file before the change and the own entry took its place
- **THEN** the file opens

#### Scenario: Issued again
- **WHEN** an administrator returned the file with the current key and the user confirmed that key
- **THEN** the file opens

### Requirement: Files are carried over from the former key with both phrases
The system SHALL carry files over only after the words of the former key derive its public key and the words of the current key derive the public key of the files settings. It SHALL then go through the rooms of the portal that have files resting on the former key only, archived ones included, open each entry with the session of the former key, wrap the file key for the current recovery key as a version 3 wrap made by the administrator, and write the entries in batches per room.

#### Scenario: All files carried over
- **WHEN** a run ends without a refusal and without a bad entry
- **THEN** no file rests on the former key only, and every file that was prepared can be recovered with the new words

#### Scenario: New words of another key
- **WHEN** the new words do not derive the public key of the files settings
- **THEN** no entry is requested and nothing is written

#### Scenario: Former words of another key
- **WHEN** the former words do not derive the public key of the former key
- **THEN** no entry is requested and nothing is written

#### Scenario: Administrator who is no member
- **WHEN** the administrator is a member of none of the rooms
- **THEN** the files are carried over all the same, and the administrator gets no entry of any file

#### Scenario: Room refused
- **WHEN** the server refuses a request for one room
- **THEN** the room is named as not finished and the run goes on with the next one

#### Scenario: Another key during the run
- **WHEN** the server answers that the current key is another one
- **THEN** the run stops before its next write

### Requirement: An entry of the former key is compared with its file before it is carried over
The system SHALL compare the file key of each entry of the former key with the header of its file before it writes. A file whose entry does not open, or whose key does not decrypt the name in the header, SHALL NOT be written and SHALL be counted as bad with the author of the entry. A file whose header holds no name SHALL be carried over and counted as not checked. A failed request for headers SHALL leave the room not finished.

#### Scenario: Entry with the key of another file
- **WHEN** the key from an entry does not decrypt the name in the header
- **THEN** no entry for the current key is written for the file, and the result names it as bad with its author

#### Scenario: Entry that does not open
- **WHEN** an entry does not open with the session of the former key
- **THEN** the same applies

#### Scenario: Header without a name
- **WHEN** the header of a file holds no name
- **THEN** the file is carried over and counted as not checked

#### Scenario: Headers not given
- **WHEN** the request for the headers fails
- **THEN** nothing of that batch is written, and none of its files is counted as bad

### Requirement: Carrying over goes on from what the server still lists
The system SHALL keep no progress of a run in the browser. A run started again SHALL ask for both phrases and read only the files the server still lists as resting on the former key. A file that got an entry for the current key from somebody else meanwhile SHALL count as done.

#### Scenario: Interrupted run
- **WHEN** the page is closed in the middle of a run and the run is started again
- **THEN** files carried over before are not read again, and no storage of the browser holds a mark of the first run

#### Scenario: Member and administrator at the same time
- **WHEN** a member uploads or prepares a file for the current key while the run carries it over
- **THEN** one entry for the current key is stored, the file counts as done, and the entry of the former key is still there

#### Scenario: Two administrators
- **WHEN** two administrators run it at the same time
- **THEN** neither run fails and every file has one entry for the current key

### Requirement: Carrying over deletes nothing and writes nothing for a user
The system SHALL NOT, while it carries files over, ask the server to delete an entry of the former key, and SHALL NOT write or replace an entry of a user or a link. An entry issued to a user with the former key SHALL be issued anew only by a recovery of that user, with the fingerprint of the user's key compared as in every recovery.

#### Scenario: Run ended
- **WHEN** a run has carried every file over
- **THEN** every entry of the former key is still stored, and no request named a user as a recipient

#### Scenario: Issued entry
- **WHEN** a user holds an entry issued with the former key
- **THEN** it is unchanged after the run

### Requirement: A key changed without the former words is covered by the members
The system SHALL let the key be changed when the former words are lost. The files SHALL then get entries for the new key from the browsers of the members who hold their keys, by the pass over existing files, once each member trusts the new key and allows existing files. A file no such member holds a key for SHALL stay without one.

#### Scenario: Member who allowed existing files
- **WHEN** a member who allowed existing files accepts the new key
- **THEN** the pass covers the files of the rooms the member may create in, those resting on the former key included

#### Scenario: Member who did not accept the new key
- **WHEN** a member refused the new key or did not answer
- **THEN** no entry is written by that member for either key, and the files stay in the number of files not prepared

#### Scenario: Archived room
- **WHEN** a file resting on the former key lies in an archived room
- **THEN** no member prepares it until the room is restored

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

### Requirement: The recovery key does not resist a quantum computer
The system SHALL NOT claim that the entries of the recovery key stay closed to somebody with a quantum computer. The key agreement of the entries gives no such protection, and one recovery key opens every covered file. The version and the suite named in an entry leave room for another suite later.

#### Scenario: Entry of another version or suite
- **WHEN** an entry carries a version or a suite the client does not know
- **THEN** it does not open, and it is not read as an entry of the present one

### Requirement: A checked entry is not proof that the content opens
The system SHALL NOT present an entry that passed the check of the prepared files as proof that the content of the file can be recovered: the check compares the entry with the name in the header of the file and reads no content. A file without such a name is returned to a user without this comparison.

#### Scenario: Result of the check
- **WHEN** the check ends
- **THEN** the good entries are named as entries that passed the check, and nothing says that the content of their files was read

### Requirement: The words of the recovery key are entered on a page the server delivers
The system SHALL NOT protect the 24 words against the code of the page they are entered on: the page comes from the portal's server, as every page of private rooms does. It SHALL keep to what a page can keep: nothing of the words is sent or stored, and the private half lives for one operation.

#### Scenario: Words entered for an operation
- **WHEN** a recovery administrator enters the 24 words
- **THEN** no request carries them, and nothing derived from them is left in the storage of the browser

### Requirement: A former key whose words may be known is not accepted again
The system SHALL accept no recovery key of the files settings that the device pinned and marked as a former one whose words may be known to others, by its id or by its public half. It SHALL ask nobody about that key, SHALL write nothing for it, neither an entry nor a pin nor the user's record, and no record of the user SHALL settle it, in the client and in the SDK. Files SHALL go on opening, uploading and downloading by the user's own entries.

#### Scenario: Marked key in the settings
- **WHEN** the files settings name a marked key as the recovery key, and it is the key the device saw last
- **THEN** new files get no entry for it, the pass over existing files does not start, and no dialog offers to trust it

#### Scenario: Record that confirms the marked key
- **WHEN** a newer record of the user names the marked key as confirmed
- **THEN** the key MUST NOT be accepted

#### Scenario: Marked key under another id
- **WHEN** the settings name the public half of a marked key under a new id
- **THEN** the key MUST NOT be accepted

#### Scenario: Another key after it
- **WHEN** the administrator replaces the marked key with a new one
- **THEN** the new key is met as any changed key
