# Tasks

One task is one commit with its tick.

## 1. Name the interruption

- [x] 1.1 Shared: at the end of a room with fewer files returned than counted as recoverable, `packages/shared/services/private-room/recovery-key-restore.ts` reads the files settings again and ends the recovery when they name another key. Verify: unit cases "Key changed before the files were carried over" and "Entry gone while the key stays" (`cd packages/shared && pnpm exec vitest run services/private-room/__tests__/recovery-key-restore.test.ts`), the dialog tests of `RestoreAccessDialog` and `OrganizationKeyAddMember` in the client, `pnpm exec tsc --noEmit -p tsconfig.json` in shared, client, sdk and doceditor.
