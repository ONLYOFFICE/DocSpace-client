# Tasks

One task is one commit with its tick. Type check in every touched package: `pnpm exec tsc --noEmit -p tsconfig.json`.

## 1. What is taken up again

- [x] 1.1 Client: a pass asked for during a run that stops at a lock or a key change starts after it (`helpers/recoveryKeyPass.ts`). Verify: unit case "Key trusted while an earlier run is ending" (`cd packages/client && pnpm exec vitest run src/components/__tests__/RecoveryKeyTrust.test.tsx`).
- [x] 1.2 Shared: a failed settings read does not end the registration; one schedule of the repeated reads for the registration and the announcement (`services/encryption`). Verify: unit case "Settings that cannot be read" (`cd packages/shared && pnpm exec vitest run services/encryption/__tests__/recovery-key.test.ts`) and the cases of the schedule in `packages/client/src/store/__tests__/FilesSettingsStore.recoveryKey.test.ts`.
- [x] 1.3 Client: the marks of the open page are dropped and the names read again when returned access is announced (`components/RecoveryKeyTrust.tsx`). Verify: unit case "Files marked before the return" in `RecoveryKeyTrust.test.tsx`.
- [x] 1.4 Shared: an announcement is settled by the id and the state (`recovery-key-announcement.ts`). Verify: unit case "State appears on a later read" in `FilesSettingsStore.recoveryKey.test.ts`.
- [x] 1.5 Client: **Restore access** works without the profile (`OrganizationKeyCommon.tsx`, `OrganizationKeyIssued.tsx`). Verify: unit case "Profile that could not be read" in `OrganizationKeyIssued.test.tsx`.

## 2. Upload and code written twice

- [x] 2.1 Shared: the entry of the recovery key is written beside the shares of the members (`encrypted-upload-orchestrator.ts`). Verify: `cd packages/shared && pnpm exec vitest run services/private-room/__tests__/encrypted-upload-orchestrator.test.ts`.
- [x] 2.2 Shared and client: one paging of the rooms of a recovery (`recovery-key-restore.ts`, `RestoreAccessDialog`). Verify: the unit tests of both.
- [ ] 2.3 Client: the dialogs of the tab that read stores are observers. Verify: the unit tests of the `organization-key` folder.

## 3. Closing

- [ ] 3.1 E2E specs of the recovery key under Docker (`cd packages/client && pnpm test:e2e:docker:dev private-room-organization-files private-room-recovery-key`), `openspec validate --all --strict`.
