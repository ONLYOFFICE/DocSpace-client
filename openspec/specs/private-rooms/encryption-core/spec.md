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
The system SHALL NOT synchronise peer-key pins between devices and SHALL NOT consult a key-transparency log; each device builds its own pins.

#### Scenario: Key accepted on one device
- **WHEN** a changed peer key is accepted on device A
- **THEN** device B still shows the key-change dialog for the same peer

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
