# Spec Delta

## ADDED Requirements

### Requirement: Versioned Document Server encryption contract
The client SHALL rely on a written, versioned contract with the Document Server for encrypted files. It SHALL state how the editor's web client reads the encryption keys entry, that the DSE3 container is decrypted and re-encrypted in the browser with the crypto library the Document Server ships, which container versions its shipped library reads and writes (2 in build 10.0.0.133), which library build ships, how the signed token treats the entry, and the first Document Server version.

#### Scenario: Contract referenced by version
- **WHEN** the client builds the editor configuration for an encrypted file
- **THEN** the configuration carries the contract version the client implements

#### Scenario: Save round-trip
- **WHEN** the user saves an encrypted document in the editor
- **THEN** the editor encrypts it in the browser with the same DEK, the server stores it as a new encrypted version, and no new key wraps are written

#### Scenario: Container versions
- **WHEN** the Document Server opens a file stored as a DSE3 version-2 or version-3 container and saves it
- **THEN** it decrypts either version and saves a container of the version its shipped library writes (version 2 in build 10.0.0.133), which the portal reads

#### Scenario: Plaintext stays in the browser
- **WHEN** an encrypted document is opened, edited and saved in the editor
- **THEN** neither the DEK nor the document's plaintext MUST be sent to the Document Server or to the portal

#### Scenario: Library build identified
- **WHEN** the crypto library the Document Server ships is read
- **THEN** its first line and its exported constants name the library version and the source commit, and the contract names that library version as the minimum

### Requirement: Editor fails closed without the crypto library
When the editor configuration carries a DEK and the Document Server's web client cannot decrypt (its crypto library is missing or the page is not a secure context), the editor SHALL report an error and SHALL NOT open the bytes as a document or stay silently without encryption.

#### Scenario: Library missing in the frame
- **WHEN** an encrypted file is opened and the editor frame has no crypto library or no WebCrypto
- **THEN** the editor shows an error, no document is rendered and no save is possible

### Requirement: Distinct errors for undecryptable containers
The editor SHALL report a distinct error when the container cannot be decrypted with the given DEK, fails authentication, or carries a container version the shipped library does not read, so the user and the logs can tell a wrong key from an unsupported format.

#### Scenario: Unsupported container version
- **WHEN** the editor opens a container whose version the shipped library does not read
- **THEN** an error naming the unsupported version is reported and nothing is rendered

#### Scenario: Wrong key or tampered container
- **WHEN** decryption or authentication of the container fails
- **THEN** an error naming the decryption failure is reported and nothing is rendered

### Requirement: Change encryption format
Every co-editing change of an encrypted document SHALL leave the browser as the marker `ENCRYPTED;` followed by base64 of a random 12-byte IV and the AES-256-GCM ciphertext, under the file's DEK, of the marker `DECRYPTED;` plus the change; a received change whose decryption or marker check fails SHALL be rejected rather than applied.

#### Scenario: Change relayed
- **WHEN** a co-editor's change reaches the Document Server
- **THEN** it carries the `ENCRYPTED;` marker and the typed text MUST NOT be recoverable without the DEK

#### Scenario: Corrupted change
- **WHEN** a received change does not decrypt to the `DECRYPTED;` marker
- **THEN** the editor rejects the batch and reports a changes error instead of applying it

### Requirement: Editors covered
Encrypted editing SHALL cover documents, spreadsheets, presentations and PDF (including PDF forms) through the same key hand-off, since the Document Server ships the crypto add-on in each editor bundle.

#### Scenario: Spreadsheet in a private room
- **WHEN** a member opens an encrypted spreadsheet from a private room
- **THEN** it is decrypted in the browser, edited, saved encrypted and reopened like a document

#### Scenario: Presentation in a private room
- **WHEN** a member opens an encrypted presentation from a private room
- **THEN** it is decrypted in the browser, edited, saved encrypted and reopened like a document

### Requirement: Document Server capability check before opening
The client SHALL learn from the server whether the connected Document Server declares encrypted-editing support, and SHALL NOT mount the editor for an encrypted file when the capability is absent. The user SHALL see Common:PrivateRoomEditorNotSupported instead of the editor.

#### Scenario: Capability absent
- **WHEN** an encrypted file is opened and the Document Server does not declare encrypted-editing support
- **THEN** the key flow is not started, no DEK is unwrapped, and Common:PrivateRoomEditorNotSupported is shown

#### Scenario: Capability present
- **WHEN** the Document Server declares the capability
- **THEN** the key flow runs as specified and the editor is mounted when keys are ready

#### Scenario: Editor refused by the server
- **WHEN** the server refuses the editor configuration of an encrypted file of a private room because the Document Server cannot work with encrypted files
- **THEN** Common:PrivateRoomEditorNotSupported is shown, not the server's message or a format error

### Requirement: Encrypted files can be co-edited
The system SHALL let several members edit an encrypted file at the same time. Each co-editor's editor SHALL obtain the DEK from that member's own access entry, and the Document Server SHALL relay and store only changes encrypted with the DEK.

#### Scenario: Second editor
- **WHEN** a member with an access entry opens an encrypted file that another member is editing
- **THEN** both edit the file and each sees the other's changes

#### Scenario: Changes encrypted at the Document Server
- **WHEN** co-editing changes of an encrypted file reach the Document Server
- **THEN** every stored change is ciphertext and the typed text MUST NOT be readable there

### Requirement: Saved encrypted file reopens without replaying its changes
After the editor saves an encrypted document, the system SHALL open it again from a base that matches the editing session: a later open SHALL NOT apply changes that the saved version already contains, so a saved encrypted file always opens.

#### Scenario: Reopen after save
- **WHEN** a user saves an encrypted document in the editor, everyone closes it, and the user opens it again
- **THEN** the saved version opens with the saved content and no change error

#### Scenario: Rejoin after a save
- **WHEN** a member saves an encrypted document and opens it again while another member is still editing it
- **THEN** the member rejoins the same session and sees the current content without a change error

#### Scenario: Reopen after leaving without saving
- **WHEN** a member leaves an encrypted document without saving and opens it again while its editing session lasts
- **THEN** the unsaved edits are there and no change error occurs

#### Scenario: Session over
- **WHEN** the editing session of a saved encrypted document has ended and a member opens it
- **THEN** a new session starts from the latest saved version

### Requirement: Document address reachable from the browser
For an encrypted file, the document address in the editor configuration SHALL be reachable from the user's browser, because the editor downloads and decrypts the file there. An address meant only for requests from the Document Server to the portal SHALL NOT be used for it.

#### Scenario: Internal address for the Document Server
- **WHEN** the portal uses an internal address for requests from the Document Server that the user's browser cannot reach
- **THEN** the document address of an encrypted file uses an address the browser reaches, and the editor opens the file

### Requirement: Decrypted copies only on the user's device
The editor SHALL offer download-as and save-copy-as for an encrypted file only as a copy built in the browser and saved to the user's device, decrypted, as DOCX or PDF. Such a copy SHALL NOT be stored in a portal folder and SHALL NOT be produced by Document Server conversion.

#### Scenario: Download as DOCX
- **WHEN** the user downloads an encrypted document as DOCX from the editor
- **THEN** a decrypted DOCX is saved on the user's device and no conversion request reaches the Document Server

#### Scenario: Save copy as
- **WHEN** the user chooses save-copy-as for an encrypted document
- **THEN** a decrypted copy is saved on the user's device and no file MUST be created in any portal folder

### Requirement: Print allowed for encrypted files
The editor SHALL allow printing an encrypted document; the printable PDF is built in the browser from the decrypted document already loaded in the editor session.

#### Scenario: Print
- **WHEN** the user prints an encrypted document from the editor
- **THEN** the print dialog opens with the decrypted content and nothing is sent to the Document Server for conversion

### Requirement: Version history withheld in the editor for encrypted files
The editor SHALL NOT attach version-history events for an encrypted file, matching the client, where version operations are withheld for encrypted files.

#### Scenario: History rights on an encrypted file
- **WHEN** the user has history rights and opens an encrypted file
- **THEN** no history events are attached and the history panel is unavailable

### Requirement: Encrypted PDF forms are filled as edits
The editor SHALL let a member with edit rights create, edit and fill an encrypted PDF form in a private room through the edit mode, and SHALL save it as a new encrypted version of the same file.

#### Scenario: Form filled and saved
- **WHEN** a member fills the fields of an encrypted PDF form in a private room and saves it
- **THEN** a new encrypted version of the form is stored and the file is still a form

### Requirement: Encrypted form keeps its form flag when saved
When the editor saves an encrypted PDF form, the saved DSE3 container SHALL carry the form flag in its header, as the container the form was opened from did.

#### Scenario: Form flag after a save
- **WHEN** the editor saves an encrypted PDF form whose header carries the form flag
- **THEN** the header of the saved container carries the form flag

### Requirement: Encrypted forms are not submitted to form-data collection
The system SHALL NOT accept a form submission of an encrypted file into form-data collection, where it would be stored without encryption and its field values reported in plaintext. The editor configuration of an encrypted file SHALL NOT offer the submit action, and the server SHALL refuse a submit of a file in a private room before storing anything.

#### Scenario: Submission refused
- **WHEN** the editor sends a submit of an encrypted PDF form that lies in a private room
- **THEN** the server refuses it, no result file is stored, and no field value MUST be indexed, exported or sent to an external database

#### Scenario: Submit action absent
- **WHEN** an encrypted PDF form is opened in the editor
- **THEN** the editor configuration offers no submit action

### Requirement: Share to fill out hidden in a private room
The editor SHALL NOT offer "Share to fill out" for a PDF form in a private room, since its destinations, a form-filling room and a virtual data room, take the form out of the private room.

#### Scenario: Form opened in a private room
- **WHEN** an encrypted PDF form is opened for editing in a private room
- **THEN** the "Share to fill out" action is absent from the editor

### Requirement: SDK does not hand an encrypted file to the host
The SDK SHALL NOT pass the opening of an encrypted file to the embedding host: for such a file the `onEditorOpen` event is not sent even when the host subscribed to it, and the SDK opens the editor itself, since only the portal's editor page runs the key flow. The event SHALL be sent as before for a file that is not encrypted.

#### Scenario: Host subscribed, encrypted file
- **WHEN** a host that subscribed to `onEditorOpen` embeds the SDK and a user opens an encrypted file
- **THEN** no `onEditorOpen` event is sent, no data of the file reaches the host, and the SDK opens the editor itself

#### Scenario: Host subscribed, file not encrypted
- **WHEN** the same host embeds the SDK and a user opens a file that is not encrypted
- **THEN** the `onEditorOpen` event is sent with the file and the SDK opens no editor

### Requirement: New document from the editor withheld for encrypted files
The editor SHALL NOT offer its create-new action for an encrypted file: the action creates a file that is not encrypted in the folder of the open one, which the server refuses in a private room.

#### Scenario: New document from an encrypted file
- **WHEN** an encrypted file is opened in the editor
- **THEN** the editor has no create-new action and no file creation is requested

#### Scenario: New document from a file that is not encrypted
- **WHEN** a file that is not encrypted is opened in the editor in the same tab
- **THEN** the create-new action is offered as before

### Requirement: Mention notifications of an encrypted file carry no comment text
The editor SHALL send the mention notification of an encrypted file to the portal with an empty message, so the comment text never reaches the server; the mentioned addresses and the link to the place in the document SHALL be sent as for any file.

#### Scenario: Mention in an encrypted file
- **WHEN** a user mentions a room member in a comment of an encrypted file
- **THEN** the notification request carries the addresses and the link, and its message MUST be empty

#### Scenario: Mention in a file that is not encrypted
- **WHEN** a user mentions someone in a comment of a file that is not encrypted
- **THEN** the notification request carries the comment text as before

### Requirement: Crypto engine identifier and desktop key pair come from the user's key set
The page SHALL take the crypto engine identifier of an encrypted file's editor configuration, and under the desktop application the key pair it hands over, from the key set it reads for the signed-in user, and SHALL take neither from the editor configuration of the server.

#### Scenario: Desktop key pair comes from the loaded key set
- **WHEN** the editor page runs in the desktop application and the key set of the user has been read
- **THEN** the desktop application is given the public key, the sealed private key and the crypto engine id of the selected key of that set

#### Scenario: Configuration without key pairs
- **WHEN** the editor configuration of an encrypted file carries no key pair
- **THEN** the keys reach the ready state, and the desktop application gets its key pair, as with one

## MODIFIED Requirements

### Requirement: DEK handed to the editor configuration
The editor SHALL pass the base64-encoded DEK, a crypto engine identifier and the contract version to the editor configuration under the encryption keys entry, keeping the document address pointing at the ciphertext stored on the server. The entry SHALL be typed in the editor configuration types, and the DEK SHALL stay outside the signed token, so that it never reaches the portal or the Document Server.

#### Scenario: Configuration extended
- **WHEN** keys reach the ready state
- **THEN** the editor configuration contains the DEK, crypto engine id and contract version
- **AND** the document URL is unchanged and still references the encrypted blob

#### Scenario: Engine id taken from the server
- **WHEN** the key the page selected from the key set it read carries a crypto engine id
- **THEN** that engine id is used; otherwise the entry carries none

#### Scenario: Token handling
- **WHEN** the server signs the editor configuration of an encrypted file
- **THEN** the DEK is not part of the signed payload, and the Document Server accepts the configuration with the DEK beside it

### Requirement: SDK opens encrypted files only with the Document Server capability
The SDK file list SHALL refuse to open an encrypted file in the editor while the Document Server capability is absent and SHALL show Common:PrivateRoomEditorNotSupported; when the capability is present it SHALL open the file through the same key flow as the client.

#### Scenario: Open from the SDK
- **WHEN** a user opens an encrypted file from a private room in the SDK and the capability is absent
- **THEN** an info toast with Common:PrivateRoomEditorNotSupported is shown and no editor is opened

#### Scenario: Open from the SDK with capability
- **WHEN** a user opens an encrypted file from a private room in the SDK and the capability is present
- **THEN** the editor opens and the key flow runs as in the client

### Requirement: Document Server save keeps the encrypted flag
The server SHALL accept the encrypted flag from the Document Server callback and SHALL store the returned content as an encrypted version of the file. A save of a file whose current version is encrypted that arrives without the encrypted flag SHALL be refused, and the previous version SHALL stay current.

#### Scenario: Callback with encrypted content
- **WHEN** the Document Server reports a save with the encrypted flag set
- **THEN** the new version is stored with the encrypted flag and is served as ciphertext afterwards

#### Scenario: Callback without the flag
- **WHEN** the Document Server reports a save of an encrypted file without the encrypted flag
- **THEN** the save is refused, no version MUST be stored as not encrypted, and the previous encrypted version stays current

## RENAMED Requirements

- FROM: `### Requirement: SDK does not open encrypted files in the editor`
- TO: `### Requirement: SDK opens encrypted files only with the Document Server capability`

## REMOVED Requirements

### Requirement: Co-authoring flag cleared for encrypted files
**Reason**: Co-editing of encrypted files is allowed (decided 2026-10-29), and the Document Server does not read the flag.
**Migration**: Stop clearing `canCoAuthoring` for encrypted files; the generic co-editing configuration applies.

### Requirement: Editor actions without encrypted-specific handling
**Reason**: Replaced by explicit per-action policies (decrypted copies on the device, print, version history, PDF forms).
**Migration**: Implement the policies above; the generic flows stay for non-encrypted files.

### Requirement: No Document Server version is declared
**Reason**: Replaced by the versioned contract and the capability check.
**Migration**: The client declares the contract version it implements and refuses to open encrypted files when the Document Server lacks the capability.
