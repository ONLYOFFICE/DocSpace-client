# Proposal

## Why

A signed-in user who opens an external link of a file of a private room finds that file afterwards in Shared with me and in Recent, under its server placeholder title. From there it cannot be opened: the address there carries no secret of the link. Since `private-rooms-link-dead-ends`, the editor names the whole link instead of a blank page. But the entry still offers Copy and Duplicate, which encrypt a new copy in the browser and need a file key that the user does not hold.

## What Changes

- The context menu of an encrypted file listed in Shared with me or in Recent no longer offers Copy or Duplicate.
- Backend (`../server`, done by the backend team): an item of a private room is no longer marked for the user who opened its external link, so it does not enter Shared with me or Recent, and the items marked before are not listed there.

Out of scope:
- The placeholder title of such an entry: without the key of the link the real name cannot be decrypted. Files of a private room look the same while the key is locked.
- The header menu of a selection and the drag and drop of files, which keep their own checks.

No decision needs a human.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/file-operations`: a new requirement withholds Copy and Duplicate for an encrypted file listed in Shared with me or Recent. Found through the Shared with me and Recent sections of the client, the menu entries `copy-to` and `duplicate`, and `Common:DownloadWithoutDecryption` that stays.

## Breaks current behaviour

- `private-rooms/file-operations`: a signed-in user no longer sees Copy or Duplicate for an encrypted file in Shared with me or Recent. Those entries failed for such a user anyway. Members of private rooms do not meet these files there: the server lists an encrypted file in these sections only for a user who opened its external link (design.md).
- No row of `openspec/deviations.md` is touched.

## Impact

- Client: `packages/client/src/store/filesStore/contextOptions.helpers.ts` and `FilesStore.contextOptions.branches.test.ts`.
- Server (`../server`, backend team): `ExternalLinkHelper.MarkAsync`, and the Shared with me and Recent listings that read the `RecentByLink` tag.
