# Proposal

## Why

"Trust in the recovery key ends with its conditions" says that after the owner enabled the key again the pass covers the files uploaded meanwhile. A run on the stand on 2026-12-28 showed that in the client these files wait for the next opening of the page.

## What Changes

- The client starts the pass for a key only while the trust state of the page holds that key as active, as the SDK does.

No new text, no new route, no server work. The requirement stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None: the scenario "Key enabled again" of `private-rooms/encryption-core` already says it.

## Impact

- Client: `components/RecoveryKeyTrust.tsx`.
