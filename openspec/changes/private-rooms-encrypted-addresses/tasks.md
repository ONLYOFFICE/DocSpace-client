# Tasks

Work on `feature/private-rooms-encrypted-addresses`, made from
`release/v4.1.0`, paired with the branch of the same name in `../server`.
One task, one commit (`openspec/config.yaml`, "Commits").

## 1. Server and buildtools land first

- [x] 1.1 In `../server`, implement its change `private-rooms-encrypted-addresses` (section root address `encrypted/{id}/filter?folder={id}`, link address `share/encrypted?key=…`, `GET files/@encrypted`, `PUT files/settings/external/encrypted`). Then confirm with CodeGraph (`codegraph explore "PathProvider GetFolderUrl ExternalShare GetLinkDataAsync GetPrivateRoomsFolder PrivateRoomLinks"`) that the source has the new spelling, and record the server commit in design.md, "Context"
- [x] 1.2 In `../buildtools` (its own branch), make the Lua rule in `config/nginx/onlyoffice.conf` and its copy in `install/docker/build/entrypoints/docker-standalone-entrypoint.sh` match `/share/encrypted`, `/share/encrypted/`, `/share/private` and `/share/private/`. Verify with `nginx -t` on the stand, and with the server's `PrivateLinkProxyCspTests` asking for both paths

## 2. Visitor page

- [x] 2.1 Point `PRIVATE_LINK_PAGE_PATH` at `/share/encrypted`. Make `isPrivateLinkPage` and the first script of `packages/client/index.html` match `/share/(private|encrypted)/?` (case-sensitive). Verify with `cd packages/shared && pnpm exec vitest run utils/privateLinkPage.test.ts utils/crashReport.test.ts` and `cd packages/client && pnpm exec vitest run config/plugins/private-link-policy.test.ts`, extended with the former path, a closing slash and another letter case
- [x] 2.2 Rename the `/share/private` route in `packages/client/src/routes/client.js` to `/share/encrypted`. Add a `/share/private` route that replaces the address with `/share/encrypted`, keeping the query and the part after `#` (encryption-core, "The former address of the visitor's page leads to it for one release"). Verify with `cd packages/client && pnpm exec vitest run src/pages/PrivateLink src/pages/PublicPreview src/__tests__/Client.test.tsx`, with a case for the former address carrying `?key=…#…`

## 3. Section addresses in the client

- [x] 3.1 Move the section to `/encrypted` in one step: the six routes of `client.js`, `isPrivateRoomsRoute` and `getCategoryType` (`packages/shared/utils/common.tsx`), `PRIVATE_LIST` / `PRIVATE_ARCHIVE` and the `/e2e-rooms` target (`helpers/privateRoomsSection.ts`). Change every other site that spells the address in place (design.md, decision 6): `helpers/utils.js`, `helpers/files-helpers.js`, `helpers/quickActions.ts`, `components/ClientArticleSidebar`, `contexts/SectionNavigationContext.tsx`, `components/NewFilesBadge/sub-components/NewFilesPanel.tsx`, `pages/Dashboard/hooks/useModuleItems.tsx`, `pages/Dashboard/hooks/useModuleLauncher.tsx`, `pages/Home/Section/Filter/index.js`, `store/filesActionsStore/rooms.helpers.ts`. Update the client unit tests that spell `/private` (the list in design.md's Context reaches them through `grep -rln '/private' packages/client/src --include='*.test.*'`). Verify with `cd packages/client && pnpm exec vitest run src/helpers src/components src/pages src/store` and `pnpm exec tsc`
- [x] 3.2 Add the redirect of `/private` and `/private/*` to `/encrypted…`, keeping the rest of the path, the query and the fragment, outside `PrivateRoomsSectionRoute` (sidebar-section, "Former section addresses lead to the section for one release"). Verify with a unit test next to `PrivateRoomsSectionRoute.test.tsx` covering the list, a room with `?folder=`, the archive, the frame root `/private/` and `/private-notes` (not replaced)
- [x] 3.3 Confirm that no substring path check matches the section addresses, per design.md decision 4 (sidebar-section, "Section addresses are told apart from Rooms addresses by their first segment"). Verify with the `/encrypted/archived/filter` cases in `src/helpers/__tests__/privateRoomsSectionNavigation.test.ts`, `src/store/__tests__/InfoPanelStore.routes.test.ts` and `packages/shared/utils/axiosClient.test.ts`

## 4. SDK

- [x] 4.1 Rename the route folder `packages/sdk/src/app/(private)/private` to `encrypted`. Update `proxy.ts` (matcher, and the private branch tested on the first segment **before** the `rooms` branch), `utils/private-room-address.ts`, `(private)/layout.tsx`, `_hooks/usePrivateFrameBridge.ts`, `_components/dialogs/index.tsx`, `_components/owner-change/PrivateChangeOwnerDialog.tsx` and both `page.client.tsx`, together with their tests. Verify with `cd packages/sdk && pnpm exec vitest run src/proxy.test.ts src/utils src/app` and `pnpm exec tsc`, with a proxy case that `/encrypted` gets the private headers
- [x] 4.2 Redirect `/private…` to `/encrypted…` in `proxy.ts` with the private pages' framing, opener and resource headers (sdk-surface, "Former SDK private addresses lead to the new ones for one release"). Verify with `proxy.test.ts` cases for the list, a room with a query and the archive. Update the row "Private rooms in a frame and the private-surface policy" of `openspec/specs/sdk-embedding/verification.md` to the moved `proxy.test.ts` lines (`node .claude/scripts/openspec/coverage.mjs stale`)

## 5. Mocks and contract tests

- [x] 5.1 Rename `files/@private` to `files/@encrypted` in `packages/shared/__mocks__/handlers/files/privateRoomList.ts` and `handlers/apps/index.ts`, and `files/settings/external/private` to `…/external/encrypted` in `handlers/files/filesSettings.ts` and `setPrivateRoomLinks` (`packages/shared/api/files/index.ts`), as the server of task 1.1 serves them. Verify with `cd packages/shared && pnpm exec vitest run __mocks__/handlers` (the `rooms-list-contract` and `files-settings-contract` tests) and `pnpm exec tsc` in shared, client, login and management

## 6. End-to-end

- [x] 6.1 Update the E2E specs that open or assert the addresses: `packages/client/__tests__/{private-rooms-section,private-room-archived,private-room-cross-room-copy,private-room-editor,private-room-external-links,private-room-invite,private-room-members,private-room-tofu,private-room-upload-target,keys-management-advanced,dashboard-appearance}.spec.ts`, `packages/doceditor/__tests__/private-room-editor.spec.ts` and `packages/sdk/__tests__/e2e/private/private-links.spec.ts`. Add to `private-rooms-section.spec.ts` one case for a former room address and to `private-room-external-links.spec.ts` one for a former link address. Verify by running them in Docker (`pnpm test:e2e:docker:start` with the spec filter), and update any `verification.md` row `coverage.mjs stale` lists

## 7. Gate

- [x] 7.1 Confirm that `grep -rn -E "['\"\`]/private([/'\"\`?]|$)|share/private" packages --include='*.ts' --include='*.tsx' --include='*.js' --include='*.jsx' --include='*.html'` lists only the redirect routes, the visitor-page pattern and their tests. Then run `pnpm test:pre-push` and `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`

## 8. Shorter slug

- [x] 8.1 Rename the section slug `/encrypted-rooms` to `/encrypted` in the client, the SDK (`/sdk/encrypted`, route folder `(private)/encrypted`), the shared helpers, the mocks and the unit and E2E tests; the former `/private` addresses now lead there. Drop what only the longer slug needed: the app banner's exclusion of the section with its test, and the reordering of the SDK proxy branches. Verify with the unit suites of client, shared and sdk, `pnpm exec tsc` in each, the Docker E2E runs of task 6.1, and the gate of task 7.1
- [x] 8.2 In `../server`, write `encrypted/{id}/filter?folder={id}` for the section root in `PathProvider.GetFolderUrl` (its change, task 5.1), and confirm the spelling with CodeGraph

## 9. Encryption tab address

- [x] 9.1 Move the profile tab from `/profile/keys-management` to `/profile/encryption` with the tab id `encryption` (key-management, "Keys management tab follows the Private section"), in the client routes and profile tabs, both `EncryptionProviderWrapper`s, `KeyStatePopover`, the SDK links (`keys-management-link.ts`, `parity-check.ts`, the room dialog) and the shared helpers; drop the `isKeysManagement` exclusion in `Route.private.tsx`. Redirect `/profile/keys-management` there for one release (key-management, "The former address of the encryption tab leads to it for one release"). Verify with the unit suites of client, shared and sdk, a route case for the former address, and `pnpm exec tsc` in client, shared, sdk and doceditor
- [ ] 9.2 Update the E2E specs that open the tab, add one case for the former address to `keys-management.spec.ts`, and run them in Docker. Update any `verification.md` row `coverage.mjs stale` lists, then run the gate of task 7.1

## Workflow follow-up

- Archive this change after 4.1 ships with it, and archive the server change
  in `../server` in step.
- In the release after 4.1, propose the removal of the redirects, the
  `private` alternative of the visitor-page pattern and the nginx match.
