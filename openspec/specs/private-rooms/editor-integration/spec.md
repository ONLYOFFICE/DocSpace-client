# Editor Integration Specification

## Purpose
Describes what the document editor application does when it opens a file of a private (end-to-end encrypted) room, and the server and Document Server behaviour the client relies on. Before opening, the client checks that the Document Server can encrypt; the browser then obtains the file's data encryption key (DEK) and hands it to the editor configuration, and the Document Server's web client decrypts the document and encrypts every change in the browser. Actions that would take content out of the encryption (save-as, version history, share to fill out, form submission) are withheld for encrypted files. Implementation: packages/doceditor/src/hooks/useFileEncryptionKeys.ts, packages/doceditor/src/components/Editor.tsx, packages/doceditor/src/components/EncryptionProviderWrapper.tsx, packages/doceditor/src/hooks/useEditorEvents.ts, packages/doceditor/src/utils/actions.ts, packages/doceditor/src/utils/initDesktop.ts, packages/shared/services/private-room/editor-capability.ts, packages/sdk/src/app/(personal-files)/_components/docs-layout/open-encrypted.ts; server products/ASC.Files/Server/Api/EditorController.cs, Core/Helpers/DocSpaceHelper.cs, Core/Utils/FileChecker.cs, Core/Services/DocumentService/Configuration.cs, Core/Services/DocumentService/DocumentServiceTracker.cs, Core/Services/DocumentService/DocumentServiceEncryptionChecker.cs, Core/HttpHandlers/FileHandler.ashx.cs.

## Requirements

### Requirement: Editor loads the caller's key envelopes before opening an encrypted file
The editor application SHALL load the current user's encryption key envelopes from the server when it starts, and SHALL wrap the editor page in the encryption provider so that unlock dialogs are available to the key-resolution flow. A failed load SHALL NOT be taken for an empty list: for an encrypted file the flow SHALL end in the load-failed state, from which the load can be repeated.

#### Scenario: Envelopes loaded on start
- **WHEN** the editor page opens for any file
- **THEN** the user's key envelopes are requested from the server and kept in the encryption provider
- **AND** the passphrase modal and key-change dialog are mounted for later use

#### Scenario: Envelopes could not be loaded
- **WHEN** the request for the user's key envelopes fails and the file is encrypted
- **THEN** the key-resolution flow ends in the load-failed state, not in the state of a user without a key

#### Scenario: User without a key
- **WHEN** the envelopes are loaded, hold no key, and the file is encrypted
- **THEN** the key-resolution flow ends in the no-key state and the editor is not mounted

### Requirement: Editor fetches the file's access entries
For a file marked encrypted, the editor SHALL fetch the file's encryption access entries and SHALL require that an entry for the calling user exists before continuing. One attempt SHALL send that request once, however often the key flow restarts. A request that got no answer from the server SHALL be repeated once; a failed fetch SHALL then end the flow in the load-failed state, apart from the no-access state of a missing entry.

#### Scenario: Caller has an entry
- **WHEN** the access entries contain a wrap for the current user
- **THEN** the key-resolution flow continues to unlock the identity

#### Scenario: Caller has no entry
- **WHEN** the access entries contain no wrap for the current user
- **THEN** the key-resolution flow ends in the no-access state and the editor is not mounted

#### Scenario: Access entries could not be fetched
- **WHEN** the server answers the request for the access entries with an error
- **THEN** the key-resolution flow ends in the load-failed state and the editor is not mounted
- **AND** the request is not repeated until the user presses Common:TryAgain

#### Scenario: Key flow restarts within one attempt
- **WHEN** the user's key list arrives or the key state changes while the file is being opened
- **THEN** the key-resolution flow goes on with the access entries already requested
- **AND** no second request for them is sent

#### Scenario: Request without an answer
- **WHEN** the request for the access entries gets no answer from the server and the repeated request succeeds
- **THEN** the key-resolution flow continues without the load-failed state being shown

#### Scenario: Repeated request without an answer
- **WHEN** the request for the access entries and its one repeat both get no answer
- **THEN** the key-resolution flow ends in the load-failed state and the editor is not mounted

### Requirement: Identity unlock precedes key unwrap
The editor SHALL unlock the user's identity through the shared passphrase or passkey dialog before unwrapping the file key, and SHALL remain in the unlocking state while the dialog is open. A dismissed dialog SHALL end the flow in the unlock-cancelled state, from which the unlock can be requested again without a page reload.

#### Scenario: User unlocks
- **WHEN** the user enters the correct passphrase or completes passkey unlock
- **THEN** the identity becomes available and the file key is unwrapped

#### Scenario: User cancels unlock
- **WHEN** the user dismisses the unlock dialog
- **THEN** the flow stays in the unlocking state while keys are still loading, or moves to the unlock-cancelled state once the user's key is known

#### Scenario: Unlock requested again
- **WHEN** the user presses Common:UnlockKey in the unlock-cancelled state and unlocks
- **THEN** the file key is unwrapped and the editor is mounted, without a page reload

### Requirement: Sender keys resolved including subfolders
The editor SHALL resolve the public keys of the room members who may have wrapped the file key, locating the owning room even when the file sits in a subfolder of the private room.

#### Scenario: File in a subfolder
- **WHEN** an encrypted file is opened from a subfolder of a private room
- **THEN** the room's member keys are loaded from the room that contains the subfolder
- **AND** the wrap created by the uploader is verified against those keys

### Requirement: DEK unwrapped in the browser
The editor SHALL unwrap the file's data encryption key in the browser using the unlocked identity, applying the same trust-on-first-use checks as the file download path.

#### Scenario: Successful unwrap
- **WHEN** the caller's wrap entry and the sender's pinned key are valid
- **THEN** the DEK is available in memory for the editor configuration

#### Scenario: Sender key mismatch
- **WHEN** the sender's public key differs from the pinned key and the user refuses the change
- **THEN** the unwrap fails and the editor is not mounted

### Requirement: Display name recovered from the file header
The editor SHALL recover the real file name by reading only the first 4 KiB of the ciphertext through an HTTP Range request and decrypting the name field of the file header with the DEK, and SHALL use that name as the document title.

#### Scenario: Name recovered
- **WHEN** the DEK is available and the range request succeeds
- **THEN** the document title shown in the editor is the decrypted name instead of the opaque server placeholder

#### Scenario: Range request fails
- **WHEN** the header cannot be fetched or decrypted
- **THEN** the editor keeps the opaque placeholder title and still proceeds to open the file

### Requirement: DEK handed to the editor configuration
The editor SHALL pass the base64-encoded DEK, a crypto engine identifier and the contract version to the editor configuration under the encryption keys entry, keeping the document address pointing at the ciphertext stored on the server. The entry SHALL be typed in the editor configuration types, and the DEK SHALL stay outside the signed token, so that it never reaches the portal or the Document Server.

#### Scenario: Configuration extended
- **WHEN** keys reach the ready state
- **THEN** the editor configuration contains the DEK, crypto engine id and contract version
- **AND** the document URL is unchanged and still references the encrypted blob

#### Scenario: Engine id taken from the server
- **WHEN** the server configuration names a crypto engine id
- **THEN** that engine id is used; otherwise the client default is used

#### Scenario: Token handling
- **WHEN** the server signs the editor configuration of an encrypted file
- **THEN** the DEK is not part of the signed payload, and the Document Server accepts the configuration with the DEK beside it

### Requirement: Editor not mounted until keys are ready
For an encrypted file, the editor SHALL NOT mount the document editor component until the key flow reports the ready state. It SHALL show a message of its own for each state the flow ends in, with an action where the step can be repeated: Common:UnlockKey after a dismissed unlock, Common:TryAgain after a failed request and Common:GenerateNewKey for a user without a key.

#### Scenario: Keys loading
- **WHEN** the key flow is loading or unlocking
- **THEN** a loading state is shown and the editor component is absent

#### Scenario: Key flow error
- **WHEN** the key flow ends in the error state
- **THEN** the page shows the text of Common:SomethingWentWrong and no editor component

#### Scenario: Unlock dismissed
- **WHEN** the key flow ends in the unlock-cancelled state
- **THEN** the page shows Common:EncryptedFileUnlockToOpen with the button Common:UnlockKey and no editor component

#### Scenario: No access entry
- **WHEN** the key flow ends in the no-access state
- **THEN** the page shows Common:EncryptedFileNoAccessYet, no button and no editor component

#### Scenario: Wrapped for a key the user no longer holds
- **WHEN** the user's access entry of the file names a key that is not in the user's key list and the unlocked key does not open it
- **THEN** the page shows Common:EncryptedFileKeyReplaced, no button and no editor component

#### Scenario: Issued with a former key the device does not accept
- **WHEN** the user's access entry was issued with a former organization key that is marked as possibly known to others or that this device did not confirm
- **THEN** the page shows Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileIssuedClosedHint, which sends the user to an administrator, no button and no editor component

#### Scenario: No key
- **WHEN** the key flow ends in the no-key state
- **THEN** a dialog titled Common:EncryptedFileNoKeyTitle shows Common:EncryptedFileNoKeyText with the actions Common:GenerateNewKey and Common:CloseButton, and no editor component is mounted

#### Scenario: Request failed
- **WHEN** the key flow ends in the load-failed state
- **THEN** the page shows Common:EncryptionKeysLoadFailed with the button Common:TryAgain and no editor component

#### Scenario: Retry after a failed request
- **WHEN** the user presses Common:TryAgain and the repeated request succeeds
- **THEN** the key flow goes on from that step and the editor is mounted once it is ready, without a page reload

#### Scenario: Key imported again
- **WHEN** the user deleted their key and imported the same key again from its export, so that the wraps of earlier files name a key id that the key list no longer holds
- **THEN** the key flow reaches the ready state and the editor is mounted

### Requirement: Editor error of an encrypted file offers a reload
When the editor reports an error for an encrypted file, the page SHALL show Common:SomethingWentWrong with the error description in place of the editor and SHALL offer Common:TryAgain, which loads the page again with a new configuration and a new key flow. The page SHALL NOT repeat the opening by itself.

#### Scenario: Editor error with the button
- **WHEN** the editor reports an error for an encrypted file
- **THEN** the page shows Common:SomethingWentWrong, the error description and the button Common:TryAgain, and no editor component

#### Scenario: Try again after an editor error
- **WHEN** the user presses Common:TryAgain on that page
- **THEN** the page is loaded again

#### Scenario: No repeat without the user
- **WHEN** the editor reports an error for an encrypted file and the user does nothing
- **THEN** the page stays on the error and is not loaded again

#### Scenario: Editor error on a plain file
- **WHEN** the editor reports an error for a file that is not encrypted
- **THEN** the editor stays mounted and no button is added

### Requirement: AI editor tools disabled for encrypted files
The editor SHALL NOT register the AI editor-tool bridge for an encrypted file, even when the user is authenticated and AI is otherwise available.

#### Scenario: Encrypted file opened
- **WHEN** an encrypted file is opened by an authenticated user
- **THEN** the AI tool connector is not initialised for that session

### Requirement: Editor configuration carries the file key object
The client SHALL set the encryption keys entry of the editor configuration to the file key object the editor reads, for an encrypted file located in a private room.

#### Scenario: File in a private room
- **WHEN** the editor is configured for an encrypted file whose room is private
- **THEN** the encryption keys entry holds the file key object the editor reads

### Requirement: Document Server save keeps the encrypted flag
The server SHALL accept the encrypted flag from the Document Server callback and SHALL store the returned content as an encrypted version of the file. A save of a file whose current version is encrypted that arrives without the encrypted flag SHALL be refused, and the previous version SHALL stay current.

#### Scenario: Callback with encrypted content
- **WHEN** the Document Server reports a save with the encrypted flag set
- **THEN** the new version is stored with the encrypted flag and is served as ciphertext afterwards

#### Scenario: Callback without the flag
- **WHEN** the Document Server reports a save of an encrypted file without the encrypted flag
- **THEN** the save is refused, no version MUST be stored as not encrypted, and the previous encrypted version stays current

### Requirement: File handler serves ciphertext for encrypted files
The server SHALL serve the stored ciphertext of an encrypted file unchanged when the browser downloads it by its address with a valid stream key.

#### Scenario: Encrypted file requested
- **WHEN** the browser requests an encrypted file by its address with a valid stream key
- **THEN** the stored ciphertext is returned as is

### Requirement: Conversion refused for private rooms
The server SHALL refuse conversion results and document-builder results that would read from or write into a private room.

#### Scenario: Conversion into a private room
- **WHEN** a conversion target folder belongs to a private room
- **THEN** the conversion is refused

#### Scenario: Conversion of a private-room file
- **WHEN** a file located in a private room is submitted for conversion
- **THEN** the conversion is refused

### Requirement: PDF forms classified from the encrypted header
The server SHALL classify an encrypted PDF as a form by reading the form flag from the unencrypted file header instead of scanning the document content.

#### Scenario: Flag set
- **WHEN** the header flags byte has the form bit set
- **THEN** the file is treated as a PDF form

#### Scenario: Flag clear
- **WHEN** the header flags byte has the form bit clear
- **THEN** the file is treated as a plain PDF

### Requirement: Legacy desktop path uses editor-provided keys
When the editor runs inside the desktop application, the editor SHALL request file access through the desktop-specific access call, which has no server route and is answered with 404.

#### Scenario: Desktop session
- **WHEN** the editor is initialised in the desktop application for an encrypted file
- **THEN** the desktop access call is sent, which the server answers with 404, so no file keys are obtained through it

### Requirement: SDK opens encrypted files only with the Document Server capability
The SDK file list SHALL refuse to open an encrypted file in the editor while the Document Server capability is absent and SHALL show Common:PrivateRoomEditorNotSupported; when the capability is present it SHALL open the file through the same key flow as the client.

#### Scenario: Open from the SDK
- **WHEN** a user opens an encrypted file from a private room in the SDK and the capability is absent
- **THEN** an info toast with Common:PrivateRoomEditorNotSupported is shown and no editor is opened

#### Scenario: Open from the SDK with capability
- **WHEN** a user opens an encrypted file from a private room in the SDK and the capability is present
- **THEN** the editor opens and the key flow runs as in the client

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

### Requirement: Version history withheld in the editor for encrypted files
The editor SHALL NOT attach version-history events for an encrypted file, matching the client, where version operations are withheld for encrypted files.

#### Scenario: History rights on an encrypted file
- **WHEN** the user has history rights and opens an encrypted file
- **THEN** no history events are attached and the history panel is unavailable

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

### Requirement: New document from the editor withheld for encrypted files
The editor SHALL NOT offer its create-new action for an encrypted file: the action creates a file that is not encrypted in the folder of the open one, which the server refuses in a private room.

#### Scenario: New document from an encrypted file
- **WHEN** an encrypted file is opened in the editor
- **THEN** the editor has no create-new action and no file creation is requested

#### Scenario: New document from a file that is not encrypted
- **WHEN** a file that is not encrypted is opened in the editor in the same tab
- **THEN** the create-new action is offered as before

### Requirement: SDK does not hand an encrypted file to the host
The SDK SHALL NOT pass the opening of an encrypted file to the embedding host: for such a file the `onEditorOpen` event is not sent even when the host subscribed to it, and the SDK opens the editor itself, since only the portal's editor page runs the key flow. The event SHALL be sent as before for a file that is not encrypted.

#### Scenario: Host subscribed, encrypted file
- **WHEN** a host that subscribed to `onEditorOpen` embeds the SDK and a user opens an encrypted file
- **THEN** no `onEditorOpen` event is sent, no data of the file reaches the host, and the SDK opens the editor itself

#### Scenario: Host subscribed, file not encrypted
- **WHEN** the same host embeds the SDK and a user opens a file that is not encrypted
- **THEN** the `onEditorOpen` event is sent with the file and the SDK opens no editor

### Requirement: Mention notifications of an encrypted file carry no comment text
The editor SHALL send the mention notification of an encrypted file to the portal with an empty message, so the comment text never reaches the server; the mentioned addresses and the link to the place in the document SHALL be sent as for any file.

#### Scenario: Mention in an encrypted file
- **WHEN** a user mentions a room member in a comment of an encrypted file
- **THEN** the notification request carries the addresses and the link, and its message MUST be empty

#### Scenario: Mention in a file that is not encrypted
- **WHEN** a user mentions someone in a comment of a file that is not encrypted
- **THEN** the notification request carries the comment text as before

### Requirement: Key setup from the editor leads back to the key flow
The system SHALL open key setup over the page of the editor when a user without a key presses Common:GenerateNewKey in the dialog of an encrypted file, and SHALL run the key flow of the file again once the key is registered, showing the state that flow ends in. When the dialog or key setup is closed without a key, the page SHALL show Common:EncryptionKeysNotConfigured and no editor component. The dialog SHALL NOT offer Common:GenerateNewKey to a guest.

#### Scenario: Key created
- **WHEN** the user completes key setup opened from the dialog
- **THEN** the key flow runs again without a page reload, and the page shows the editor when the flow is ready or the message of the state it ends in, such as Common:EncryptedFileNoAccessYet

#### Scenario: Dialog closed
- **WHEN** the user presses Common:CloseButton in the dialog
- **THEN** the dialog closes, the page shows Common:EncryptionKeysNotConfigured and no editor component is mounted

#### Scenario: Key setup closed before its last step
- **WHEN** the user opens key setup from the dialog and closes it before the last step
- **THEN** no key is registered and the page shows Common:EncryptionKeysNotConfigured

#### Scenario: Guest
- **WHEN** a guest without a key opens an encrypted file
- **THEN** the page shows Common:EncryptionKeysNotConfigured and no action that creates a key

### Requirement: A visitor of an external link is not offered the mobile app
The system SHALL open a document reached through an external link of a private item in the browser on a phone and on a tablet, as on a desktop. It SHALL NOT show such a visitor the page that offers the mobile app, and SHALL NOT hand the document over to the app on its own, whatever the portal's setting for opening documents: the app does not open a file with the key of a link.

#### Scenario: Visitor on a phone
- **WHEN** a visitor opens a document of an external link of a private item on a phone
- **THEN** the document opens in the editor for viewing, and no page offering the mobile app is shown

#### Scenario: Portal opens documents in the app only
- **WHEN** the portal is set to open documents in the mobile app only and a visitor opens such a document on a phone
- **THEN** the document opens in the browser, and nothing is handed to the app

#### Scenario: Member of the room on a phone
- **WHEN** a member opens a file of a private room on a phone, not through a link
- **THEN** the mobile app is offered as for any other document

### Requirement: The address handed to the mobile app carries no part after the hash sign
The system SHALL hand the mobile app, and the store page it falls back to, the address of the document without the part after `#`, for every document.

#### Scenario: Document handed to the app
- **WHEN** a document whose address has a part after `#` is handed to the mobile app
- **THEN** the address given to the app, and to the store page when the app is not installed, ends before `#`

### Requirement: Editor page names a format the editor does not open encrypted
When the editor reports error -606 for an encrypted file, the page SHALL show Common:PrivateRoomFormatNotSupported as the description of the error instead of the editor's own text. The rest of the error page is as "Editor error of an encrypted file offers a reload" describes. The page SHALL NOT offer to convert the file or to save it in another format.

#### Scenario: Format refused by the editor
- **WHEN** the editor reports error -606 for an encrypted file
- **THEN** the page shows Common:SomethingWentWrong with Common:PrivateRoomFormatNotSupported and no editor component

#### Scenario: Another editor error
- **WHEN** the editor reports another error for an encrypted file
- **THEN** the description is the editor's own, as before

#### Scenario: Plain file
- **WHEN** the editor reports error -606 for a file that is not encrypted
- **THEN** the editor stays mounted and the page adds nothing

### Requirement: The editor says how to open a file issued with a key that waits for its confirmation
When the user's access entry was issued with the present organization key and this device holds no confirmed pin of it, the editor SHALL show Common:EncryptedFileCannotOpenHeader with Common:EncryptedFileIssuedUnconfirmedHint, which sends the user to the file list where the key is confirmed, and no editor component. It SHALL NOT ask about the key itself.

#### Scenario: Present key not confirmed on this device
- **WHEN** the key flow ends on such an entry
- **THEN** the page shows that header and that hint, not Common:SomethingWentWrong, and no request about the trust of the key is sent
