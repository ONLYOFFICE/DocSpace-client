# Proposal

## Why

A file the organization issued says why it does not open and tells the user to open the room, to confirm the key when asked and to open the file again. A user who refused the key or closed the dialog gets that question when they follow the text, on the same page.

## What Changes

- After a refusal in the dialog for an issued file the page still does not ask again on its own. Once the user opens, downloads, copies or moves an encrypted file, the next read of an issued file key asks again, also a read of the names when a room is opened.
- A refused change of the recovery key stays refused for the page: it is offered by the change dialog only.

No new text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: "An issued file key waits for a confirmed pin of the recovery key".
- `private-rooms/key-management`: "An issued file on a device without a confirmed pin is settled in one dialog".

## Impact

- Shared: `services/encryption/recovery-key-trust.ts`.
- Client: the download, the archive and the copy of encrypted files, the opening of the editor and of the media viewer.
- A portal without a recovery key sends no new request and shows no new dialog.
