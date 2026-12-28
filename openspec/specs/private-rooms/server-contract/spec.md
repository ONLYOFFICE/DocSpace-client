# Server Contract Specification

## Purpose
Lists the server behaviour the private-rooms client relies on: the key-envelope endpoints, the per-file access entries, the encrypted upload session, room creation rules and the editor and conversion guards. Requirements are written on "the server" so a backend change that breaks one is visible as a spec violation; the MSW handlers used by the client E2E suite mirror these rules and have contract tests against the C# code. Every requirement describes what the ../server implementation actually does, looked up with CodeGraph and read in the source; nothing here is inferred from client code or guessed. Implementation: client packages/shared/api/privacy/index.ts and packages/shared/api/files/index.ts; server products/ASC.Files/Server/Api/{PrivacyRoomController,FilesController,SecurityController,UploadController,VirtualRoomsController,EditorController}.cs, Core/Core/FileStorageService.cs, Core/Core/Entries/EncryptionKeyPairDto.cs, Core/Core/Dao/TeamlabDao/FileDao.cs, Core/Core/Security/FileSecurity.cs, Core/Core/EF/DbFileKeys.cs; mocks packages/shared/__mocks__/handlers/{privacyroom,files}.

## Requirements

### Requirement: Key envelope creation
The server SHALL store a new encryption key envelope for the calling user on a create request and answer 201 with the caller's full key set; it SHALL answer 409 and store nothing when the id is already in the caller's set, and 400 when either key half is missing or blank.

#### Scenario: First key created
- **WHEN** a user with no keys posts an envelope
- **THEN** the envelope is stored, an audit event for key creation is written and the full key list is returned

#### Scenario: Duplicate id
- **WHEN** a user posts an envelope whose id is already in their set
- **THEN** the server answers 409 and nothing is stored

### Requirement: Key envelope replacement
The server SHALL replace an existing envelope of the calling user on an update request and SHALL answer 404 when the id is not in the caller's set; an update SHALL NOT insert a new envelope.

#### Scenario: Known id
- **WHEN** a user puts an envelope with an id they own
- **THEN** the stored envelope is replaced and an audit event for key update is written

#### Scenario: Unknown id
- **WHEN** a user puts an envelope with an id they do not own
- **THEN** the server answers 404 and stores nothing

### Requirement: Key envelope listing and deletion
The server SHALL return all envelopes of the calling user on a list request (no response value at all when the user never stored a key), and SHALL delete one envelope by id with 204, answering 404 for an id the caller does not own.

#### Scenario: Delete own key
- **WHEN** a user deletes an envelope by its id
- **THEN** the envelope is removed, an audit event for key deletion is written and the response is empty

#### Scenario: Delete foreign key
- **WHEN** a user deletes an id that belongs to another user
- **THEN** the server answers 404

### Requirement: Room member public keys
The server SHALL return, on the room access request, one entry per key of each room member shared directly as a user who has stored keys, with the private half only on the caller's own entries; it SHALL answer 404 for an unknown room, 400 for a room that is not private, and 403 when the caller cannot read the room or holds no key there.

#### Scenario: Member keys listed
- **WHEN** a room member requests the room's access keys
- **THEN** the response lists the public keys of members with stored keys, with their ids; members reached only through a group and members without keys are absent

### Requirement: File public keys
The server SHALL return, for one file in a private room, active or archived, the keys of every user holding a share record of their own (not a group or a link) on the file or on a folder above it up to the room, plus the room's owner; it SHALL NOT return a user without access to the room, the file's creator included. It SHALL skip users without stored keys, keep the private half only on the caller's entries, and answer 415 outside a private room. Access entries are not consulted.

#### Scenario: Keys of a file
- **WHEN** a reader of the file requests its public keys
- **THEN** every user who reaches the file through a user share and has stored keys is returned, whether or not an access entry exists for them

#### Scenario: File in an archived private room
- **WHEN** a reader requests the public keys of a file in an archived private room
- **THEN** the keys are returned as for a file in an active private room, and the server MUST NOT answer 415

#### Scenario: Room owner who did not create the file
- **WHEN** the public keys of a file that another member created are requested, and the room owner has stored keys
- **THEN** the room owner's keys are in the answer

#### Scenario: Creator who left the room
- **WHEN** the public keys of a file are requested after its creator left the room
- **THEN** the creator's keys MUST NOT be in the answer

### Requirement: File access entries read
The server SHALL return, for one file the caller can read, the calling user's own key pairs and the wrapped file keys stored for the caller, and SHALL NOT return wraps that belong to other users; it answers 403, not 404, for a missing or unreadable file.

#### Scenario: Caller reads access
- **WHEN** a user with read access requests the access entries of an encrypted file
- **THEN** the response holds the caller's key pairs and the caller's wrapped file keys only

### Requirement: File access entries write
The server SHALL store the submitted entries of the listed users who can read the file, one entry per user and file, keeping every other user's entry, and SHALL answer the ids of the users it skipped because they cannot read the file, and the ids whose stored entry it kept. It SHALL do so only when the caller can read the file and create content in its parent room, which is private; otherwise it SHALL answer 403 and store nothing. Each listed user SHALL be checked on a fresh read of the file.

#### Scenario: Authorised write
- **WHEN** a room member with create rights submits entries for users who can all read the file
- **THEN** the submitted entries are stored for those users and no id is reported as skipped

#### Scenario: Non-private parent room
- **WHEN** the file's parent room is not private
- **THEN** the write is refused with 403

#### Scenario: Listed user cannot read the file
- **WHEN** one submitted entry names a user without read access to the file, listed before or after a member
- **THEN** the entries of the other users are stored, that user is reported as skipped, and no entry is stored for them

#### Scenario: Every listed user skipped
- **WHEN** no submitted entry names a user who can read the file
- **THEN** nothing is stored, every id is reported as skipped and no audit event is recorded

#### Scenario: User left out of the write
- **WHEN** a write does not list a user who already holds an entry on the file
- **THEN** that user's entry stays as it was

#### Scenario: Write that names members and links only
- **WHEN** a write carries no entry for the recovery key
- **THEN** every submitted entry of a user who can read the file replaces the stored one, and the list of entries already stored is empty

#### Scenario: Write that names the recovery key
- **WHEN** a write carries an entry for the id of the recovery key
- **THEN** that entry follows "The entry of the recovery key is written once per file" and the entries of the users are stored as before

### Requirement: One access entry per user and file
The server SHALL keep at most one access entry per (file, user) pair; a second entry for the same user on the same file SHALL NOT be stored.

#### Scenario: Two entries for one user
- **WHEN** a write lists the same user twice for one file
- **THEN** the whole write is refused and the stored entries stay unchanged

### Requirement: Encrypted flag on file update
The server SHALL accept an encrypted flag on the file-content update request, require edit rights, and store the uploaded bytes as a new version carrying that flag. An update without the flag of an encrypted file, or of a file in a private room, SHALL be refused with 403 and store nothing, so encrypted content never becomes an open file.

#### Scenario: Encrypted update
- **WHEN** a client updates a file's content with the encrypted flag set
- **THEN** the new version is stored and marked encrypted

#### Scenario: Update without the flag
- **WHEN** a client updates the content of an encrypted file, or of a file in a private room, without the encrypted flag
- **THEN** the server answers 403 and no version is stored

### Requirement: Encrypted upload session
The server SHALL accept an encrypted flag when an upload session is created, SHALL accept sequential chunk posts on the session, and SHALL finalise the file on the finalize request or on the last chunk.

#### Scenario: Encrypted session
- **WHEN** a client creates an upload session with the encrypted flag and posts the chunks in order
- **THEN** the resulting file is marked encrypted; its title is the submitted name after invalid-character replacement and truncation, renamed only on a title clash

### Requirement: Private room creation requires keys
The server SHALL refuse with 403 a room creation request that sets the private flag when the caller has no stored key record or an empty key set, and SHALL refuse the flag with 400 on third-party storage, on the AI hub room types, on an AI agent, on the public and the form-filling room types, and on a room made from a template. It SHALL otherwise store the room with the requested room type and the private setting.

#### Scenario: Caller without keys
- **WHEN** a user without encryption keys creates a private room
- **THEN** the server answers 403

#### Scenario: Caller who deleted all keys
- **WHEN** a user whose key set is empty creates a private room
- **THEN** the server answers 403

#### Scenario: Caller with keys
- **WHEN** a user with encryption keys creates a private room
- **THEN** the room is created with the requested room type and the private setting

#### Scenario: Third-party room created as private
- **WHEN** a user, with or without encryption keys, creates a room on a connected third-party storage as private
- **THEN** the server answers 400, creates no room, and the connection can still back an ordinary room

#### Scenario: AI hub room created as private
- **WHEN** a Knowledge, Instructions or AI project room creation request sets the private flag
- **THEN** the server answers 400 and creates no room

#### Scenario: AI agent created as private
- **WHEN** a user with encryption keys creates an AI agent with the private flag while the Document Server encrypts
- **THEN** the server refuses the request with 400 and creates no agent

#### Scenario: Room made from a template as private
- **WHEN** a room is created from a template with the private flag
- **THEN** the server answers 400 and creates no room

#### Scenario: Public or form-filling room created as private
- **WHEN** a room creation request sets the private flag with the public or the form-filling room type, whose rooms exist through an external link
- **THEN** the server answers 400 and creates no room

### Requirement: No edition or licence gate on private rooms
The server SHALL NOT apply an edition, licence or tariff check specific to private rooms; creating one is subject to the general room-creation rules (room-creation right, tariff room limit, quota) plus the caller's keys.

#### Scenario: Community edition
- **WHEN** a user with keys creates a private room on any edition
- **THEN** the room is created

### Requirement: Private setting is not editable
The server SHALL NOT change the private setting of a room after creation and SHALL reject with 400 a room update body that carries it; a folder inside a private room is treated as private through its parent room, while the folder's own private field reads false.

#### Scenario: Update request
- **WHEN** a room update request for a private room carries the private field
- **THEN** the server answers 400 and the private setting stays as it was

#### Scenario: Subfolder created
- **WHEN** a folder is created inside a private room
- **THEN** the server applies the room's private-room rules to it, while the folder's own private field reads false

### Requirement: Conversion forbidden for private rooms
The server SHALL refuse a conversion started through the conversion check, the document converter or a document-builder script when the source file, or the folder the result is saved to, lies in a private room, SHALL never convert an encrypted file, and SHALL refuse with 403 the copy-as-with-conversion request when the source file is marked encrypted or lies in a private room, or when the destination lies in a private room.

#### Scenario: Conversion into a private room
- **WHEN** a document-converter or document-builder result would be written into a private room
- **THEN** the operation is refused

#### Scenario: Copy-as into a private room
- **WHEN** a non-private file is copied with conversion into a private room or into a folder inside one
- **THEN** the server answers 403 and stores nothing

#### Scenario: Copy-as out of a private room
- **WHEN** an encrypted file is copied with conversion to a folder outside its room
- **THEN** the server answers 403 and creates no copy

### Requirement: PDF form detection from the encrypted header
The server SHALL decide whether an encrypted PDF is a form from the form bit in the unencrypted file header, without reading the document body.

#### Scenario: Encrypted PDF form
- **WHEN** an encrypted PDF's header has the form bit set
- **THEN** the file is reported as a form

### Requirement: Encrypted content is served to the browser as stored
The server SHALL serve the stored ciphertext of an encrypted file, unchanged, to a browser that requests the file by its address with a valid stream key.

#### Scenario: Browser fetches ciphertext
- **WHEN** the browser requests an encrypted file by its address with a valid stream key
- **THEN** the stored ciphertext is returned unchanged

### Requirement: Range requests on the file view address
The server SHALL honour a single bytes=start-end Range request on a file's view address with a 206 partial response, so the client can read the encrypted file header without downloading the whole file; storage with pre-signed addresses answers with a redirect, and a range starting at 0 records a file-read audit event.

#### Scenario: Header read
- **WHEN** the client requests the first 4 KiB of an encrypted file
- **THEN** the server returns exactly that byte range

### Requirement: Audit log scope for private rooms
The server SHALL write audit events for key envelope creation, update and deletion, for every stored file access-entry write (actor, file, the recipients whose entries were stored, the recovery key left out) and for every member revocation from a private room. It SHALL write one event when the recovery key is created, and one event per request that stored the entry of the recovery key for at least one file, with the actor and the number of files, outside the history of the file.

#### Scenario: Key events logged
- **WHEN** a user creates, replaces or deletes a key envelope
- **THEN** a matching audit event is recorded

#### Scenario: Access entries written
- **WHEN** a client writes a file's access entries and the entry of at least one user or link is stored
- **THEN** an audit event records the actor, the file and the stored recipients, and the recovery key is not among them

#### Scenario: Member revoked
- **WHEN** a member's access entries are removed from a room's files
- **THEN** an audit event records the actor, the room and the revoked user

#### Scenario: Recovery key created
- **WHEN** the portal owner creates the recovery key
- **THEN** an audit event records the creation and its actor

#### Scenario: Entries of the recovery key stored
- **WHEN** one request stores the entry of the recovery key for several files and nothing else
- **THEN** one audit event records the actor and the number of files, no event of a file-key write is recorded, and the history of the files gains nothing

### Requirement: Invitation e-mails carry the room title
The server SHALL NOT include the plaintext title of a private room or of its folders in invitation e-mails or in the letters and pushes about the room and its content; it SHALL name the room with a neutral label ("Private room") and a folder of it with another ("Private folder"), next to the link that resolves the title in the portal.

#### Scenario: Invite to a private room
- **WHEN** an invitation e-mail to a private room is sent or resent
- **THEN** the e-mail contains a link to the room and the neutral label, and not the room title

#### Scenario: Address invited without a user id
- **WHEN** the share request of a private room names an e-mail address and no user id
- **THEN** the server answers 403, since the key check runs before the address is resolved; no account is created and no letter is sent

#### Scenario: Room notices
- **WHEN** a file or folder is created or uploaded in a private room, a member's access or role changes, or the room is archived or removed
- **THEN** the letter or push names the room with the neutral label and not its title, and a folder it names with the folder label and not the folder's title

#### Scenario: What's-new letter
- **WHEN** the what's-new letter lists events of a private room
- **THEN** it names the room and its folders with the neutral label

#### Scenario: Ordinary room
- **WHEN** the same letters are sent for a room without the private setting
- **THEN** they carry its title

### Requirement: Owner change requires the new owner's keys
The server SHALL refuse with 403 an ownership change of a private room when the new owner has no encryption keys or an empty key set, and with 409, leaving the owner as it is, when the new owner, unless they created the room, holds no access entry on some encrypted file of the room, subfolders included. It SHALL let a DocSpace admin who is a member of the room change its owner and SHALL refuse one who is not.

#### Scenario: New owner without keys
- **WHEN** ownership of a private room is given to a user without keys
- **THEN** the change is refused with 403

#### Scenario: New owner with keys
- **WHEN** ownership is given to a user with keys who holds an access entry on every encrypted file
- **THEN** the room owner changes

#### Scenario: New owner missing entries
- **WHEN** ownership is given to a user with keys who lacks an access entry on an encrypted file, in the room or in a subfolder
- **THEN** the server answers 409 and the owner stays, until the entry is written and the change is asked again

#### Scenario: Room without encrypted files
- **WHEN** ownership of a private room holding plain files only is given to a user with keys
- **THEN** the room owner changes

#### Scenario: Previous owner without keys
- **WHEN** an owner whose own key set is empty gives the room to a user with keys
- **THEN** the change succeeds, since keys are demanded only of a user who first gets access

#### Scenario: Administrator who is a member hands a room over
- **WHEN** a DocSpace admin who is a member of a private room gives it to a user with keys who holds an access entry on every encrypted file
- **THEN** the room owner changes, and the room reports the right to change the owner to that administrator

#### Scenario: Administrator outside the room
- **WHEN** a DocSpace admin who is not a member of a private room asks to change its owner
- **THEN** the server answers 403

### Requirement: No administrative recovery endpoints
The server SHALL NOT expose an endpoint that gives an administrator, the portal owner included, a user's private key, a file key, or a wrapped file key stored for a user or a link. The registration of the public half of a recovery key is not such an endpoint. On a self-hosted portal with an active recovery key, a recovery administrator is given the entries stored for the recovery key and the header bytes of the files that have one, and nothing else of a file.

#### Scenario: Recovery requested
- **WHEN** a client calls an administrative recovery endpoint on a portal without a recovery key or on SaaS
- **THEN** the server refuses it and gives no key and no wrap

#### Scenario: Recovery key registered
- **WHEN** the portal owner or a recovery administrator registers the public half of a recovery key
- **THEN** the answer holds the id, the public key and the state of that key, and no private key, file key or wrap

#### Scenario: Entries of the recovery key
- **WHEN** a recovery administrator asks for the entries of a user's files or of a room
- **THEN** the answer holds entries stored for the recovery key only, and none stored for a user or a link

#### Scenario: Content of a file
- **WHEN** a recovery administrator who is no member of a room asks for bytes of its files
- **THEN** only the header bytes of files that have an entry for the recovery key are given, and never a chunk of content

### Requirement: Client calls without a server route
The client SHALL NOT depend on the per-file privacy access request used by the desktop path: that route template does not exist on the server, and the call remains in the client API module with the desktop-only caller. The client API modules SHALL hold no request for the privacy availability or for the privacy settings, which the server never had.

#### Scenario: Requests the server never had
- **WHEN** the client API modules are inspected
- **THEN** no request targets the privacy availability route or the privacy settings route

#### Scenario: Desktop per-file access call
- **WHEN** the desktop path requests per-file privacy access
- **THEN** the server answers 404

### Requirement: E2E mocks mirror the server contract
The client E2E mocks for private-room endpoints SHALL answer with the routes, status codes, response envelope and DTO fields of the server implementation, and every mock handler SHALL name the server action it mirrors. A shape that cannot be traced to the server source SHALL NOT be added to a mock.

#### Scenario: Duplicate key id
- **WHEN** an E2E spec posts a key envelope whose id is already stored
- **THEN** the mock answers 409 and stores nothing, as the server does

#### Scenario: Access entries read
- **WHEN** an E2E spec reads a file's access entries as one user
- **THEN** the mock returns only that user's wrapped keys

#### Scenario: Entry inside a room
- **WHEN** a mock returns a file or folder that lives inside a room
- **THEN** its root folder id is the Rooms section id, not the room id

### Requirement: Copy right inside archived private rooms
The server SHALL deny the copy right on a private room, on a file inside it and on a subfolder of it, to every user, room owner included, whether the room is active or archived. In an archived private room the other rights follow the rules of every archived room.

#### Scenario: File in an active private room
- **WHEN** the owner of an active private room lists its encrypted files
- **THEN** each file reports the copy right as false

#### Scenario: File in an archived private room
- **WHEN** the owner, a room manager, a content creator or an editor lists the encrypted files of an archived private room
- **THEN** each file reports the copy right as false, as it does editing, renaming, moving and deleting

### Requirement: Server-side copy out of a private room is refused
The server SHALL refuse a batch copy of a file or a folder from inside a private room to a folder outside that room, whether the room is active or archived, before the operation is queued, so no copy and no folder tree is created; it SHALL refuse a batch move or copy of a folder from outside into a private room; and only a move within the same private room SHALL pass the private-room check. A refusal before the operation is queued is a 403 with the message "Access denied".

#### Scenario: Copy out of an archived private room
- **WHEN** a member requests a batch copy of an encrypted file from an archived private room to My documents
- **THEN** the server refuses the request with 403 "Access denied", queues no operation and creates no file

#### Scenario: Copy out of an active private room
- **WHEN** a member requests a batch copy of an encrypted file from an active private room to My documents
- **THEN** the server refuses the request with 403 "Access denied" and creates no file

#### Scenario: Copy within the same private room
- **WHEN** a member requests a batch copy of an encrypted file into a subfolder of the same private room
- **THEN** the server refuses the request and creates no file

#### Scenario: Move into another private room
- **WHEN** a member of two private rooms requests a batch move of an encrypted file from one into the other
- **THEN** the server refuses the request with 403 "Access denied" and moves nothing

#### Scenario: Subfolder moved out
- **WHEN** the owner requests a batch move of a subfolder of a private room to a folder in My documents
- **THEN** the folder stays in the room and nothing appears outside

#### Scenario: Open folder moved in
- **WHEN** the owner requests a batch move of a folder from My documents into a private room
- **THEN** the folder stays outside and the room is unchanged

#### Scenario: Subfolder moved within the room
- **WHEN** the owner requests a batch move of a subfolder of a private room into another folder of the same room
- **THEN** the folder is moved

#### Scenario: Subfolder copied out of an archived private room
- **WHEN** the owner requests a batch copy of a subfolder of an archived private room to a folder outside it
- **THEN** no folder, not even an empty one, lands outside

### Requirement: Rooms list privacy filter
The server SHALL split the rooms list by the private setting:
- `searchArea=Active` returns no private room, whether the privacy filter is absent, `None` (0) or `NotPrivate` (2);
- `searchArea=Active` with `privacyFilter=Private` (1) is read as `searchArea=PrivateRooms` and returns the section;
- on every other search area the filter applies as given: `Private` only private rooms, `NotPrivate` none, absent or `None` no filter.

#### Scenario: Active rooms without a filter
- **WHEN** the rooms list is requested with `searchArea=Active` and no privacy filter
- **THEN** no room with the private setting is returned

#### Scenario: Private rooms only
- **WHEN** the rooms list is requested with `searchArea=Active&privacyFilter=Private`
- **THEN** only active rooms with the private setting are returned, as with `searchArea=PrivateRooms`

#### Scenario: Archived private rooms
- **WHEN** the rooms list is requested with `searchArea=Archive&privacyFilter=Private`
- **THEN** only archived rooms with the private setting are returned from the shared Archive

#### Scenario: Non-private rooms only
- **WHEN** the rooms list is requested with `searchArea=Active&privacyFilter=NotPrivate`
- **THEN** no room with the private setting is returned

### Requirement: Private filter drops third-party rooms
The server SHALL NOT return rooms on connected third-party storage when the rooms list is requested with `privacyFilter=Private`.

#### Scenario: User with a third-party room
- **WHEN** a user with a room on connected third-party storage requests the rooms list with `privacyFilter=Private`
- **THEN** the third-party room is not returned

### Requirement: Private rooms of others are not listed to administrators
The server SHALL NOT list a private room to a user who neither created it nor is a member of it, even in the administrator's view that otherwise lists every room in the portal. The one exception is the list a recovery administrator reads on a self-hosted portal with an active recovery key, which names each private room with its owner, marks and counts and gives no file and no member.

#### Scenario: Administrator not invited
- **WHEN** a DocSpace admin who was never invited requests the rooms list
- **THEN** private rooms created by other users are not returned, and other users' non-private rooms are

#### Scenario: Recovery administrator and the rooms list
- **WHEN** a recovery administrator who was never invited requests the rooms list
- **THEN** private rooms created by other users are not returned by that list either

### Requirement: New-items counts include private rooms
The server SHALL count new items of private rooms under the Private root: that root's new-items count, its news listing and mark-as-read on it. The Rooms root's count, news listing and mark-as-read SHALL NOT cover private rooms. When the marks of an entry of a private room are cleared for a user, the server SHALL send that user the new-items event of the Private root with the root's count after the clearing.

#### Scenario: New file in a private room
- **WHEN** a member uploads a file into a private room
- **THEN** the Private root's new-items count of the other members grows, the Rooms root's does not, and the Private root's news listing includes the file

#### Scenario: Marks of a private room cleared
- **WHEN** the new-items marks of a file or a folder of a private room are cleared for a user
- **THEN** the user receives the new-items event of the Private root carrying the count left over the user's private rooms, rooms with notifications switched off left out

### Requirement: Room socket events carry no private flag
The server SHALL send room socket events (create, update and delete of a folder) with the room's id, parent, title, room type and creator only. The private setting is not part of the payload. Archiving or restoring a room SHALL be sent as a delete from the source followed by a create in the destination.

#### Scenario: User invited into a private room
- **WHEN** a user is added to a private room
- **THEN** that user receives a create-folder event whose payload does not say the room is private

### Requirement: Server-built room links
The server SHALL build links to an active room or a folder inside one as `rooms/shared/{id}/filter?folder={id}`. Links to an archived room or a folder inside one SHALL be built as `rooms/archived/filter?folder={id}`. Private rooms SHALL get the same forms.

#### Scenario: Link to an archived private room
- **WHEN** the server builds a link to an archived private room
- **THEN** the link is `rooms/archived/filter?folder={id}`

### Requirement: Room metadata features withheld for private rooms
The server SHALL refuse with 400 a private room creation that turns content indexing on or carries a data lifetime or a watermark that is not explicitly disabled, and SHALL refuse with 400 a private room update that turns indexing on or sends an enabled lifetime or watermark, because each of them requires the server to read or transform the document content. Turning any of them off SHALL stay possible.

#### Scenario: Watermark on a private room
- **WHEN** a room update sets a watermark on a private room
- **THEN** the server refuses the update with 400 and the room is unchanged

#### Scenario: Indexing at creation
- **WHEN** a private room is created with indexing enabled
- **THEN** the server refuses the request with 400 and creates no room

#### Scenario: Lifetime without the enabled flag
- **WHEN** a private room is created with a lifetime object that does not say it is disabled
- **THEN** the server refuses the request with 400

#### Scenario: Settings turned off
- **WHEN** an update of a private room sets indexing off and a disabled lifetime and watermark
- **THEN** the update is applied

### Requirement: Encrypted file titles are validated
The server SHALL refuse with 400, when an upload session opens into a private room or a folder of one, a file name that is not an opaque identifier, a lowercase UUID optionally followed by a dot and a lowercase alphanumeric extension, so that no plaintext file name is stored for an encrypted file; an uppercase UUID or extension and a second dot count as readable.

#### Scenario: Plaintext title on an encrypted upload
- **WHEN** an upload session into a private room carries a human-readable title, an uppercase UUID or extension, or a second dot
- **THEN** the server refuses the session with 400 before any chunk

#### Scenario: Opaque title
- **WHEN** the title is a UUID followed by an extension
- **THEN** the upload is accepted

#### Scenario: Opaque title without an extension
- **WHEN** a file without an extension is uploaded encrypted under a bare UUID
- **THEN** the upload is accepted

### Requirement: Upload session abort
The server SHALL abort an open upload session on request, discarding the chunks received so far, and SHALL answer 404 for a session that does not exist, was finalised, aborted or expired. It SHALL refuse with 403 to abort a session another account opened, and SHALL answer 404 for an abort whose folder segment is not the folder the session uploads into, keeping the session open. The client SHALL call it when an encrypted upload is cancelled after its session opened.

#### Scenario: Cancelled encrypted upload
- **WHEN** the user cancels an encrypted upload after the first chunk was sent
- **THEN** the client aborts the session and no partial file remains in the room

#### Scenario: Session of another account
- **WHEN** a user asks to abort an upload session another account opened
- **THEN** the server answers 403 and the session stays open

#### Scenario: Abort through another folder
- **WHEN** an abort request names a folder other than the one the session uploads into
- **THEN** the server answers 404 and the session stays open

### Requirement: Per-file access history
The server SHALL list every stored write of a file's access entries in the file's history and in its folder's history as a "file keys issued" entry with the actor and the time, without the recipients and without the wrap content; the recipients SHALL be recorded in the audit trail only.

#### Scenario: History read
- **WHEN** a reader of an encrypted file requests its history after a key write
- **THEN** the history lists a "file keys issued" entry with the actor and the time and no recipient

#### Scenario: Write with nothing stored
- **WHEN** a key write skips every recipient
- **THEN** no history entry and no audit event is recorded

### Requirement: Administrator bypass excludes archived private rooms
The server SHALL NOT grant a portal administrator, the portal owner included, who is not a member of an archived private room any right by role alone: no read, copy or download on its files and folders, and no move, delete or index export on the room. This SHALL match an active private room. An administrator who is a member SHALL keep the rights of their own share.

#### Scenario: Non-member administrator reads an archived private room's file
- **WHEN** a portal administrator who is not a member requests a file of an archived private room by id
- **THEN** the server answers as for an entry the caller cannot read and reports no right on it

#### Scenario: Non-member administrator deletes or restores an archived private room
- **WHEN** a portal administrator who is not a member asks to delete an archived private room, or to move it back to Rooms, by id
- **THEN** the server refuses the request and the room stays where it is

#### Scenario: Member administrator
- **WHEN** a portal administrator who was invited to a private room opens it after it was archived
- **THEN** they keep the rights of their share in the room

### Requirement: Private-room events reach members only
The server SHALL send the socket events of a private room, active or archived, and of its entries only to users who can read the room, and SHALL send a webhook payload about an entry of a private room only to the subscriptions whose account can read that entry, judged for each subscription on its own. It SHALL NOT add portal administrators who are not members to the recipients, so the room title reaches no one outside the room.

#### Scenario: Private room renamed
- **WHEN** a private room is renamed or a file is added to it
- **THEN** members receive the event and a portal administrator who is not a member receives none

#### Scenario: Webhook of a folder of a private room
- **WHEN** a folder of a private room changes and a member's subscription is checked before the subscription of an account outside the room
- **THEN** the member's subscription receives the payload and the outside subscription receives none

### Requirement: Public keys of prospective members
The server SHALL return, to a caller who may change the access of an active private room, the public keys of the named portal users, members or not, with no private half on any entry, the caller's own included, so the client can verify an invitee's key before granting access. It SHALL answer 404 for an unknown room, 400 for a room that is not private, a folder inside a room or a malformed id, and 403 for a caller who cannot read the room or may not change its access.

#### Scenario: Invitee with a key
- **WHEN** a caller who may change the access of a private room asks for the keys of a portal user who is not a member and has stored keys
- **THEN** the user's public keys are returned with their ids, without the encrypted private half

#### Scenario: Caller among the candidates
- **WHEN** the caller names their own id
- **THEN** their entry is returned without the encrypted private half

#### Scenario: Caller who may not invite
- **WHEN** a member without the right to change the room's access, a non-member or an administrator who is not a member asks for keys
- **THEN** the request is refused with 403 and no key is returned

#### Scenario: Archived private room
- **WHEN** the owner of an archived private room asks for the keys of a user
- **THEN** the request is refused with 403, because the access of an archived room cannot change

### Requirement: Prospective members who cannot be invited are absent
The server SHALL leave out of the prospective-members answer, without failing the request, a named user who has no stored key or no public key, is a guest, is terminated or does not exist on the portal; a repeated id SHALL count once, and no ids SHALL answer an empty list.

#### Scenario: Invitee without a key
- **WHEN** a named user has never stored a key
- **THEN** the user is absent from the answer and the request still succeeds

#### Scenario: Guest or terminated user named
- **WHEN** a named user is a guest, is terminated or belongs to another portal
- **THEN** the user is absent from the answer and the request still succeeds

#### Scenario: Same user twice
- **WHEN** the same id is named twice
- **THEN** the user's keys are returned once

#### Scenario: No users named
- **WHEN** the request names no user
- **THEN** the answer is an empty list

### Requirement: Missing file keys of a room
The server SHALL report, to a caller who may change the access of an active private room, which of the named users, or of the room's direct members and its creator when none is named, hold no key on which encrypted files of the room, subfolders included, as identifiers only; a user who holds every key SHALL be absent, a file stored in the clear SHALL never be reported, and an id that names nobody on the portal SHALL be ignored. It SHALL apply the access rules of the prospective-members request.

#### Scenario: Member without a key on one file
- **WHEN** the owner asks for the missing keys of a member who holds no key on one encrypted file
- **THEN** the answer lists that member with that file, and lists nothing for them once the key is written

#### Scenario: No users named
- **WHEN** the owner asks without naming users
- **THEN** the room's members are checked and a user outside the room is not reported

#### Scenario: Plain file
- **WHEN** the room holds a file stored in the clear and no encrypted file
- **THEN** the answer is empty

#### Scenario: Caller who may not change access
- **WHEN** a member without that right, an administrator who is not a member, or the owner of an archived private room asks
- **THEN** the request is refused with 403

### Requirement: Saving keys keeps the user's other sign-in links
The server SHALL replace only the user's encryption key record when the user's keys are saved or deleted, and SHALL NOT remove any other account link of the user, such as a Google or SSO sign-in.

#### Scenario: User with a linked sign-in provider saves keys
- **WHEN** a user whose account is linked to a sign-in provider creates or replaces their encryption keys
- **THEN** the keys are saved, the provider link stays, the user can still sign in through it, and the user holds one encryption key record

#### Scenario: User with a linked sign-in provider deletes a key
- **WHEN** a user whose account is linked to a sign-in provider deletes an encryption key
- **THEN** the key is removed and the provider link stays

### Requirement: No external or invitation links on a private room
The server SHALL accept on an active private room, and on a folder or file inside one, only an external link that carries a link public key, a sealed private key and a proof hash, with the access to view and no download ban, from a caller who may change the access of the room, while the portal allows such links. It SHALL refuse with 403 any other external link and every invitation link. Revoking a link SHALL stay possible.

#### Scenario: External link requested
- **WHEN** a room manager requests an external link for a private room without the link's key material
- **THEN** the server refuses the request with 403 and the room has no external link

#### Scenario: Invitation link requested
- **WHEN** a room manager requests an invitation link for a private room
- **THEN** the server refuses the request with 403 and no link is created

#### Scenario: Link revoked
- **WHEN** a room manager sets the access of a link that a private room still holds to none
- **THEN** the request is accepted, the link is removed, and its sealed key and its wrapped file keys are deleted

#### Scenario: External link with key material requested
- **WHEN** a room manager requests an external link for a private item with the link's public key, sealed private key and proof hash
- **THEN** the link is stored as an ordinary link is, primary or additional within the limits of a room of the same type, with the access to view, its title, end date, limit of uses and internal flag, and whether it asks for a password

#### Scenario: Another access or a download ban requested
- **WHEN** an external link of a private item is requested with the access to comment, review, edit or fill forms, or with the download ban
- **THEN** the server refuses it with 403

#### Scenario: Malformed key material
- **WHEN** the public key or the proof hash of the request is not the canonical base64 of 32 bytes, or the sealed private key is empty or longer than 4096 characters
- **THEN** the server answers 400 and stores nothing

#### Scenario: Password sent
- **WHEN** the request of a link of a private item carries a password
- **THEN** the server answers 400 and stores nothing

#### Scenario: Id of a new link held by somebody else
- **WHEN** a new link is requested under an id that a user, a group, a share or another link holds
- **THEN** the server answers 400 and stores nothing

#### Scenario: Link of a file or a folder set by a room manager
- **WHEN** the owner or a room manager sets, reads or revokes an external link of a file or a folder of a private room
- **THEN** the request is served by the right to change the access of the room, and a member with a lower role reads no link

#### Scenario: Link read
- **WHEN** a member who may read the links of a private item reads one
- **THEN** the answer carries the public key of the link and whether it asks for a password, and neither the sealed private key nor the proof hash

#### Scenario: Portal forbids the links
- **WHEN** the portal setting for external links of private rooms is off
- **THEN** the server refuses to create one and serves none that exists

### Requirement: Room-level copies of a private room are refused
The server SHALL refuse to duplicate a private room, to save it as a room template (403) and to export its index, and SHALL report the copy, duplicate, index-export, AI chat and vectorization rights as unavailable on a private room and on every file and folder inside it, whether the room is active or archived, because each of them carries the room's structure, titles or content outside the room.

#### Scenario: Duplicate requested
- **WHEN** a room manager requests a duplicate of a private room
- **THEN** the server refuses the request and creates no room

#### Scenario: Template requested
- **WHEN** a room manager asks to save a private room as a template
- **THEN** the server refuses the request with 403 and creates no template

#### Scenario: Index export requested
- **WHEN** a caller requests the index export of a private room
- **THEN** the server refuses the request and produces no export

#### Scenario: Rights reported
- **WHEN** the owner reads a private room
- **THEN** its security reports copy, duplicate and index export as false

### Requirement: Plaintext never enters a private room
The server SHALL refuse with 403 an upload session into a private room, or into a folder of one, that is not marked encrypted, before any chunk, and SHALL refuse with 403 on the file write path any file inside a private room that is not marked encrypted, whichever route writes it, so that no new way of creating a file stores a plain one there. An ordinary room SHALL keep accepting plain files under any name.

#### Scenario: Session without the encrypted flag
- **WHEN** an upload session into a private room is opened without the encrypted flag
- **THEN** the server refuses it with 403 and no session exists

#### Scenario: Plain file created in the room
- **WHEN** a file is created in the clear in a private room or in one of its subfolders through the file creation route
- **THEN** the server refuses it with 403 and creates no file

#### Scenario: Ordinary room
- **WHEN** a plain file is created or an unencrypted session is opened in a room that is not private
- **THEN** the server accepts it as before

### Requirement: Private rooms need a Document Server that encrypts
The server SHALL refuse with 403, after the key check, the creation of a private room, and with 415 the editor configuration of an encrypted file of a private room, while the connected Document Server does not serve the crypto library the browser decrypts with.

#### Scenario: Room created without the library
- **WHEN** a user with encryption keys creates a private room and the Document Server does not serve the crypto library
- **THEN** the server answers 403 and creates no room

#### Scenario: Encrypted file opened without the library
- **WHEN** the editor configuration of an encrypted file of a private room is asked for and the Document Server does not serve the crypto library
- **THEN** the server answers 415

### Requirement: Audit trail names a private room neutrally
The server SHALL show the title of a private room, the titles of its folders and the old title of a renamed one as the neutral label ("Private room") in the audit trail and its report, keeping the users' names, and the history of the room SHALL show its members the real titles. Events written before this rule SHALL keep their titles.

#### Scenario: Audit trail read by an administrator
- **WHEN** an administrator reads the audit trail or its report for events of a private room
- **THEN** the room and its folders appear as "Private room" and the names of the users are shown

#### Scenario: History of the room
- **WHEN** a member reads the history of the private room
- **THEN** the real titles are shown

#### Scenario: Ordinary room
- **WHEN** an administrator reads the audit trail for events of a room without the private setting
- **THEN** its title is shown

### Requirement: Backup excludes private-room keys
The server SHALL NOT include the wrapped file keys of private rooms or the users' encryption key records in a portal backup, and a restore SHALL NOT keep the ids of files and users. A restored portal therefore holds the encrypted files of its private rooms without a key that opens them.

#### Scenario: Portal restored from a backup
- **WHEN** a portal with a private room is restored from a backup
- **THEN** the private room and its encrypted files are present, no member can open them, and no key import restores that access

### Requirement: File keys follow the share
The server SHALL remove a user's file keys from every encrypted file of a private room, subfolders included, when the user loses access to it (their share removed or set to none, a leave, a clearing), and from every file on the portal when their personal data is deleted, keeping the keys of the room's current owner and of a share removed before a change of owner; each room revocation SHALL be audited with the room and the users and SHALL NOT appear in the file or folder history.

#### Scenario: Member removed
- **WHEN** a room manager removes a member from a private room
- **THEN** the member's keys are gone from every encrypted file of the room and the other members keep theirs

#### Scenario: Member leaves
- **WHEN** a member leaves a private room
- **THEN** the leaver's keys are gone from every encrypted file of the room

#### Scenario: Owner keeps the keys
- **WHEN** the owner clears the room's access, sets their own share to none or has it removed by a manager
- **THEN** the owner keeps their keys and stays the owner

#### Scenario: Personal data deleted
- **WHEN** a user's personal data is deleted
- **THEN** every file key held for that user on the portal is removed

#### Scenario: Owner changed
- **WHEN** ownership of a private room is transferred
- **THEN** the new owner's share removed by the transfer costs them no key, and from then on the new owner is the one whose keys a removal keeps

### Requirement: Clearing the access of a private room
The server SHALL refuse with 403 a portal administrator who is not a member clearing the access of a private room or of an entry inside one, while the clearing of an ordinary room by an administrator stays as it was; whoever loses access to a private room through a clearing SHALL lose their wrapped file keys, the room's current owner excepted.

#### Scenario: Access cleared by an administrator outside the room
- **WHEN** a portal administrator who is not a member clears the access of a private room
- **THEN** the server answers 403 and nothing changes

#### Scenario: Members cleared by the owner
- **WHEN** the owner clears the access of a private room
- **THEN** the members lose their keys on every encrypted file of the room and the owner keeps theirs

### Requirement: File keys cannot be written in an archived private room
The server SHALL refuse with 403 a write of file access entries for a file of an archived private room, because the key write needs the right to create content in the parent room and the archive grants none. A member who missed entries before the room was archived gets them only after the room is restored.

#### Scenario: Key write in an archived private room
- **WHEN** a room manager writes access entries for a file of an archived private room
- **THEN** the server answers 403 and stores nothing

#### Scenario: Key write after the restore
- **WHEN** the room is restored from the archive and the same entries are written
- **THEN** the server stores them

### Requirement: The E2E rooms app gates private rooms
The server SHALL serve private rooms only while the E2E rooms app of the portal is on. While it is off, `GET files/@encrypted` answers 404, the root folders request leaves the Private root out, no rooms listing holds a private room, the creation of one is refused with 403, and a request that names a private room, a folder or a file of it by id is refused. The routes of the caller's own encryption key pair SHALL NOT depend on the app. Switching the app off SHALL NOT delete anything.

#### Scenario: App off, section requested
- **WHEN** the E2E rooms app is off and a client requests `GET files/@encrypted`
- **THEN** the server answers 404

#### Scenario: App off, root folders
- **WHEN** the E2E rooms app is off and a client requests the root folders
- **THEN** the response has no Private root

#### Scenario: App off, rooms listing
- **WHEN** the E2E rooms app is off and a member with keys lists rooms with the private rooms area or the private filter
- **THEN** the answer holds no private room

#### Scenario: App off, private room created
- **WHEN** the E2E rooms app is off and a user with keys creates a private room
- **THEN** the server answers 403 and creates nothing

#### Scenario: App off, private room requested by id
- **WHEN** the E2E rooms app is off and a member requests a private room, a folder or a file of it by id, downloads an encrypted file, opens it in the editors or reads the keys of the room or of the file
- **THEN** the server answers 404 for the room, the folder, the file and its opening in the editors, refuses the other requests, and answers with nothing of the room

#### Scenario: App off, other private-room routes
- **WHEN** the E2E rooms app is off and a user who holds a key reads, replaces or deletes the user's own key pair
- **THEN** the server handles the request as while the app is on

#### Scenario: App off on a portal that is not standalone
- **WHEN** the E2E rooms app is off, or is not listed in the configuration of the installation, whatever kind of installation it is
- **THEN** the server answers as in the scenarios above

#### Scenario: App switched on again
- **WHEN** the E2E rooms app is switched on after it was off
- **THEN** every private room, its files, its members and its keys are served as before the app was switched off

### Requirement: Guests cannot hold encryption keys
The server SHALL refuse with 403 a guest who creates, replaces or deletes an encryption key envelope, and SHALL store nothing.

#### Scenario: Guest creates a key
- **WHEN** a guest posts an encryption key envelope
- **THEN** the server answers 403 and stores nothing

#### Scenario: Guest deletes a key
- **WHEN** a guest deletes an envelope by id
- **THEN** the server answers 403

### Requirement: Oversized key set is refused
The server SHALL refuse with 400, and store nothing, a create or replace request whose resulting key set does not fit the stored sign-in profile once encrypted (65,535 bytes), so a set is never truncated in storage. The boundary applies to the encrypted profile, so a client cannot compute it exactly from the plain set.

#### Scenario: Key set too large
- **WHEN** a user posts an envelope that makes their key set too large to store
- **THEN** the server answers 400 and the keys they already had stay as they were

### Requirement: File rights reported to the owner of a private room
The server SHALL report on a file of an active private room, to the room's owner, the comment and review rights as granted, and SHALL deny the rights of operations that do not work on encrypted content: rename, the history rights, lock, copy-link, custom-filter, form-gallery, form filling, AI, conversion, embedding and vectorization. It SHALL deny the AI right on a private room, and the first six of these on an encrypted file in an archived private room as well.

#### Scenario: Spreadsheet in an active private room
- **WHEN** the owner of an active private room lists an encrypted spreadsheet in it
- **THEN** the file reports Comment and Review as true, and Rename, ReadHistory, EditHistory, Lock, CopyLink, CustomFilter, SubmitToFormGallery, FillForms, StartFilling, FillingStatus, ResetFilling, StopFilling, OpenForm, AskAi, Convert, Embed and Vectorization as false

#### Scenario: PDF in an active private room
- **WHEN** the owner of an active private room of the custom type lists an encrypted PDF in it
- **THEN** the file reports OpenForm as true, and FillForms and SubmitToFormGallery as false

#### Scenario: Image in an active private room
- **WHEN** the owner of an active private room lists an encrypted image in it
- **THEN** the file reports SubmitToFormGallery and OpenForm as false

#### Scenario: File in an archived private room
- **WHEN** the owner of an archived private room lists an encrypted file in it
- **THEN** the file reports Comment, Review, Rename, ReadHistory, EditHistory, Lock, CopyLink, CustomFilter, SubmitToFormGallery and OpenForm as false

#### Scenario: AI right on a private room
- **WHEN** the owner lists a private room
- **THEN** the room reports CanUseAi as false

### Requirement: Private root
The server SHALL provide a root folder for the private rooms section, of folder type `PrivateRooms` (42), listed by the root folders request and read through `GET files/@encrypted` while the E2E rooms app is on. The root SHALL hold no rooms: a private room stays under the Rooms root with its root folder type, and the section lists rooms by their private setting.

#### Scenario: Root folders list
- **WHEN** the client requests the root folders while the E2E rooms app is on
- **THEN** the response contains the Private root, of folder type `PrivateRooms`

#### Scenario: App turned off
- **WHEN** the E2E rooms app is off
- **THEN** the root folders list has no Private root and `GET files/@encrypted` answers 404

#### Scenario: Private room folder data
- **WHEN** the client reads a private room
- **THEN** its root folder type is the Rooms root type and its parent is the Rooms root

#### Scenario: Section listing
- **WHEN** the rooms list is requested with `searchArea=PrivateRooms`, or `GET files/@encrypted` is read
- **THEN** only the active private rooms the caller is a member of are returned, and an administrator outside a private room does not see it

#### Scenario: Recent with the section's area
- **WHEN** Recent is requested with `searchArea=PrivateRooms`
- **THEN** the server answers 400

### Requirement: Room groups belong to one section
The server SHALL accept `PrivateRooms` as the area of a room group, and SHALL take into a group only rooms of its own section, answering 400 otherwise. A private room linked to a group of the Rooms area SHALL NOT be listed or counted there, and the link SHALL be kept. The server SHALL NOT accept a privacy filter on the room-group endpoints.

#### Scenario: Private room added to a Rooms group
- **WHEN** a private room is added to a group of the Rooms area
- **THEN** the server answers 400

#### Scenario: Group of the private section
- **WHEN** a group is created with the `PrivateRooms` area and private rooms are added to it
- **THEN** the group lists and counts those rooms

#### Scenario: Older link to a Rooms group
- **WHEN** a Rooms-area group still holds a link to a private room
- **THEN** the group's room count and listing leave that room out

### Requirement: A request for a link of a private item is checked before anything is stored
The server SHALL answer 400 to a request for an external link of a private item whose key material is malformed, that sends a password, or whose new id somebody else holds, and SHALL make every refusal of such a request, with 400 or 403, before anything of the request is stored.

#### Scenario: Malformed request refused
- **WHEN** a link of a private item is requested with malformed key material, with a password, or under an id somebody else holds
- **THEN** the server answers 400

#### Scenario: Nothing stored on a refusal
- **WHEN** the server refuses a request for a link of a private item, with 400 or 403
- **THEN** no link, sealed key, proof hash or wrap of the request is stored

### Requirement: Links of an archived private room are not served
The server SHALL refuse with 403 an external link on an archived private room or on an item of one, and SHALL serve the links the room held as invalid while it is archived, as it does for an ordinary archived room. It SHALL NOT delete them; they work again when the room is restored.

#### Scenario: Link requested in the archive
- **WHEN** a room manager requests a link on an archived private room
- **THEN** the server answers 403

#### Scenario: Visitor of a link of an archived room
- **WHEN** a visitor opens a link the room held before it was archived
- **THEN** the server answers as for an invalid link, with any proof

#### Scenario: Room restored
- **WHEN** the room is restored
- **THEN** the link is served again

### Requirement: The secret of a link is stored wrapped for those who manage links
The server SHALL store, for a link of a private item, a wrap of its secret for the room's owner and for each room manager, SHALL give a wrap only to the user it was made for while that user manages links, and SHALL delete the wraps of a user who stops managing them. It SHALL report which managers have no wrap of a link's secret.

#### Scenario: Wrap read by its manager
- **WHEN** a room manager requests the wrap of a link's secret made for them
- **THEN** the server answers with it

#### Scenario: Member who does not manage links
- **WHEN** a member with a lower role, or an administrator outside the room, requests a wrap of a link's secret
- **THEN** the server refuses

#### Scenario: Manager loses the role
- **WHEN** a room manager is removed from the room or given a lower role
- **THEN** the wraps of the secrets made for that user are deleted, and the links stay

#### Scenario: Wrap for a user who does not manage links
- **WHEN** a request carries a wrap of a link's secret for a user who is neither the owner nor a room manager, or two wraps for one user
- **THEN** the server answers 400 and stores nothing

#### Scenario: Manager without a wrap
- **WHEN** a link is read while the owner or a room manager has no wrap of its secret
- **THEN** the answer names that user among the managers without a wrap

#### Scenario: Wrap added to an existing link
- **WHEN** a manager sends a wrap of the secret for another manager with a change of an existing link and no key material
- **THEN** the server stores the wrap and keeps the key material of the link

### Requirement: Password of a link of a private item is replaced with new key material
The server SHALL accept, from a user who manages links, a new sealed private key and a new proof hash for an existing link of a private item, keeping its id, its public key and its wraps, and SHALL refuse from then on the proof of the earlier ones.

#### Scenario: Password replaced
- **WHEN** a manager sends a new sealed key and proof hash for a link
- **THEN** the link keeps its address, the earlier proof is refused and the new one is served

#### Scenario: Public key changed in the same request
- **WHEN** the request also carries another public key for the link
- **THEN** the server answers 400 and changes nothing

#### Scenario: Password flag changed without new key material
- **WHEN** a change of an existing link says otherwise than the link whether a password is asked, and carries no key material
- **THEN** the server answers 400 and changes nothing

#### Scenario: Change meets a revocation
- **WHEN** a change of a link arrives while the same link is being revoked
- **THEN** the server answers 404 and the link stays revoked

### Requirement: A link of a private item without a password is limited
The server SHALL refuse with 403 to store an external link of a private item that asks for no password, unless the link is to one file and has an end date. It SHALL apply the same rule when a link is changed, and SHALL count a new link that does not say whether it asks for a password as one that does.

#### Scenario: Link to a file to view with an end date
- **WHEN** a link to one file with an end date is requested as one that asks for no password
- **THEN** the server stores it

#### Scenario: Link without a password outside the rule
- **WHEN** a link that asks for no password is requested for a folder or a room, or without an end date
- **THEN** the server refuses it and stores nothing

#### Scenario: Password removed from a link
- **WHEN** a change removes the password of a link that the rule does not allow without one
- **THEN** the server refuses the change

#### Scenario: End date removed from a link without a password
- **WHEN** a change removes the end date of a link to a file that asks for no password
- **THEN** the server answers 403 and the link keeps its end date

### Requirement: External links of a private item are recipients of file keys
The server SHALL list the public keys of the external links that cover a file with the public keys of its members, SHALL store a wrap of a file key for a link as for a member, and SHALL report which files a link has no wrap for.

#### Scenario: Keys of a room with a link
- **WHEN** a member reads the public keys a file of a linked room is wrapped for
- **THEN** the answer holds the keys of the members and the public key of each link that covers the file

#### Scenario: Wrap stored for a link
- **WHEN** a member writes the wrap of a file key for a link that covers the file
- **THEN** the server stores it

#### Scenario: Wrap for a link that does not cover the file
- **WHEN** a wrap names a link that does not cover the file, or a revoked one
- **THEN** the server refuses it and stores nothing

### Requirement: A link is served only against a proof of its secret
The server SHALL open a session of a link of a private item only for a request that carries the proof value whose hash the link was stored with. It SHALL give the sealed private key of the link in the answer to that request and in no other, SHALL serve the wraps made for the link and the content it covers only within the session that request opened, and SHALL answer every other request with nothing of the link. It SHALL NOT store the proof value itself or accept the secret of the address.

#### Scenario: Valid proof
- **WHEN** a visitor without an account sends the proof of a link that is neither revoked nor past its end date
- **THEN** the server answers with the sealed key and opens a session that serves the items the link covers

#### Scenario: Request of an open session
- **WHEN** a request without a proof comes in the session a valid proof opened
- **THEN** the server serves the items the link covers and MUST NOT answer with the sealed key again

#### Scenario: Wrong or missing proof
- **WHEN** a request names a link with a wrong proof, or with no proof outside a session of the link
- **THEN** the server refuses it and MUST NOT answer with the sealed key, a wrap or any content

#### Scenario: Link that asks for no password requested without a proof
- **WHEN** a request names a link of a private item that asks for no password and carries no proof
- **THEN** the server answers as for a link that waits for its password, and serves nothing

#### Scenario: Repeated wrong proofs
- **WHEN** wrong proofs keep coming for one link
- **THEN** the server slows or blocks the requests as it does for a wrong link password

### Requirement: A visitor of a link gets the content as stored
The server SHALL serve a file to a visitor of an external link of a private item as the stored ciphertext with its wrap for the link, and SHALL NOT convert it, build a preview or a thumbnail of it, or index it. It SHALL give a visitor the right to read and to download what the link covers and none of the rights of a member.

#### Scenario: File requested through a link with the access to view
- **WHEN** a visitor of a link requests a file the link covers
- **THEN** the server answers with the ciphertext and the wrap, and reports no right to edit, delete, move, rename or share

#### Scenario: Document opened through a link
- **WHEN** a visitor of a link opens a document the link covers in the editors
- **THEN** the editor configuration carries the view mode, and a save of that session is refused

#### Scenario: Internal link opened without signing in
- **WHEN** a request for a link made for DocSpace users only comes without a signed-in user
- **THEN** the server refuses it whatever proof it carries

#### Scenario: Item outside the link
- **WHEN** a visitor requests an item of the same room that the link does not cover
- **THEN** the server refuses

### Requirement: Use of an external link of a private item is audited
The server SHALL write an audit event when an external link of a private item is created, changed, revoked and opened, with the link, the item and the time, and with the member for the first three.

#### Scenario: Link opened
- **WHEN** a visitor opens a link with a valid proof
- **THEN** the audit trail holds the opening with the link and the time

### Requirement: The address of a link of a private item is one route without a secret
The server SHALL build the address of an external link of a private room, folder or file as `share/encrypted?key=<key>`, with `&folder=<id>` for a folder, and its short address, without a fragment. It SHALL NOT shorten an address a caller sends.

#### Scenario: Address of a link to a file
- **WHEN** a link of an encrypted file is set or read
- **THEN** its address is `share/encrypted?key=<key>` on the portal, whatever the type of the file, and has no `#`

#### Scenario: Address of a link to a folder
- **WHEN** a link of a folder of a private room is set or read
- **THEN** its address is `share/encrypted?key=<key>&folder=<id>` and has no `#`

#### Scenario: Short address followed
- **WHEN** the short address of such a link is requested
- **THEN** the server redirects to the stored address, and the redirect carries no fragment

### Requirement: The key material of a link goes with its item
The server SHALL delete the sealed key, the proof hash and the wraps of the secret of the links of a file, a folder with everything under it, or a private room when the item is deleted for good, and SHALL keep them while the item is in the Trash.

#### Scenario: Item deleted for good
- **WHEN** a file, a folder or a private room that holds links is deleted for good
- **THEN** nothing of the key material of those links is stored

#### Scenario: Item moved to the Trash and restored
- **WHEN** an item that holds a link is moved to the Trash and restored
- **THEN** the link and its key material are as they were

### Requirement: Key check only when access is first granted
The server SHALL demand encryption keys of a user only when the user first gets access to a private room. It SHALL NOT refuse, for want of keys, a leave, a removal or a role change of a member who already has access, nor an owner change because the previous owner has no keys. It SHALL refuse a group as a member of a private room with 403 and a message of its own, and SHALL let a group that a private room still holds be removed.

#### Scenario: Member without keys leaves
- **WHEN** a member of a private room whose key set is empty leaves the room
- **THEN** the leave succeeds and the server MUST NOT answer 403

#### Scenario: Member without keys removed or given another role
- **WHEN** the owner removes a member whose key set is empty, or changes that member's role
- **THEN** the change succeeds

#### Scenario: User without keys invited
- **WHEN** a user without keys is given access to a private room for the first time
- **THEN** the server refuses with 403

#### Scenario: Group added
- **WHEN** a group is added to a private room
- **THEN** the server refuses with 403, and the answer does not carry the type of a refusal for want of keys

#### Scenario: Group removed
- **WHEN** a group that a private room still holds is removed from it
- **THEN** the removal succeeds

#### Scenario: Address without an account invited
- **WHEN** a private room is shared with an e-mail address that names no account
- **THEN** the server refuses as for a user without keys

### Requirement: Key refusals carry a stable reason
The server SHALL mark a refusal caused by missing encryption keys with a reason a client can read without comparing message text, distinct from a refusal by access rights: the answer carries `ASC.Web.Studio.Core.EncryptionKeyNotSetException` in `error.type`.

#### Scenario: Refusal for want of keys
- **WHEN** a request is refused because a user has no encryption keys
- **THEN** the answer is a 403 whose `error.type` is `ASC.Web.Studio.Core.EncryptionKeyNotSetException`, whatever the language of its message

#### Scenario: Refusal by access rights
- **WHEN** the same request is refused because the caller may not change the access
- **THEN** `error.type` of the answer is another one

### Requirement: A user turned into a guest loses private rooms and keys
The server SHALL, when a user is turned into a guest, remove the user from every private room, the rooms the user owned included once they have passed to the new owner, remove the wrapped file keys the user held for the files of those rooms, and delete the user's stored encryption key pair. It SHALL NOT restore any of them when the guest is made a user again.

#### Scenario: Member turned into a guest
- **WHEN** a member of a private room is turned into a guest
- **THEN** the guest is not among the members of the room, holds no file key of it, and the request for the guest's own keys answers with no key

#### Scenario: Owner turned into a guest
- **WHEN** the owner of a private room is turned into a guest and the room passes to another user
- **THEN** the room belongs to the new owner and the previous owner is not among its members

#### Scenario: Guest invited afterwards
- **WHEN** a share request of a private room names a guest who was a user with keys
- **THEN** the server refuses it, since the guest holds no key

#### Scenario: Guest made a user again
- **WHEN** such a guest is made a user again
- **THEN** the user holds no key and is in no private room until a key is created and an invitation is sent

### Requirement: A change to guest is refused while the rooms cannot pass on
The server SHALL refuse to turn a user into a guest, before anything is changed, while the user named to take the user's private rooms holds no encryption key or lacks the key of an encrypted file of one of them.

#### Scenario: New owner cannot take the rooms
- **WHEN** the owner of a private room is turned into a guest and the user named to take the rooms holds no encryption key, or no key of an encrypted file of the room
- **THEN** the server answers 403 with `ASC.Files.Core.Helpers.PrivateRoomOwnershipException` in `error.type`, and the user's type, rooms and keys are as they were

### Requirement: The member update makes no owner of a private room a guest
The server SHALL refuse, before anything is saved, a member update that turns the owner of a private room into a guest, since that request names nobody to take the rooms. It SHALL make any other user turned into a guest by a member update leave the private rooms and lose the keys as the type change does, and SHALL finish an interrupted exit when the request is repeated for that guest.

#### Scenario: Owner of a private room
- **WHEN** a member update asks to make the owner of a private room a guest
- **THEN** the server answers 403 with `ASC.Files.Core.Helpers.PrivateRoomOwnershipException` in `error.type`, and the user's type, rooms and keys are as they were

#### Scenario: Member of a private room
- **WHEN** a member update makes a member of a private room a guest
- **THEN** the guest is not among the members of the room, holds no file key of it and no key pair

### Requirement: A share change of a private room is applied whole or not at all
The server SHALL check, before it stores any share of a request that changes the access to a private room, that every user who would get access for the first time holds an encryption key, and SHALL refuse the whole request when one does not. It SHALL NOT give access to some users of a refused request.

#### Scenario: Invitation with a user without a key
- **WHEN** a request gives access to a private room to a user with a key and to a user without one, in either order
- **THEN** the server refuses the request and neither user is among the members of the room

#### Scenario: Same invitation without that user
- **WHEN** the request names only the user with a key
- **THEN** the user is added to the members

### Requirement: Private rooms and their folders are not favourites
The server SHALL NOT mark a private room or a folder of a private room as a favourite, as it does not mark an encrypted file, and SHALL NOT list one in the Favourites section.

#### Scenario: Private room sent to the favourites
- **WHEN** a member sends a private room or a folder of one to the favourites, alone or with other entries
- **THEN** it is not marked, the other entries are, and the Favourites listing does not hold it

#### Scenario: Private room marked earlier
- **WHEN** the Favourites are listed by a user who marked a private room or a folder of one before the server stopped marking them
- **THEN** the listing does not hold it

### Requirement: Private rooms are not listed in the Forms area
The server SHALL NOT list a private room in the Forms area or the form-template area of the rooms listing.

#### Scenario: Forms area
- **WHEN** the rooms of the Forms area or of the form-template area are requested on a portal whose data holds a room of the form-filling type with the private setting
- **THEN** that room is not in the answer, and a form-filling room without the setting is

### Requirement: Private section root is titled in the user's language
The server SHALL answer the title of the private section root in the culture of the calling user.

#### Scenario: User with another culture
- **WHEN** a user whose culture is not the default one requests the root folders
- **THEN** the private section root carries the title in that user's language

### Requirement: Version comment refused for an encrypted file
The server SHALL refuse to store a version comment for an encrypted file, since it would hold user text in the clear.

#### Scenario: Comment sent for an encrypted file
- **WHEN** a version comment is sent for a file of a private room
- **THEN** the server refuses and stores nothing

### Requirement: Private rooms of a removed or reassigned account
When the data of a user is removed or reassigned, the server SHALL give a private room of that user to the user who takes the data when that user holds an encryption key, else to the portal owner when the portal owner holds one, and SHALL otherwise leave it with the user; the progress of the operation SHALL name the rooms that stayed in `keptPrivateRoomIds`.

#### Scenario: Rooms of a deleted user
- **WHEN** the rooms of a user being deleted are reassigned to a user with keys who lacks entries
- **THEN** the reassignment completes

#### Scenario: Rooms of a deleted user reassigned to a user without keys
- **WHEN** the rooms of a user being deleted are reassigned to a user without encryption keys, and the portal owner holds one
- **THEN** the private rooms belong to the portal owner, and `keptPrivateRoomIds` of the progress is empty

#### Scenario: Nobody can take the rooms
- **WHEN** the data of a user is removed or reassigned and neither the user who takes it nor the portal owner holds an encryption key
- **THEN** the private rooms stay with the user and `keptPrivateRoomIds` of the progress holds their ids

### Requirement: Offboarding revokes private-room access
The server SHALL, when a user is deactivated, remove that user's wrapped file keys from every encrypted file and keep the user's membership and key pair. The People requests SHALL refuse to deactivate a user who owns a private room until the room has another owner; an account that a directory synchronization disables is not refused and loses its file keys the same way. A user activated again SHALL hold no file key until a member wraps the files for them.

#### Scenario: Deprovisioned member
- **WHEN** a member of private rooms is deactivated, by an administrator, in a status change of several users or by themselves
- **THEN** the user's wrapped file keys are removed from every encrypted file in those rooms, the removal of the keys the user held is in the audit trail, and the user stays among the members

#### Scenario: Deprovisioned owner
- **WHEN** the owner of a private room is deactivated while still its owner
- **THEN** the deactivation is refused with 403 and `ASC.Files.Core.Helpers.PrivateRoomOwnershipException` in `error.type`, nothing changes, and in a status change of several users nobody is deactivated

#### Scenario: Owner after the room has passed on
- **WHEN** the former owner is deactivated after the room has passed to a user with keys
- **THEN** the deactivation succeeds as for a member

#### Scenario: Member activated again
- **WHEN** a deactivated member is activated again
- **THEN** the user holds the key pair and no file key, and opens a file only after a member has wrapped its key for them

### Requirement: Editor configuration hides AI tools for an encrypted file
The server SHALL answer the editor configuration of an encrypted file with the AI tools disabled, whatever the portal's AI access setting, so the editor shows no AI tools for it; a plain file keeps the portal-wide answer.

#### Scenario: Encrypted file
- **WHEN** a member opens the editor configuration of an encrypted file on a portal with AI switched on
- **THEN** the configuration says the AI tools are disabled

#### Scenario: Plain file
- **WHEN** the same member opens the editor configuration of a plain file on that portal
- **THEN** the configuration says the AI tools are enabled

### Requirement: A past end date in a link change keeps the stored end date
The server SHALL leave the stored end date of an existing external link as it is when a request that changes the link carries an end date in the past: a link with a later end date keeps it, a link past its end date stays past it, and a link without an end date stays without one. A new link requested with a past end date SHALL get no end date. An end date in the future SHALL be stored as sent.

#### Scenario: Settings of an expired link sent back unchanged
- **WHEN** a user who manages links sends the settings of a link that is past its end date back with the same end date
- **THEN** the link keeps that end date and is still refused as expired

#### Scenario: Past date sent for a link that is still valid
- **WHEN** a request changes a link whose end date is in the future and carries an end date in the past
- **THEN** the link keeps its stored end date

#### Scenario: New end date in the future
- **WHEN** a request changes a link and carries an end date in the future
- **THEN** that end date is stored

#### Scenario: New link with a past date
- **WHEN** a request creates a link and carries an end date in the past
- **THEN** the link is created without an end date

### Requirement: What a private item holds waits for the proof
The server SHALL answer the read of a link of a private item with no value in id, title, type, isRoom, entityId, entityTitle and entityType while the link still asks for its proof and the caller is no member of the room. It SHALL give these fields to a member of the room, and to any caller once a proof opened the session of the link.

#### Scenario: Visitor before the proof
- **WHEN** a caller who is no member of the room reads a link of a private item without a proof, with or without the id of a folder or a file inside
- **THEN** the status asks for the password and id, title, type, isRoom, entityId, entityTitle and entityType are null

#### Scenario: Member of the room before the proof
- **WHEN** a member of the room reads a link of a file or a folder inside it without a proof
- **THEN** the answer names the item by id, title and type

#### Scenario: After the proof
- **WHEN** a caller reads the link in the session a valid proof opened
- **THEN** the answer names the item by id, title and type

### Requirement: The files settings carry the recovery key of the portal

The server SHALL include in the answer of the files settings request the recovery key of the portal, with its id, its 32-byte public key and its state, active or disabled, for a signed-in user, a guest included, of a self-hosted portal that has one. It SHALL leave the field out when the portal has no recovery key or its key was deleted, on SaaS, and for a visitor of an external link. It SHALL NOT return a fingerprint, a private key or a secret.

#### Scenario: Portal with a recovery key
- **WHEN** a signed-in user of a self-hosted portal with an active recovery key reads the files settings
- **THEN** the answer holds the id, the public key and the active state of that key

#### Scenario: Portal without a recovery key
- **WHEN** a user reads the files settings of a portal that never created a recovery key
- **THEN** the answer has no recovery key field and is otherwise what it was before

#### Scenario: SaaS
- **WHEN** the files settings of a SaaS portal are read
- **THEN** the answer has no recovery key field

#### Scenario: Visitor of an external link
- **WHEN** the files settings are read with the key of an external link and no session
- **THEN** the answer has no recovery key field

#### Scenario: Disabled key
- **WHEN** the key is disabled and a recovery administrator, and then a user, read the files settings
- **THEN** both answers carry the disabled state, and only the first names who disabled it, when, and the date of the deletion

#### Scenario: Words checked
- **WHEN** the words were checked
- **THEN** the answer of a recovery administrator carries the time, and that of a user does not

### Requirement: The recovery key is created from its public half by the owner or a recovery administrator
The server SHALL create the recovery key of a self-hosted portal from a 32-byte X25519 public key sent by the portal owner or a recovery administrator, SHALL assign it an id that names no user, group, link or stored file-key entry, and SHALL answer 201 with the key as the files settings carry it. It SHALL take no private key and no secret, SHALL refuse a public key with which the X25519 exchange gives an all-zero result, and SHALL create nothing otherwise.

#### Scenario: Owner creates the key
- **WHEN** the owner of a self-hosted portal without a recovery key sends a 32-byte public key
- **THEN** the server answers 201 with the id it assigned, that public key and the active state, and the files settings carry the key from then on

#### Scenario: Recovery administrator creates the key
- **WHEN** a DocSpace administrator the list names sends a 32-byte public key on a portal without a recovery key
- **THEN** the server answers as it answers the owner

#### Scenario: Key already exists
- **WHEN** a public key is sent while the portal has a recovery key, active or waiting for its removal
- **THEN** the server answers 409 and the stored key stays as it was

#### Scenario: Not the owner
- **WHEN** a DocSpace admin outside the list, a room admin, a user or a guest sends the request
- **THEN** the server answers 403 and creates nothing

#### Scenario: SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Public key of another length
- **WHEN** the public key is missing, is not canonical base64 or does not decode to 32 bytes
- **THEN** the server answers 400 and creates nothing

#### Scenario: Public key the exchange refuses
- **WHEN** the public key is 32 bytes with which the X25519 exchange gives an all-zero result
- **THEN** the server answers 400 and creates nothing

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

### Requirement: The entry of the recovery key is written once per file
The server SHALL store the file-key entry of the active recovery key only when the file has none for that key, and SHALL keep a stored one without failing the request or the entries of the other recipients. It SHALL accept that entry only as a version 3 wrap whose maker's id is the caller's and whose key id is the id of the recovery key. While the portal has no active recovery key, an entry for that id SHALL be skipped as one for an unknown recipient.

#### Scenario: First entry for the recovery key
- **WHEN** a room member with create rights writes entries for the members and one for the active recovery key of a file that has none
- **THEN** all of them are stored, and the recovery key is in neither list of the answer

#### Scenario: Entry already stored
- **WHEN** a write carries an entry for the recovery key of a file that already has one, with entries for members
- **THEN** the stored entry of the recovery key keeps its value, the entries of the members are stored, the request succeeds and the id of the recovery key is in the list of entries already stored

#### Scenario: Two writes at once
- **WHEN** two requests write an entry for the recovery key of the same file at the same time
- **THEN** one entry is stored and neither request fails

#### Scenario: Value that is no version 3 wrap
- **WHEN** the entry for the recovery key holds a version 2 wrap or a value that is not 102 bytes
- **THEN** the server answers 400 and stores no entry, for the recovery key or for anybody else

#### Scenario: Wrap that names another maker
- **WHEN** the entry for the recovery key is a version 3 wrap whose maker's id is not the id of the caller
- **THEN** the server answers 400 and stores no entry

#### Scenario: Key id that is not the recovery key's
- **WHEN** the entry for the recovery key names a key id other than the id of the recovery key
- **THEN** the server answers 400 and stores no entry, and in a batch the item of that file carries the refusal

#### Scenario: No active recovery key
- **WHEN** a write names the id of a recovery key that does not exist or is not active
- **THEN** that id is reported as skipped and the other entries are stored

#### Scenario: Key replaced since it was read
- **WHEN** the recovery key is replaced between the read of the files settings and a write of an entry for it
- **THEN** no entry is stored under the former id, that id is reported as skipped and the other entries are stored; an entry stored before the change stays under the former id

#### Scenario: Caller without create rights
- **WHEN** a viewer of the room writes an entry for the recovery key
- **THEN** the server answers 403 and stores nothing

#### Scenario: File with an entry of the former key
- **WHEN** a member writes an entry for the active recovery key of a file that has one for the former key only
- **THEN** it is stored, and the entry of the former key stays as it is

### Requirement: File keys of several files are written in one request
The server SHALL take the file-key entries of several files with numeric ids in one request on a self-hosted portal, apply to each file the rules of the write for one file and a limit of entries per file, and answer one item per file in the order sent: the skipped ids and the ids already stored, or the status code and the message of the refusal of that file. A refused file SHALL NOT fail the others, and a failure of the storage SHALL be told from a refusal of the caller.

#### Scenario: Files of several rooms
- **WHEN** a member writes entries for files of two private rooms in which the member can create
- **THEN** the entries of both files are stored and each file has its item in the answer

#### Scenario: One file refused
- **WHEN** one file of the request is unreadable to the caller, lies in an archived private room or lies outside a private room
- **THEN** its item carries the refusal, nothing is stored for it, and the entries of the other files are stored

#### Scenario: Entry for the recovery key in a batch
- **WHEN** a batch carries an entry for the recovery key of a file that already has one
- **THEN** the stored entry keeps its value and the item of that file names the recovery key among the entries already stored

#### Scenario: Too many files
- **WHEN** the request names more files than the limit
- **THEN** the server answers 400 and stores nothing

#### Scenario: File named twice
- **WHEN** the request names one file in two items
- **THEN** the server answers 400 and stores nothing

#### Scenario: Empty batch write
- **WHEN** the request names no file
- **THEN** the server answers 200 with an empty list

#### Scenario: Batch write on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403 and stores nothing

#### Scenario: Too many entries for one file
- **WHEN** one item carries more entries than the limit of entries per file
- **THEN** the item of that file carries a refusal with status 400, and the other files are stored

#### Scenario: Storage fails for one file
- **WHEN** the storage fails while the entries of one file are written
- **THEN** the item of that file carries a refusal with status 500, which a client may send again later, and the other files are stored

### Requirement: The caller's own file keys of several files are read in one request

The server SHALL answer a request on a self-hosted portal that names several files with numeric ids with one item per file: the wrapped file keys stored for the caller in the shape of the read for one file with the address of the file's content, or the refusal of a file the caller cannot read. It SHALL NOT return a wrap stored for another recipient, the recovery key included.

#### Scenario: Own keys of several files
- **WHEN** a member requests the keys of three files the member can read
- **THEN** the answer holds, per file, the wraps stored for that member and no other

#### Scenario: File with an entry for the recovery key
- **WHEN** one of the files has an entry for the recovery key
- **THEN** that entry is not in the answer

#### Scenario: File the caller cannot read
- **WHEN** one of the files is unreadable to the caller
- **THEN** its item carries the refusal and no keys, and the items of the other files hold their keys

#### Scenario: File named twice in a read
- **WHEN** the request names one file twice
- **THEN** the answer has one item for it

#### Scenario: Batch read on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

### Requirement: The recovery key is not listed among the recipients of a room or a file
The server SHALL NOT list the recovery key in the answer of the room member public keys, of the public keys of a file, or of the missing file keys of a room. Those answers SHALL keep their shape and their content, with or without a recovery key on the portal.

#### Scenario: Keys of a room on a portal with a recovery key
- **WHEN** a member reads the public keys of a private room, or of one of its files, on a portal with an active recovery key
- **THEN** the answer lists the members and the covering links as before, and the recovery key is not in it

#### Scenario: Missing keys with an uncovered file
- **WHEN** the owner asks for the missing file keys of a room that holds a file without an entry for the recovery key
- **THEN** the answer does not report the recovery key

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

### Requirement: Files of a room without an entry for the recovery key are reported
The server SHALL report, to a member who may create in an active private room of a self-hosted portal, the ids of the files of the room, subfolders included, that hold an entry of the caller and none for the active recovery key, in ascending order, page by page after a given file id, with a mark that more follow. It SHALL refuse an archived room and answer an empty list while the portal has no active recovery key, and SHALL leave the report of missing member keys as it is.

#### Scenario: Uncovered file the caller holds a key for
- **WHEN** a member with create rights asks for a room that holds such a file
- **THEN** the answer lists its id, and no longer lists it once the entry for the recovery key is written

#### Scenario: File the caller holds no key for
- **WHEN** a file of the room has no entry for the recovery key and none for the caller
- **THEN** the answer does not list it

#### Scenario: Next page
- **WHEN** the caller asks again with the last id of the previous page
- **THEN** the answer goes on after that id, and covered files falling out of the selection cause no file to be left out

#### Scenario: Page size over the limit
- **WHEN** the caller asks for more files in one page than the limit
- **THEN** the server answers 400

#### Scenario: Viewer or outsider
- **WHEN** a viewer of the room or a user who is not a member asks
- **THEN** the server answers 403

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server answers 403

#### Scenario: No active key
- **WHEN** the portal has no active recovery key
- **THEN** the server answers 200 with an empty list

#### Scenario: Report on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Room that is not private
- **WHEN** the id names a room that is not private, or a folder inside a room
- **THEN** the server answers 400

#### Scenario: Unknown room
- **WHEN** the id names no room
- **THEN** the server answers 404

### Requirement: The coverage of the portal is summarised for recovery administrators

The server SHALL answer a recovery administrator of a self-hosted portal with the number of encrypted files of private rooms, of those without an entry for the active recovery key and of those whose entry is not older than the last check, for the portal and, page by page, for each room that has such files, with the room's id and title, whether it is archived, the id of its owner and whether that owner was removed. It SHALL NOT return a file id, a key or a wrap.

#### Scenario: Portal with uncovered files
- **WHEN** the owner or a listed recovery administrator asks for the summary
- **THEN** the totals count every private room, and the list holds only rooms with uncovered files, each with its id and its title

#### Scenario: After a pass
- **WHEN** every member who may create has covered the files they hold keys for
- **THEN** the number of uncovered files is the number of files no such member holds a key for

#### Scenario: Summary for somebody else or on SaaS
- **WHEN** anybody but a recovery administrator asks, or the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Summary without a recovery key
- **WHEN** the owner asks on a portal without a recovery key
- **THEN** the server answers 404

#### Scenario: Never checked
- **WHEN** no check of the current key was recorded
- **THEN** every file with an entry counts as not checked

#### Scenario: Entry stored in the second of the check
- **WHEN** an entry was stored in the same second as the last check
- **THEN** its file counts as not checked

### Requirement: A user's pin record of the recovery key is stored as an opaque value
The server SHALL store for a signed-in user of a self-hosted portal one value the user's browser sends, as base64 of at most 1024 bytes, and SHALL return it to that user only, whether or not the portal has a recovery key and whether or not the private rooms application is on. It SHALL NOT interpret the value, SHALL answer an empty object when none is stored, and SHALL remove it with the user's settings when the user is removed.

#### Scenario: Value written and read
- **WHEN** a user writes a value and reads it back
- **THEN** the server answers 200 with that value both times

#### Scenario: Nothing stored
- **WHEN** a user who never wrote a value reads it
- **THEN** the server answers 200 with an empty object

#### Scenario: Value too long or not base64
- **WHEN** the value is missing, empty, not canonical base64 or decodes to more than 1024 bytes
- **THEN** the server answers 400 and keeps the value stored before

#### Scenario: Another user's value
- **WHEN** a second user reads after the first one wrote a value
- **THEN** the second user gets an empty object, and no request reads or writes the value of another user

#### Scenario: Link visitor
- **WHEN** the request comes with the key of an external link and no session
- **THEN** the server answers 401

#### Scenario: Pin record on SaaS
- **WHEN** the request is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: Portal without a recovery key
- **WHEN** a signed-in user writes and reads a value on a portal without a recovery key, or with the private rooms application off
- **THEN** the server stores and returns it as on any portal

### Requirement: The portal keeps a list of recovery administrators
The server SHALL keep for a self-hosted portal, with or without a recovery key, a list of at most four recovery administrators that the portal owner and the listed change and that only DocSpace administrators can be named in. The portal owner SHALL always be one without being stored and cannot be removed. A person who stops being a DocSpace administrator, is disabled or is removed SHALL stop being one at once and SHALL be dropped from the list. The owner and the listed SHALL read it.

#### Scenario: Owner writes the list
- **WHEN** the portal owner sends the whole list with DocSpace administrators only
- **THEN** the server stores it, and reading it gives those administrators

#### Scenario: Listed administrator writes the list
- **WHEN** a recovery administrator sends the whole list, with or without the own id
- **THEN** the server stores it as it stores the owner's

#### Scenario: Somebody who is no DocSpace administrator named
- **WHEN** the list names a user who is no DocSpace administrator
- **THEN** the server refuses the request and the stored list is unchanged

#### Scenario: Written by somebody else
- **WHEN** anybody but the portal owner and the listed writes the list
- **THEN** the server answers 403

#### Scenario: Read by an administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list reads it
- **THEN** the server answers 403

#### Scenario: A change of the list is announced
- **WHEN** a list that differs from the stored one is written
- **THEN** the server sends `s:change-recovery-key-admins`, without a value, to the portal owner and to every user of the new and of the former list, and the same list written again sends nothing

#### Scenario: A list cut down is announced
- **WHEN** the stored list loses an administrator who was disabled, or one who was demoted when the list is next read
- **THEN** the server sends `s:change-recovery-key-admins` to the portal owner and to every user of the former list

#### Scenario: Administrator demoted or disabled
- **WHEN** a listed administrator is demoted or disabled and then calls a route of a recovery administrator
- **THEN** the server answers 403, and promoted again the person is no recovery administrator until somebody lists them again

#### Scenario: SaaS portal
- **WHEN** the list is read or written on a SaaS portal
- **THEN** the server answers 403

#### Scenario: No active key
- **WHEN** the list is read or written on a self-hosted portal without a recovery key
- **THEN** the server answers as it does with one

#### Scenario: Fifth person
- **WHEN** a list of five people besides the owner is sent
- **THEN** the server refuses it and the stored list is unchanged

#### Scenario: Longer list stored earlier
- **WHEN** the stored list holds more than four people
- **THEN** reading gives all of them, and only a list of four or fewer is stored in its place

### Requirement: The files settings say whether the caller is a recovery administrator
The server SHALL carry, inside the recovery key of the files settings, a boolean that is true for the portal owner and for a DocSpace administrator of the list of recovery administrators, and SHALL leave it out for everybody else. While the portal has no recovery key it SHALL carry the same boolean at the top level of the files settings, only for a listed active DocSpace administrator, and for nobody else.

#### Scenario: Portal owner
- **WHEN** the portal owner reads the files settings of a portal with a recovery key
- **THEN** the boolean is true

#### Scenario: Listed administrator
- **WHEN** a listed DocSpace administrator reads them
- **THEN** the boolean is true

#### Scenario: Anybody else
- **WHEN** an administrator outside the list, a room administrator, a user or a guest reads them
- **THEN** the boolean is absent

#### Scenario: Listed administrator without a recovery key
- **WHEN** a listed DocSpace administrator reads the files settings of a portal without a recovery key
- **THEN** the boolean at the top level of the settings is true and no recovery key is carried

#### Scenario: Portal owner without a recovery key
- **WHEN** the portal owner reads the files settings of a portal without a recovery key
- **THEN** no boolean is carried: the owner is known as the owner

#### Scenario: Anybody else without a recovery key
- **WHEN** anybody the list does not name, the owner aside, reads the files settings of a portal without a recovery key
- **THEN** the settings are those of a portal without a recovery key before this change

### Requirement: The recovery key and the list are changed with the caller's password

The server SHALL create, replace, disable, enable or delete the recovery key of a portal, and SHALL change the list of recovery administrators, only when the request carries the hash of the password of the caller's own account as the sign-in sends it, and the hash is that account's. It SHALL refuse a missing hash with one answer and a wrong password, also of a caller who signs in through SSO or LDAP and has set no password of the portal, with another, and SHALL store nothing in either case.

#### Scenario: Password correct
- **WHEN** the portal owner or a recovery administrator creates or replaces the key with the hash of the own account's password
- **THEN** the server answers as it does for the creation and the replacement

#### Scenario: Password missing or wrong
- **WHEN** the request comes without a password hash or with a wrong one
- **THEN** the server refuses it and the stored key is as it was

#### Scenario: Password of another account
- **WHEN** a recovery administrator sends the hash of the password of the portal owner
- **THEN** the server refuses it as a wrong password

#### Scenario: Attempts blocked
- **WHEN** the attempts of the caller are blocked
- **THEN** the server answers 403 with an error type of its own, other than that of a wrong password, and stores nothing

#### Scenario: List changed
- **WHEN** the list is written with the hash of the caller's password
- **THEN** the server stores it, and without the hash or with a wrong one it refuses the write and the stored list is unchanged

#### Scenario: Attempts from several addresses
- **WHEN** the caller sends wrong passwords from several addresses
- **THEN** they count together

### Requirement: A recovery administrator reads what a user needs returned

The server SHALL give a recovery administrator, for a user of the portal: the private rooms of the user that have files that need access, with their titles, the number of files that need access and the number of those that have an entry for the recovery key; the ids of such files of one room, page by page in ascending order; and the public keys of the user with their ids. A file needs access when the user holds no entry for a key of the current set, or only one issued with a former recovery key.

#### Scenario: Rooms of a user
- **WHEN** a recovery administrator asks for the rooms of a user who replaced the personal key
- **THEN** every room the user can read, archived ones with their mark included, that has files that need access is named with its two counts

#### Scenario: Files of a room
- **WHEN** a recovery administrator asks for the files of one of those rooms after an id
- **THEN** the server answers the next ids of files that need access and have an entry for the recovery key

#### Scenario: Keys of a user
- **WHEN** a recovery administrator asks for the keys of a user
- **THEN** the server answers the public keys of the user's current set with their ids, and no private key

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server answers for its files as for any other room

#### Scenario: Entry issued with a former key
- **WHEN** the only entry of the user for a file names a former recovery key as its sender
- **THEN** the file needs access

#### Scenario: Entry issued with the current key
- **WHEN** the entry of the user names the current recovery key as its sender
- **THEN** the file does not need access

### Requirement: A recovery administrator is given the organization's entries of a user's files
The server SHALL give a recovery administrator the entries stored for the recovery key of the files of one room named in a request, at most 200 files, only when the named user may read the room, and only for files that still need access; any other file named SHALL be left out of the answer, and SHALL record each such request in the audit trail with the administrator, the user and the files. It SHALL NOT give an entry stored for any other recipient.

#### Scenario: Entries given
- **WHEN** a recovery administrator names files of a room the user may read and that need access
- **THEN** the server answers the entry of the recovery key of each file that has one

#### Scenario: Room the user may not read
- **WHEN** the room is archived or not the user's to read
- **THEN** the server refuses the request and gives no entry

#### Scenario: File that needs no access
- **WHEN** a named file already has an entry of the user for a current key, or is no encrypted file of the room
- **THEN** that file is left out of the answer, and the other files are answered

#### Scenario: Too many files
- **WHEN** the request names more than 200 files
- **THEN** the server refuses it

#### Scenario: Audit
- **WHEN** entries were given
- **THEN** the audit trail holds one event for the request, and the history of the room and of the files holds none

### Requirement: A recovery administrator stores file keys for a user

The server SHALL store the file-key entries a recovery administrator sends for a user and one room, one entry per file and at most 200 per request, each for an encrypted file of a room the user may read and under a key id of the user's current set, and SHALL answer per element. It SHALL answer 409 for a file that needs no access. It SHALL record each request in the audit trail, SHALL NOT raise the event of a member writing file keys and SHALL announce nothing to the user.

#### Scenario: Entries stored
- **WHEN** a recovery administrator sends entries for files of the user under a current key id of the user
- **THEN** each is stored as the user's entry of that file, and the user reads it as an own entry

#### Scenario: Key id outside the user's set
- **WHEN** an element names a key id the user does not hold now
- **THEN** that element is refused and the others are stored

#### Scenario: File outside the room
- **WHEN** an element names a file that is no encrypted file of the room, among others
- **THEN** that element is refused and the others are stored

#### Scenario: File that needs no access
- **WHEN** an element names a file the user already holds an entry for under a current key that was not issued with a former recovery key, as in a batch sent twice
- **THEN** that element is answered 409 and the stored entry is unchanged

#### Scenario: No announcement
- **WHEN** entries were stored for a user whose page is open
- **THEN** no socket event about them reaches that page

#### Scenario: File without an entry for the recovery key
- **WHEN** an element names a file of the room that has no entry for the recovery key
- **THEN** that element is refused with 404 and the others are stored

#### Scenario: Archived room
- **WHEN** the room is archived and the user is its member
- **THEN** the entries are stored

#### Scenario: User removed meanwhile
- **WHEN** the user is removed from the room while the request is handled
- **THEN** the elements are refused with 403 and the user holds none of the entries

#### Scenario: Entry issued with a former key replaced
- **WHEN** an element names a file whose entry of the user was issued with a former recovery key
- **THEN** the entry sent takes its place in one step, and the user is at no moment without an entry

#### Scenario: User replaced the entry meanwhile
- **WHEN** the user's own client replaced the issued entry before the element is stored
- **THEN** that element is answered 409 and the user's own entry is unchanged

#### Scenario: Entry issued with a former key sent
- **WHEN** an element carries an entry issued with a former recovery key, as when the key was changed during a recovery
- **THEN** that element is answered 409 and not stored, and the others are stored

### Requirement: Routes of a recovery administrator are refused to everybody else
The server SHALL refuse every route of a recovery administrator on a SaaS portal and to a caller who is neither the portal owner nor a listed DocSpace administrator, and every such route but those of the list and the creation of the key while the private rooms application is off or the portal has no active recovery key. Being a member of the room SHALL NOT be needed and SHALL NOT be enough. Every such route SHALL accept a browser session only.

#### Scenario: DocSpace administrator outside the list
- **WHEN** a DocSpace administrator who is not in the list calls such a route
- **THEN** the server answers 403

#### Scenario: Member of the room
- **WHEN** a member of the room who is no recovery administrator calls such a route
- **THEN** the server answers 403

#### Scenario: No recovery key
- **WHEN** a route that reads or writes file keys, rooms or entries is called on a portal without an active recovery key
- **THEN** the server refuses it and gives nothing

#### Scenario: API key or token
- **WHEN** a route of the recovery key or of recovery, the coverage summary of the owner among them, is called with an API key or an application token
- **THEN** the server refuses it and changes nothing

#### Scenario: Routes that stay open to every sign-in
- **WHEN** the pin record, the report of the files of a room without an entry for the recovery key or the removal of the own entry is called with an API key or an application token
- **THEN** the server answers as it answers a browser session

#### Scenario: Routes of the rooms and of the check
- **WHEN** anybody but a recovery administrator lists the private rooms of the portal, adds a member, assigns an owner, reads entries or header bytes, deletes entries or records the time of a check
- **THEN** the server answers 403 and changes nothing

### Requirement: A file-key write names the recipients whose entry the caller may not replace
The server SHALL, in the answer of the write of file keys for one file and in each element of the batch write, name the recipients whose stored entry the caller may not replace, apart from the skipped ones, and SHALL store the entries of the other recipients. A member with the right to add content SHALL replace the own stored entry; a member without that right SHALL write no entry, the own one included.

#### Scenario: Own entry replaced
- **WHEN** a member who may add content writes an entry for the own user id and current key id over a stored one
- **THEN** the stored entry is the new one

#### Scenario: Member without the right to add content
- **WHEN** a member who may only read writes an entry, the own one included
- **THEN** the server refuses it and the stored entry is unchanged

#### Scenario: Another member's entry
- **WHEN** a write holds an entry for a recipient whose stored entry the caller may not replace, among others
- **THEN** that recipient is named among the refused, and the other entries are stored

### Requirement: An entry for a key pair the user no longer holds counts as a missing file key
The server SHALL report, in the missing file keys of a room, a file whose stored entry of a member was written for a key pair that member no longer holds, as it reports a file without an entry. The shape of the answer SHALL stay as it is, and the entries of links and the check before a change of the owner SHALL NOT change.

#### Scenario: Member replaced the key
- **WHEN** a member replaced the personal key and the owner asks for the missing file keys of the room
- **THEN** the files whose entries were written for the former pair are listed for that member

#### Scenario: Entries written again
- **WHEN** the owner's client wrote entries for the member's current pair
- **THEN** the answer lists nothing for that member

#### Scenario: Released client
- **WHEN** a client that knows nothing of this change reads the answer
- **THEN** it finds the shape it knows, and writes an entry for the member's current pair wherever its own rules of trust in that member's key let it

### Requirement: A user removes the own file-key entry
The server SHALL let a user remove the own entry of one file of a private room the user can read, one call per file, and nobody else's. After the removal the file SHALL count as missing a key for that user, in the missing file keys of the room and among the files that need access returned.

#### Scenario: Own entry removed
- **WHEN** a member asks to remove the own entry of a file
- **THEN** the entry is gone, and the file is reported as missing a key for that member

#### Scenario: Entry of another user
- **WHEN** a request names another user's entry
- **THEN** nothing of that user is removed

#### Scenario: Room the caller cannot read
- **WHEN** the file lies in a room the caller cannot read, or in no private room
- **THEN** the server refuses the request

#### Scenario: Entry of the recovery key
- **WHEN** a member asks to remove the own entry of a file
- **THEN** the entry stored for the recovery key stays as it is

### Requirement: The keys of a user tell which pair is the active one
The server SHALL give a recovery administrator, with each key pair a user holds now, what the user's own client reads to choose the active pair, so that file keys are returned for the pair the user unlocks.

#### Scenario: User with two pairs
- **WHEN** a recovery administrator reads the keys of a user who holds two pairs
- **THEN** the answer lets the client choose the pair the user's own client chooses

### Requirement: A recovery administrator lists the private rooms of the portal

The server SHALL give a recovery administrator of a portal with an active recovery key the private rooms of the portal in pages by keyset, in ascending order of the room id: for each the id, the title, the owner, whether the owner is disabled or removed, whether it is archived, and the numbers of its encrypted, uncovered and not checked files. The answer SHALL carry once the number of private rooms and the time of the last finished check, and no file, member or entry.

#### Scenario: Room of an acting owner
- **WHEN** a recovery administrator who is no member reads the list
- **THEN** the room is named with its owner and both counts

#### Scenario: Room whose owner was removed
- **WHEN** the owner of a room was disabled or removed
- **THEN** the room carries that mark

#### Scenario: Archived room
- **WHEN** a private room is archived
- **THEN** it is listed with the mark of the archive

#### Scenario: Pages read one after another
- **WHEN** the list is read page by page, each page after the last room id of the one before
- **THEN** each room is named once, in ascending order of the room id

#### Scenario: Top of the answer
- **WHEN** any page is read
- **THEN** it carries the number of private rooms of the portal and one time of the last finished check, absent when none was reported

### Requirement: A recovery administrator adds a member to a private room
The server SHALL let a recovery administrator add one active user who holds a personal key, and is no guest, to a private room that is not archived, with a role of the room other than the owner's, whether or not the room has an acting owner. It SHALL write an entry into the history of the room, send an email to its acting owner, unless that is the caller, whatever the owner's notification settings, and record the action in the audit trail. It SHALL give that member no file key.

#### Scenario: Member added to a room with an acting owner
- **WHEN** a recovery administrator adds an active user with a personal key
- **THEN** the user is a member with that role, the history of the room names the addition by the organization, and the owner gets an email

#### Scenario: Files of the added member
- **WHEN** the member was added
- **THEN** the files of the room that have an entry for the recovery key count as files that need access returned to that member

#### Scenario: Guest, group or user without a personal key
- **WHEN** the request names a guest, a group, a disabled user or a user without a personal key
- **THEN** the server refuses it and adds nobody

#### Scenario: Archived room
- **WHEN** the room is archived
- **THEN** the server refuses the request

#### Scenario: Role of the owner
- **WHEN** the request names the role of the owner
- **THEN** the server refuses it

#### Scenario: Letter to the owner
- **WHEN** the acting owner of the room switched the notifications off
- **THEN** the email is sent all the same, and it names the room by its link and not by its title

#### Scenario: Owner adds a member through this route
- **WHEN** the caller is the acting owner of the room
- **THEN** no email is sent, and the history of the room gets its entry

#### Scenario: Person who is a member already
- **WHEN** the request names a member of the room
- **THEN** the server answers 409, and the membership is unchanged

#### Scenario: Refusals told apart
- **WHEN** the server refuses a person without a personal key, a guest, an archived room or a member
- **THEN** each refusal can be told from the others by the answer

### Requirement: A recovery administrator assigns an owner to a private room

The server SHALL let a recovery administrator make a member of the room the owner of a private room, archived or not, whether or not the present owner is active, and only when that member already holds the file keys of every file of the room that has an entry for the recovery key or for the key replaced last. It SHALL write an entry into the history of the room and record the action in the audit trail.

#### Scenario: Owner assigned
- **WHEN** the owner of the room was removed and the named member holds the file keys
- **THEN** the member becomes the owner, and the history of the room names the assignment

#### Scenario: Archived room whose owner is gone
- **WHEN** the room is archived, its owner is disabled, and the named member holds the file keys
- **THEN** the member becomes the owner, and the room stays archived

#### Scenario: Acting owner
- **WHEN** the present owner of the room is an active DocSpace admin or room admin and the named member holds the file keys
- **THEN** the member becomes the owner, and the former owner becomes a room manager and gets an email

#### Scenario: Acting owner of the user type
- **WHEN** the present owner of the room is active and was made a user, and the named member holds the file keys
- **THEN** the member becomes the owner, and the former owner becomes a content creator and gets an email

#### Scenario: Candidate who is a guest or a user
- **WHEN** the named member is a guest or of the user type, whatever their role in the room
- **THEN** the server refuses it with 403 without the type of a missing key, and the owner is unchanged

#### Scenario: Candidate who is no member
- **WHEN** the named user is no member of the room
- **THEN** the server answers 400, and the owner is unchanged

#### Scenario: Candidate without the file keys
- **WHEN** the named user lacks the key of a file that has an entry for the recovery key
- **THEN** the server answers 409, and the owner is unchanged

#### Scenario: File that rests on the former key
- **WHEN** the named user lacks the key of a file whose only entry of the organization is for the key replaced last
- **THEN** the server answers 409, and the owner is unchanged

#### Scenario: Member without a personal key
- **WHEN** the named member holds no personal key
- **THEN** the server answers 403 with the error type of a missing key, and the owner is unchanged

#### Scenario: No list of members
- **WHEN** a recovery administrator who is no member of a room asks for its members
- **THEN** no route of a recovery administrator gives them

#### Scenario: Present owner named
- **WHEN** the named user is the present owner
- **THEN** the server answers 200 and changes nothing

### Requirement: A recovery administrator reads the entries of the recovery key of a room

The server SHALL give a recovery administrator the entries stored for the recovery key of the files of one private room, in pages in ascending order of the file id, each with the id of the user who wrote it. It SHALL give no entry stored for a user or a link, and SHALL record each page with entries in the audit trail before it answers.

#### Scenario: Page of entries
- **WHEN** a recovery administrator asks for the entries of a room after a file id
- **THEN** the answer holds the next entries in ascending order of the file id, each with its author

#### Scenario: Room without entries
- **WHEN** no file of the room has an entry for the recovery key
- **THEN** the answer is empty

#### Scenario: Audit
- **WHEN** entries were read
- **THEN** one audit record names the caller, the room and the files of the page, and an empty page leaves none

### Requirement: A recovery administrator reads the header bytes of files that have an entry
The server SHALL give a recovery administrator the first 4096 bytes of each named file of one private room, as base64, for at most 50 files per call and only for files that have an entry for the recovery key, and SHALL record each call in the audit trail with the room and the files.

#### Scenario: File with an entry
- **WHEN** the named file has an entry for the recovery key
- **THEN** its header bytes are given

#### Scenario: More files than the limit
- **WHEN** a call names more than 50 files
- **THEN** the server refuses it and gives nothing

#### Scenario: File without an entry
- **WHEN** the named file has no entry for the recovery key, or lies in another room
- **THEN** nothing is given for it

#### Scenario: Audit
- **WHEN** header bytes were given
- **THEN** one audit record names the caller, the room and the files

### Requirement: A recovery administrator deletes entries of the recovery key
The server SHALL let a recovery administrator delete the entries stored for the recovery key of at most 200 named files of one private room only when the body carries the hash of the password of the caller's own account, SHALL delete no entry of a user or a link, and SHALL record each call in the audit trail. A file whose entry was deleted SHALL be reported as a file without an entry for the recovery key again.

#### Scenario: Entries deleted
- **WHEN** a recovery administrator names files of a room
- **THEN** their entries for the recovery key are gone, and the report of uncovered files lists them

#### Scenario: Password missing or wrong
- **WHEN** the deletion comes without a password hash or with a wrong one
- **THEN** the server refuses it and deletes nothing

#### Scenario: Refusals told apart
- **WHEN** the server refuses a deletion for the password, or because further attempts are blocked, and another for the room
- **THEN** the first two are 403 with an error type of their own each, and the refusal of the room carries neither

#### Scenario: More files than the limit
- **WHEN** a deletion names more than 200 files
- **THEN** the server refuses it and deletes nothing

#### Scenario: Entries of members
- **WHEN** the entries of the recovery key of a file are deleted
- **THEN** the entries of the members and of the links of that file stay as they are

### Requirement: The time of a finished check is stored for the portal
The server SHALL store, in UTC, the time of a finished check a recovery administrator reports with the id of the recovery key checked, SHALL answer 409 for an id that is not the current key's, and SHALL give the last stored time to recovery administrators with the list of the rooms. It SHALL store nothing else of a check. A time that is not later than the stored one SHALL change and record nothing.

#### Scenario: Time recorded
- **WHEN** a recovery administrator reports a finished check
- **THEN** the time is stored, and the list of the rooms carries it

#### Scenario: Key that is not current
- **WHEN** the report names the id of a recovery key that was replaced
- **THEN** the server answers 409 and stores no time

#### Scenario: Time not later than the stored one
- **WHEN** a recovery administrator reports a check that began when the stored one did, or before it
- **THEN** the server answers 200 with the stored time, and the audit trail gets no second record

#### Scenario: Never checked
- **WHEN** no check was reported
- **THEN** no time is given

### Requirement: The recovery key is disabled, enabled and deleted

The server SHALL disable an active recovery key for a recovery administrator, and enable or delete a disabled one for the portal owner alone, each with the id of the key and the hash of the caller's password. It SHALL answer 409 for another id or a state the call does not fit, and 409 to enabling once the deletion date has come. A deletion SHALL remove every entry of the key before it answers 204.

#### Scenario: Disabled
- **WHEN** a listed recovery administrator disables the key
- **THEN** the answer carries the disabled state and a deletion date 7 days later

#### Scenario: Enabled by somebody else
- **WHEN** a listed recovery administrator enables or deletes the key
- **THEN** the server answers 403 and changes nothing

#### Scenario: Deleted
- **WHEN** the owner deletes the disabled key
- **THEN** no entry of the key is stored when the answer comes, the settings carry no key, and a new one can be created

#### Scenario: Key not disabled
- **WHEN** the owner deletes an active key
- **THEN** the server answers 409 and removes nothing

#### Scenario: SaaS
- **WHEN** any of the three is sent on a SaaS portal
- **THEN** the server answers 403

#### Scenario: New key before the end
- **WHEN** a public key is sent to create or replace while the key is disabled
- **THEN** the server answers 409

#### Scenario: Change of the key not ended
- **WHEN** the active key is sent to be disabled while an entry of a former key is stored
- **THEN** the server answers 409 and the key stays active

### Requirement: A disabled recovery key takes and gives no entry

The server SHALL store no entry for a disabled recovery key, SHALL name its id among the skipped recipients, and SHALL answer 404 on every route that needs an active key. It SHALL go on giving users the entries issued with the key earlier.

#### Scenario: Upload while the key is disabled
- **WHEN** a file-key write names the disabled key next to a member
- **THEN** the member's entry is stored and the id of the key is among the skipped

#### Scenario: Rooms, summary, recovery
- **WHEN** a recovery administrator asks for the rooms, the summary or the files of a user
- **THEN** the server answers 404

### Requirement: The time the words were checked is stored for the portal

The server SHALL store, in UTC, the time a recovery administrator reports that the words of the key with the named id were checked, SHALL answer 409 for an id that is not the current key's, and SHALL give the time to recovery administrators in the files settings. It SHALL take no word.

#### Scenario: Time recorded
- **WHEN** a recovery administrator reports a check
- **THEN** the time is stored and the settings carry it

#### Scenario: Key that is not current
- **WHEN** the report names a replaced key
- **THEN** the server answers 409 and stores nothing

### Requirement: The files settings name the date of the recovery key and the former keys
The server SHALL add to the recovery key of the files settings the time the key was created and the ids of the former keys of the portal, each with the mark that its words may be known to others when the change said so. For a recovery administrator alone it SHALL add the delay between disabling and deletion and, while entries of a former key are stored, the id and the public key of that key and the time of the change.

#### Scenario: Signed-in user
- **WHEN** a user who is no recovery administrator reads the files settings after a change
- **THEN** the answer names the time of the current key and the ids of the former keys with their marks, and neither the public key of a former key nor the delay

#### Scenario: Recovery administrator during a change
- **WHEN** a recovery administrator reads them while an entry of the former key is stored
- **THEN** the answer also carries the id and the public key of that key and the time of the change

#### Scenario: Change ended
- **WHEN** the last entry of the former key was deleted
- **THEN** the public key of the former key is given to nobody, and its id and its mark stay among the former keys

#### Scenario: Portal without a recovery key
- **WHEN** the portal has no recovery key
- **THEN** the answer is what it was before, and it names no former key

#### Scenario: Key stored without its time
- **WHEN** the portal holds a key stored without the time of its creation
- **THEN** the answer carries the key without that time

### Requirement: A mark of known words is given with the change and stays
The server SHALL store the mark that the words of a former key may be known to others only as the change of the key says it, SHALL keep it for as long as the portal exists, and SHALL offer no way to take it back or to give it later.

#### Scenario: Change with the mark
- **WHEN** the key is changed with the mark
- **THEN** every later answer of the files settings that carries a recovery key names that former key with the mark, after the end of the change too

#### Scenario: Repeated request
- **WHEN** the same public key is sent again with another mark
- **THEN** the stored mark is unchanged

### Requirement: The entries of a former key stay until the portal owner deletes them
The server SHALL keep the entries stored for a former key through every other write, and SHALL delete all of them for the portal owner alone, with the id of that key and the hash of the password of the owner's account. It SHALL answer 204 only when none is left; the change of the key has ended then. It SHALL delete no entry of the current key, of a user or of a link, and SHALL record the call in the audit trail and announce it.

#### Scenario: Deleted
- **WHEN** the owner sends the id of the former key and the right password
- **THEN** no entry of that key is stored when the answer comes, and the current key can be disabled or changed again

#### Scenario: Somebody else
- **WHEN** a listed recovery administrator sends the request
- **THEN** the server answers 403 and deletes nothing

#### Scenario: Password missing or wrong
- **WHEN** the request comes without a password hash or with a wrong one
- **THEN** the server refuses it as it refuses a change of the key, and deletes nothing

#### Scenario: Another id
- **WHEN** the id is not that of the key replaced last
- **THEN** the server answers 409 and deletes nothing

#### Scenario: Answer lost
- **WHEN** the owner repeats the call for the key replaced last after its entries were deleted
- **THEN** the server answers 204, and the audit trail gets no second record

#### Scenario: Deletion broken off
- **WHEN** a deletion fails
- **THEN** the change has not ended, every entry of the former key is still stored, and a repeated call deletes them

#### Scenario: Entries issued with the former key
- **WHEN** the entries of the former key are deleted
- **THEN** the entries the users got with it stay as they are

### Requirement: A recovery administrator reads what still rests on the former key
The server SHALL give a recovery administrator, for one private room, the entries of the former key of those files that have none for the current key, in pages in ascending order of the file id, each with the id of its author, and the first 4096 bytes of at most 50 such files per call. Archived rooms SHALL be served like any other. Each page with entries and each call for headers SHALL be recorded in the audit trail.

#### Scenario: Page of entries
- **WHEN** a recovery administrator asks for the entries of the former key in a room after a file id
- **THEN** the answer holds the next entries in ascending order of the file id

#### Scenario: File with both entries
- **WHEN** a file has an entry for the former key and one for the current key
- **THEN** it is not in the answer

#### Scenario: No former key
- **WHEN** no entry of a former key is stored on the portal, or the id is neither that of the former key nor that of the current one
- **THEN** the server answers 404

### Requirement: A recovery administrator writes entries for the current key in a room
The server SHALL store entries for the current recovery key that a recovery administrator sends for files of one private room, archived ones included, whether or not the administrator is a member: at most 200 per request, each only for a file that has an entry of the former key and none of the current one, and each a version 3 wrap that names the caller as its maker. It SHALL answer per element, SHALL keep the entries of the former key and SHALL record each request in the audit trail.

#### Scenario: Entries stored
- **WHEN** a recovery administrator sends entries for files that rest on the former key only
- **THEN** they are stored, and both entries of each file exist

#### Scenario: Entry written meanwhile
- **WHEN** a member wrote an entry for the current key of a file before the element is stored
- **THEN** that element is answered 409, the stored entry is unchanged and the others are stored

#### Scenario: File without an entry of the former key
- **WHEN** an element names a file of the room that has none
- **THEN** that element is answered 404 and nothing is stored for it

#### Scenario: File outside the room
- **WHEN** an element names a file that is no encrypted file of the room
- **THEN** that element is refused and the others are stored

#### Scenario: Wrap of another maker or format
- **WHEN** an element holds a value that is no version 3 wrap, or one that names another maker
- **THEN** that element is answered 400 and nothing is stored for it

#### Scenario: Another key id
- **WHEN** the request names an id that is not that of the current key
- **THEN** the server answers 409 and stores nothing

#### Scenario: Anybody else
- **WHEN** a member of the room who is no recovery administrator sends the request
- **THEN** the server answers 403 and stores nothing

### Requirement: The coverage counts the files that rest on the former key only
The server SHALL add to the summary of the coverage and to each room of the list of private rooms the number of encrypted files that have an entry for the former key and none for the current one. These files SHALL also count as files without an entry for the active key. The number SHALL be 0 while no entry of a former key is stored.

#### Scenario: Right after a change
- **WHEN** the key of a portal with prepared files was changed and nothing was written since
- **THEN** the number equals the number of files that were prepared

#### Scenario: File prepared for both
- **WHEN** a file has an entry for each of the two keys
- **THEN** it is counted as prepared and not among the files that rest on the former key

#### Scenario: Archived room
- **WHEN** such a file lies in an archived room
- **THEN** it is counted

### Requirement: The people who hold entries issued with a former key are listed
The server SHALL give a recovery administrator, in pages, the ids of the active users who hold a file-key entry that names a former recovery key as its sender, each with the number of such files in private rooms. It SHALL give no file id, no key and no entry.

#### Scenario: User with an issued entry
- **WHEN** a user holds an entry issued with a former key
- **THEN** the user is named with the number of files

#### Scenario: Entry replaced by the user
- **WHEN** the user's client replaced the last such entry by the user's own
- **THEN** the user is not named

#### Scenario: Anybody else
- **WHEN** a caller who is no recovery administrator asks
- **THEN** the server answers 403
