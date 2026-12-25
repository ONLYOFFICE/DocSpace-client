# Proposal

## Why

The run on the stand of 2026-12-25 showed one end of a recovery that names the wrong reason. When the organization key is replaced while access is being returned and the files are not carried over yet, the server has no entry of the new key to list or to give. Nothing is written, but the dialog counts the files as not returned, or names only the returned ones, instead of saying that the recovery was interrupted.

## What Changes

- At the end of a room with fewer files returned than the server had counted as recoverable, the client reads the files settings again. When they name another recovery key, the recovery ends as interrupted (`Common:RestoreAccessInterrupted`), as it does already for an entry that does not open.

No new text, no new route, no server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: "Access is returned to a user from the organization's entries". Found through `Common:RestoreAccessInterrupted`.

## Breaks current behaviour

- "Access is returned to a user from the organization's entries": a recovery administrator whose recovery meets a replaced key reads that it was interrupted, no longer that files could not be returned. Nobody else sees the text. Embedding hosts and plugins are not affected.
- No row of `openspec/deviations.md` is touched.

## Impact

- `packages/shared/services/private-room/recovery-key-restore.ts` and its unit tests. The hand-out to a member the organization added uses the same run.
