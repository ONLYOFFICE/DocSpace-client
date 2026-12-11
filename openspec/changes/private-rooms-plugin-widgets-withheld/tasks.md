# Tasks

## 1. Plugin widgets of a private item

- [x] 1.1 In `packages/client/src/helpers/info-panel/__tests__/tabs.test.ts`, rename the `getInfoPanelPluginWidgets` test "shows none for a private room, an item inside one or an encrypted file" to the scenario it proves, "Info panel of a private item", keeping its assertions and its line, which `openspec/specs/plugins/verification.md` cites. `private-rooms/room-membership` has no verification.md, so no row changes. Verify with `cd packages/client && pnpm exec vitest run src/helpers/info-panel` and `node .claude/scripts/openspec/coverage.mjs stale` (no plugins row listed)

## 2. Gate

- [x] 2.1 Run `OPENSPEC_TELEMETRY=0 npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. No product code, locale or E2E changes, so no other suite is run. Verify: every item passes

## Workflow follow-up

- Archive the change, which merges the modified requirement into `openspec/specs/private-rooms/room-membership/spec.md`, and check the merged block against the delta.
