# Tasks

## 1. Client

- [x] 1.1 Client: after a private invitation that granted somebody access, close the invite panel once the requests are answered, show Common:UsersInvited and the texts of `notInvitedReasons` as toasts, and toast every notice of `rewrapForInvitedMembers` when it ends (design decisions 1-3); keep the form with its reasons when nobody was invited. Delete `InviteResult.js`, the "Invite again" and "Close" buttons and the result state of `InvitePanel/index.js`. Verify: unit cases named after the scenarios of "Invitees without usable keys are skipped with a warning", "An invitation that invited nobody keeps the invite form" and "Refused invitees are named after the invitation" in `InvitePanel.privateInvite.test.tsx`, `InviteResult.test.tsx` deleted, `cd packages/client && pnpm exec vitest run src/components/panels/InvitePanel` and `pnpm exec tsc`
- [x] 1.2 Client E2E: rewrite the result cases of `packages/client/__tests__/private-room-invite.spec.ts` to the closed panel and the toasts, and keep the case of the kept form. Verify: that spec under Docker, then the private-room specs

## 2. SDK

- [x] 2.1 SDK, after 1.1: the same in `packages/sdk/src/app/(rooms)/_components/invite-panel/index.tsx`, with `InviteResult.tsx` and its test deleted. Verify: unit cases named after the scenarios of the two `sdk-surface` requirements, `cd packages/sdk && pnpm exec vitest run` for the invite panel and `pnpm exec tsc`
- [x] 2.2 SDK E2E: the invite cases of `packages/sdk/__tests__/e2e/private/private-rooms.spec.ts`. Verify: `cd packages/sdk && pnpm exec playwright test __tests__/e2e/private` under Docker

## 3. Locales and integration

- [x] 3.1 Delete Common:EncryptedInviteResultTitle and Common:InviteAgain with their `.meta` from every language once nothing uses them. Verify: `cd common/tests && npx vitest run test/locales.test.js`
  - Done on 2026-11-30, together with Common:NotInvited, the heading of the left-out invitees on the result screen, which the locale tests found unused once the screen was gone
- [x] 3.2 Run the pre-push gate and `npx -y @fission-ai/openspec@1.17.0 validate --all --strict`. Verify: green runs
  - Done on 2026-11-30: `common/tests` 63 passed and 3 skipped, `nx run-many -t tsc lint test` over the six packages green, `openspec validate --all --strict` 24 passed

## Workflow follow-up

- Archive once the tasks are done.
