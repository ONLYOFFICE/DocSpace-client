# Tasks

- [x] 1.1 Client: only the latest press of **Restore access** opens the recovery (`OrganizationKeyIssued.tsx`). Verify: unit case "Another person chosen before the profile was read" (`cd packages/client && pnpm exec vitest run src/pages/PortalSettings/categories/security/organization-key/__tests__/OrganizationKeyIssued.test.tsx`), `pnpm exec tsc --noEmit -p tsconfig.json`, `openspec validate --all --strict`.
