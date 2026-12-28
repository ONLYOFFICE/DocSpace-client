# Proposal

## Why

**Restore access** in the list of people with returned files reads a profile that is still missing when it is pressed. The answers may come in another order than the presses, while the recovery is about one person: the administrator compares the fingerprint of that person's key.

## What Changes

- Only the answer to the latest press opens the recovery or shows an error.
- The dialog of the recovery starts anew for every person.

No new text, no new route, no server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/key-management`: "The tab names the people whose returned files rest on a former key".

## Impact

- Client: `OrganizationKeyIssued.tsx` of the organization key tab. The accounts list and the hand-out of a room open the same dialog without waiting for a request and stay as they are.
