# Proposal

## Why

The outside review of the pull request of the organization recovery key named places where an open page keeps an earlier state of the key, ends a dialog without its result, or answers with a general text although the cause is known.

## What Changes

- The pass over existing files runs again when the user takes the consent back and gives it again on one page.
- The panel of the change closes with its message when the key is disabled, deleted or changed elsewhere, also before the fingerprint of the new key is ready.
- A dialog of the tab that is open when the state of the key changes stays open until its result was shown.
- An upload that ends while the trust of the recovery key is being decided waits for that decision for a short time.
- Trust ends as soon as the settings carry another key, not only another state.
- The repeated settings reads after an announcement end when the key the page held is gone; a settings read that started earlier never replaces a later one.
- An issued file for a personal key the user no longer holds is reported as such; an issued file whose key is not confirmed is reported with what to do.
- The dialog of an issued file closes as trusted when the key was confirmed in another tab.
- The missing file keys of a shown room are read once for a series of announcements.
- Smaller points of the tab: the result of a deletion that stopped halfway, Enter in the panel, a person whose profile could not be read, the action after a refused owner, a heading and a limit for the files to ask access for.
- Where private rooms are not offered, no notice about the recovery key is shown and no pass starts.

No new text, no new route.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: the pass, the entry of an upload, the end of trust, the announced key, the issued file key.
- `private-rooms/key-management`: the panel of the change, the open tab, the check of the prepared files, the people with returned files, the owner of a room, the request for access, the dialog of an issued file, the notice of the key.
- `private-rooms/file-operations`: the report of a file wrapped for a former personal key; the report of an issued file whose key is not confirmed.
- `private-rooms/room-membership`: the pending marks after a series of changes.

## Breaks current behaviour

- "A recovery administrator assigns an owner to a private room from the tab", scenario "Person without the keys": the action is now Common:RestoreAccess and opens the hand-out at once. Embedding hosts and plugins are not affected.
- No row of `openspec/deviations.md` is touched.

## Impact

- Client: `components/RecoveryKeyTrust.tsx`, `store/FilesSettingsStore.ts`, `store/filesActionsStore`, the organization key tab.
- Shared: `services/encryption` (trust, announcement, access, error texts), `services/private-room` (upload, member flows), `dialogs/request-access-again`.
- SDK: `RecoveryKeyCoverageEffect.tsx`; the rest comes from shared.
