# Tasks

## 1. Members list

- [ ] 1.1 Read the room's key list again in the members view of a private room when the member count changes. Verify: a case "Member invited while the list is open" in `packages/client/src/pages/Home/InfoPanel/Body/views/Members/__tests__/Members.pendingAccess.test.tsx` (`cd packages/client && pnpm exec vitest run src/pages/Home/InfoPanel/Body/views/Members`), and `pnpm exec tsc --noEmit -p tsconfig.json` in `packages/client`.

## 2. Integration

- [ ] 2.1 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` (with `OPENSPEC_TELEMETRY=0`) and fix what it reports in this change. Verify: the command exits with 0.
