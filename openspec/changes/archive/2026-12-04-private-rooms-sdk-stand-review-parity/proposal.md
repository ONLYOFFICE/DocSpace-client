# Proposal

## Why

`private-rooms-stand-review-fixes` (archived 2026-12-04) fixed two things in the client that the SDK shows in the same way and was left out of: a member of a private room who has no encryption key looks like any other member in the members list, and a copy of encrypted files is reported as uploaded elements or not reported at all.

## What Changes

- The members list of a private room in the SDK marks a member who is a user and holds no key with `Common:NoKey`, described by `Common:NoEncryptionKeyMarkHint`, from the same key list of the room the client reads.
- A copy of encrypted files in the SDK is reported with `Common:FileCopiedCount`:
  - a copy or a duplicate that stays in a private room says nothing on success today;
  - a copy out of a private room goes through the plain upload and says `Common:ItemsSuccessfullyUploaded`.

### Out of scope

- A move: the SDK moves nothing out of a private room ("Moves stay inside the private room"), so `Common:FileMovedCount` has no case here.
- The upload panel and its progress, which keep speaking of an upload while the copy runs.
- The client, which has both fixes.
- Anything of `@onlyoffice/apps-ui-kit`.

### Decisions that need a human

None. Both follow what the owner accepted for the client.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/sdk-surface`: the members list of the private pages (`Common:NoKey`, `GET privacyroom/{roomId}/access`), and the report of a copy of encrypted files (`Common:FileCopiedCount`, `Common:ItemsSuccessfullyUploaded`).

## Breaks current behaviour

None of the existing requirements is modified. What a user of an embedding host sees differently: a member without a key carries a mark in the members list of a private room; a copy or a duplicate inside a private room ends with a toast where it ended silently; a copy out of a private room says that files were copied instead of uploaded. An upload from the device is reported as before. `openspec/deviations.md`: no row is touched.

## Impact

- Code: `packages/sdk/src/app/(private)/_components/members` (view and row), `packages/sdk/src/app/(private)/_hooks/useEncryptedCopyMove.ts`, `packages/sdk/src/app/(personal-files)/_hooks/useDocsActions.ts` and the place that hands it to the copy (`docs-layout/index.tsx`).
- Server: nothing is asked of `../server`. The key list is the route the main spec describes in "Room member public keys" of `private-rooms/server-contract`: members without keys are absent from it, and it answers 403 to a caller who holds no key in the room.
- Locales: none; both keys exist and are translated.
- No design.md: two local fixes that repeat a decided approach, with no new dependency or contract.
