# Tasks

The server was read at `fbb5cc4ba1` of its branch `feature/private-rooms-organization-key`. One task is one commit with its tick.

## 1. Follow the server

- [x] 1.1 Shared: in the mocks of `packages/shared/__mocks__/handlers/privacyroom/index.ts`, a former owner of the user type stays as a content creator, and a check that is not later than the stored one is not recorded. Verify: contract cases "Acting owner of the user type" and "Time not later than the stored one" (`cd packages/shared && pnpm exec vitest run __mocks__/handlers/privacyroom`), and `pnpm exec tsc --noEmit -p tsconfig.json` in shared, client, sdk, doceditor, login and management.
- [x] 1.2 Client: reword `Common:OrganizationKeyRoomAssignOwnerActingText` in every language with its `.meta`, and the sentence on the former owner in `docs/private-rooms/organization-key.md`. Verify: `cd common/tests && npx vitest run test/locales.test.js`; the case "An owner is assigned to a room whose owner is active" of `packages/client/__tests__/portal-settings-organization-key-rooms.spec.ts` under Docker with its screenshot updated.

## 2. Close

- [x] 2.1 Run the E2E suites of the client and the SDK in fresh images on the branch with the release merged, and `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Verify: no failure in the private-room and organization key specs; every other failure is one already seen on the release or is explained.

  Result on `c31b20f7604`, 2026-12-25: SDK 421 passed, 7 skipped; client 1,835 passed, 4 skipped, 13 failed, none of them in a private-room or organization key spec. Eleven were seen on the release before; `modal-focus-trap:435` fails on the release merged here as well (10 of 20 repeats); the screenshot of `room-grouping:644` differed once and passed in five repeats. The four organization key specs also pass on the later look of the tab (31 tests). OpenSpec: 66 of 66.
