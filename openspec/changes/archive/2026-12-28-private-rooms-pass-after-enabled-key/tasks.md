# Tasks

- [x] 1.1 Client: a key still held as disabled starts no pass (`components/RecoveryKeyTrust.tsx`). Verify: unit case "Key disabled in the settings and enabled again" (`cd packages/client && pnpm exec vitest run src/components/__tests__/RecoveryKeyTrust.test.tsx`), `pnpm exec tsc --noEmit -p tsconfig.json`; on the stand a file uploaded while the key is disabled is prepared once it is enabled.
