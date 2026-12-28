# Tasks

One task is one commit with its tick.

## 1. Read the names after the answer

- [ ] 1.1 Client: `packages/client/src/components/RecoveryKeyTrust.tsx` reads the names of the open list again when the state of the recovery key goes from changed to trusted. Verify: unit cases "Issued files in the open list", "Change trusted elsewhere" and "Not trusted" (`cd packages/client && pnpm exec vitest run src/components/__tests__/RecoveryKeyTrust.test.tsx`), the case "A changed key: trusted in the change dialog" of `private-room-organization-files.spec.ts` without its reload (`pnpm test:e2e:docker:dev private-room-organization-files`), `pnpm exec tsc --noEmit -p tsconfig.json` in the client.
