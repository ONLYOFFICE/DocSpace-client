# Tasks

One task is one commit with its tick. Type check in every touched package: `pnpm exec tsc --noEmit -p tsconfig.json`.

- [x] 1.1 Shared and client: the user's own action on an encrypted file lets the page ask about a refused key again (`recovery-key-trust.ts`, `download.helpers.ts`, `copyMove.helpers.ts`, `filesStore/actions.helpers.ts`, `MediaViewerDataStore.ts`). Verify: `cd packages/shared && pnpm exec vitest run services/encryption/__tests__/recovery-key-trust.test.ts`; `cd packages/client && pnpm exec vitest run src/store src/components/__tests__/RecoveryKeyTrust.test.tsx`.
- [x] 1.2 `openspec validate --all --strict`, the requirements merged into the main specs, the change archived.
