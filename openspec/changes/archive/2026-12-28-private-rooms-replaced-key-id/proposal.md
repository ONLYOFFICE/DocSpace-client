# Proposal

## Why

The review of the pull requests asked for two shapes where the client and the server meet, and the server team took both (`private-rooms-recovery-key-replaced-id` in `../server`): a change of the recovery key names the key it replaces, as every other call on the key does, and the event of a deleted key says that the key was deleted.

## What Changes

- The change of the recovery key sends the id of the key its panel was opened for, also when it is sent again after a lost answer. The refusal of the server for another key is already told in the panel.
- An announcement of a deleted key ends the repeated reads of the settings as soon as a read does not carry that key, on a page that never held it too.
- The mock, the contract tests and the requirements of the server contract follow the server code.

No new text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: "The recovery key is changed through the steps of the creation" and "An announced recovery key the settings do not show yet is read again".
- `private-rooms/server-contract`: "The recovery key is changed by the owner or a recovery administrator" and "A change of the recovery key is announced to open pages".

## Impact

- Shared: `api/privacy/index.ts`, `services/encryption/recovery-key.ts`, `services/encryption/recovery-key-announcement.ts`, the `privacyroom` mock and its contract tests.
- Client: `OrganizationKeyCreatePanel.tsx`.
- A portal without a recovery key sends no new request.
