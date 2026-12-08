# Tasks

## 1. Planning

- [x] 1.1 Move the removal out of the other changes: delete the REMOVED blocks of the three badge requirements from the deltas of `private-rooms-release-gate` (and the delta files left empty), mark its tasks 2.1 and 2.2 as done by this change, and delete the ADDED blocks of the same requirements from the deltas of `private-rooms-beta-release`. Verify: `npx -y @fission-ai/openspec@1.17.0 validate --all --strict`

## 2. Client

- [x] 2.1 Remove the Beta badge from the Private sidebar item (`ClientArticleSidebar/index.tsx`), the card of private rooms on the dashboard (`Dashboard/hooks/useModuleItems.tsx`) and the Keys management tab (`Profile/Section/Body/index.tsx`), with the cases of `ClientArticleSidebar.test.tsx`, `ProfileTabs.test.tsx` and the dashboard tests that assert it, and delete Common:PrivateRoomsBetaTitle and Common:PrivateRoomsBetaDescription with their `.meta` from every language in the same commit; update item 8 of `.claude/rules/private-rooms.md`. Verify: `cd packages/client && pnpm exec vitest run src/components/ClientArticleSidebar src/pages/Profile src/pages/Dashboard`, `pnpm exec tsc` in client, `cd common/tests && npx vitest run test/locales.test.js`
  - Done on 2026-11-30: the three badges and the two keys with their `.meta` are gone, the duplicate-value baseline loses the pair the title made with Common:Private, and the unit cases are now "shows no Beta badge" ones. The title and description options of the shared `BetaBadge` stay, by the owner's decision of that day, for the next feature that needs a badge of its own
- [x] 2.2 E2E: drop the badge assertions of `private-rooms-section.spec.ts`, `keys-management.spec.ts` and `dashboard-appearance.spec.ts`, and regenerate the screenshots that show the Private item under Docker (`--update-snapshots=changed`), reviewing each changed image. Verify: the client E2E run of those specs under Docker, then the private-room specs
  - Done on 2026-11-30: the three specs check that no badge is shown, and the case of the Keys management tab is named after what it checks. The whole client suite ran under Docker with `--update-snapshots=changed`: 1519 passed, 4 skipped, 13 failed, none of them in the three specs (AI chat, AI projects, the wallet bonus, the files and forms tours, a plugin menu on a phone). Of the 441 screenshots it rewrote, the 189 whose difference is the badge column of the sidebar alone are taken here; the other 252 also differ elsewhere (the switch of external links of private rooms in the security settings, room menus, tours, profile and AI pages, a few one-pixel ones) and were put back, to be reviewed apart from this change

## 3. Integration

- [x] 3.1 Run the pre-push gate and `npx -y @fission-ai/openspec@1.17.0 validate --all --strict`. Verify: green runs
  - Done on 2026-11-30: `common/tests` 63 passed and 3 skipped, `nx run-many -t tsc lint test` over the six packages green, `openspec validate --all --strict` 24 passed

## Workflow follow-up

- Archive once the tasks are done; the archive removes the three requirements from the main specs.
