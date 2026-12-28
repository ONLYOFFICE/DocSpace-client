# Tasks

One task is one commit with its tick. Type check in every touched package: `pnpm exec tsc --noEmit -p tsconfig.json`.

## 1. The client half

- [x] 1.1 Shared and client: the change of the key sends the id of the key it replaces (`api/privacy/index.ts`, `recovery-key.ts`, `OrganizationKeyCreatePanel.tsx`). Verify: `cd packages/shared && pnpm exec vitest run services/encryption/__tests__/recovery-key.test.ts`; `cd packages/client && pnpm exec vitest run src/pages/PortalSettings/categories/security/organization-key/__tests__/OrganizationKeyCreatePanel.test.tsx`.
- [x] 1.2 Shared: an announced deletion ends the reads of the settings once the key is gone from them (`recovery-key-announcement.ts`). Verify: unit cases "Key deleted" and "Key deleted, page that never held it" (`cd packages/client && pnpm exec vitest run src/store/__tests__/FilesSettingsStore.recoveryKey.test.ts`).

## 2. After the server code (BLOCKED until the log entry of the server team names the commit)

- [ ] 2.1 Shared: the mock of the change and of the deletion, their contract tests and the requirements of `server-contract` follow the server code at that commit. Verify: `cd packages/shared && pnpm exec vitest run __mocks__/handlers/privacyroom`.
- [ ] 2.2 E2E specs of the recovery key under Docker (`cd packages/client && pnpm test:e2e:docker:dev portal-settings-organization-key`), `openspec validate --all --strict`.
