# Proposal

## Why

The review of the pull request of the organization recovery key named places where the client gives up too early: a run of the pass, a read of the settings, a profile or a mark of a file that is not taken up again until the page is loaded anew. It also named code written twice and an upload that waits for a request nobody needs at that moment.

## What Changes

- A pass asked for while another one runs starts after it, when that run stopped at a lock or a change of the key and the key is trusted again.
- A settings read that fails while a registration is being settled counts as one that found no key yet.
- When the user's own entries replaced issued ones, the files marked as unreadable in the open page are read again.
- An announcement of the recovery key counts as shown by the settings only when they carry the announced state too.
- **Restore access** in the list of people with returned files works without the profile having been read, and says why when the profile cannot be read.
- An upload shares the file with the members without waiting for the entry of the recovery key.
- One paging of the rooms of a recovery and one schedule of repeated settings reads; the dialogs of the tab that read stores observe them.

No new text, no new route, no server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: "Existing files are covered by a pass in the background", "A registration whose answer is lost is settled from the files settings", "An announced recovery key the settings do not show yet is read again".
- `private-rooms/key-management`: "Returned access is announced once", "The tab names the people whose returned files rest on a former key".
- `private-rooms/file-operations`: "A private room names the files wrapped for a key the user no longer holds".

## Breaks current behaviour

- "A private room names the files wrapped for a key the user no longer holds", scenario "Counted until the names are cleared": the count is also taken anew when returned access was announced. Embedding hosts and plugins are not affected: the SDK announces no returned access.
- No row of `openspec/deviations.md` is touched.

## Impact

- Client: `helpers/recoveryKeyPass.ts`, `components/RecoveryKeyTrust.tsx`, `components/dialogs/RestoreAccessDialog`, the organization key tab.
- Shared: `services/encryption/recovery-key.ts`, `recovery-key-announcement.ts`, `services/private-room/recovery-key-restore.ts`, `encrypted-upload-orchestrator.ts`. The SDK takes the announcement and the upload from there.
