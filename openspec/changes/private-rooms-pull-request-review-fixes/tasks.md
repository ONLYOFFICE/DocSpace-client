# Tasks

One task is one commit with its tick. Type check in every touched package: `pnpm exec tsc --noEmit -p tsconfig.json`.

## 1. Trust, settings and files

- [x] 1.1 Client and SDK: the pass runs again after the consent was taken back and given again (`RecoveryKeyTrust.tsx`, `RecoveryKeyCoverageEffect.tsx`). Verify: unit cases "Decision taken back and given again" of both.
- [x] 1.2 Shared: trust ends when the settings carry another key; an upload waits for a running decision (`recovery-key-trust.ts`, `encrypted-upload-orchestrator.ts`). Verify: `cd packages/shared && pnpm exec vitest run services/encryption/__tests__/recovery-key-trust.test.ts services/private-room/__tests__/encrypted-upload-orchestrator.test.ts`.
- [x] 1.3 Shared and client: the end of the repeated settings reads and the order of the reads (`recovery-key-announcement.ts`, `FilesSettingsStore.ts`). Verify: `cd packages/client && pnpm exec vitest run src/store/__tests__/FilesSettingsStore.recoveryKey.test.ts`.
- [x] 1.4 Shared and client: the causes of an issued file that does not open are told in a download, a copy and the media viewer (`room-file-access.ts`, `error-i18n.ts`, `encrypted-download.ts`, `filesActionsStore`). Verify: the unit tests of these files.
- [x] 1.5 Shared and client: the dialog of an issued file ends with a confirmation made elsewhere (`recovery-key-trust.ts`, `RecoveryKeyTrust.tsx`). Verify: unit case "Confirmed in another tab".
- [x] 1.6 Shared: one read of the missing keys for a series of announcements (`room-member-flows.ts`). Verify: `cd packages/shared && pnpm exec vitest run services/private-room/__tests__/room-member-flows.test.ts`.
- [x] 1.7 Client: no notice and no pass where private rooms are not offered (`RecoveryKeyTrust.tsx`). Verify: unit case "Private rooms not offered".

## 2. The tab

- [ ] 2.1 Client: the panel of the change follows the state of the key; Enter leads to the next step (`OrganizationKeyCreatePanel.tsx`). Verify: `OrganizationKeyCreatePanel.test.tsx`.
- [ ] 2.2 Client: an open dialog of the tab outlives a change of the key (`organization-key/index.tsx` and its sections). Verify: unit case "Dialog open while the key is disabled".
- [ ] 2.3 Client: the result of a deletion that stopped halfway; a person whose profile was not read; the action after a refused owner (`OrganizationKeyWrapsCheck.tsx`, `OrganizationKeyIssued.tsx`, `OrganizationKeyAssignOwner.tsx`). Verify: the unit tests of the `organization-key` folder.
- [ ] 2.4 Shared and client: a heading and a limit for the files to ask access for (`RequestAccessAgain.tsx`); the pointer to the requirement of the block above the list. Verify: the unit tests of the dialog.

## 3. Closing

- [ ] 3.1 E2E specs of the recovery key under Docker (`cd packages/client && pnpm test:e2e:docker:dev private-room-organization-files private-room-recovery-key`), `openspec validate --all --strict`.
