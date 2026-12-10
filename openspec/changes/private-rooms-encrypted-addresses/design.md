# Design

## Context

See proposal.md, "Why". No stashed design document covers the addresses;
`private-rooms-encrypted-rooms-redesign` (design.md, Non-Goals) left them
out on purpose.

Where each address is built today:

- Client section: the six `private…` routes of
  `packages/client/src/routes/client.js` behind `PrivateRoomsSectionRoute`,
  `isPrivateRoomsRoute` and `getCategoryType` in
  `packages/shared/utils/common.tsx`, `PRIVATE_LIST` / `PRIVATE_ARCHIVE`
  in `packages/client/src/helpers/privateRoomsSection.ts` (also the target
  of `E2eRoomsRedirect`), and the address builders in `helpers/utils.js`,
  `helpers/files-helpers.js`, `helpers/quickActions.ts`,
  `ClientArticleSidebar`, `SectionNavigationContext`, the Dashboard hooks,
  `Home/Section/Filter` and `filesActionsStore/rooms.helpers.ts`.
- Visitor page: `PRIVATE_LINK_PAGE_PATH` and `isPrivateLinkPage` in
  `packages/shared/utils/privateLinkPage.ts`, the same pattern in the first
  script of `packages/client/index.html` (kept in step by
  `config/plugins/private-link-policy.test.ts`), and the route
  `/share/private` (case-sensitive) in `client.js`.
- SDK: the route folder `packages/sdk/src/app/(private)/private` (the group
  `(private)` is not part of the URL), the matcher entries and the
  `startsWith("/private")` branch of `packages/sdk/src/proxy.ts`, which sets
  the private pages' security headers, and `getPrivateRoomAddress` in
  `packages/sdk/src/utils/private-room-address.ts`.

Server, found with CodeGraph in `../server` (index built 2026-12-10 at
`24fe39bfc0`, no newer server commit at the start of the implementation)
and read in the source:

- `PathProvider.GetFolderUrl` (`products/ASC.Files/Core/Helpers/PathProvider.cs`)
  picks the address by the folder's root folder type and maps
  `FolderType.PrivateRooms` to `private/{id}/filter?folder={id}`. Only the
  section root has that root folder type: a private room and its folders
  have the Rooms root type (server-contract, "Private root"), so letters,
  the editor's back link and audit links name them
  `rooms/shared/{id}/filter?folder={id}`, and the client moves such an
  address into the section (sidebar-section, "Private rooms open inside the
  section"). Neither changes here.
- `ExternalShare.GetLinkDataAsync`
  (`products/ASC.Files/Core/Core/Security/ExternalShare.cs`) builds
  `share/private?key=…` from the constant `PrivateLinkPath`. Its callers:
  `FileEntryDto.GetAsync` (`shareLink`), `FileSharing.ToAceAsync`,
  `FileStorageService.GetPureSharesAsync`, `GetPrimaryExternalLinkAsync`
  and `SetExternalLinkAsync`.
- `FoldersControllerCommon.GetPrivateRoomsFolder`
  (`products/ASC.Files/Server/Api/FoldersController.cs`, `[HttpGet("@private")]`)
  is its only caller. It was added on 2026-11-06 (c866c055e1), so no
  release has it.
- `SettingsController.PrivateRoomLinks`
  (`products/ASC.Files/Server/Api/SettingsController.cs`,
  `[HttpPut("settings/external/private")]`) was added on 2026-11-24
  (0b45c6d101), so no release has it.
- `PrivacyRoomController` (`[ApiEndpoint("privacyroom")]`) is in v4.0.2
  with `keys`, `{roomId}/access` and `keys/{id}`.
  `ApiEndpointAttribute` (`common/ASC.Api.Core/Routing/ApiEndpointAttribute.cs`)
  is `AllowMultiple = false`, so a second prefix would need a second
  controller class.

The web client never calls `files/@private`: it takes the section root's id
from the root folders (`TreeFoldersStore.privateRoomsFolderId`). Only the
MSW handlers (`privateRoomList.ts`, `apps/index.ts`) and their contract
test name it. `files/settings/external/private` is called by
`setPrivateRoomLinks` in `packages/shared/api/files/index.ts`, from the
administrator's switch `privateRoomLinksSwitch.tsx`.

buildtools: the Lua block in `config/nginx/onlyoffice.conf` sets
`is_private_link` for `/share/private` and `/share/private/`, and then reads
the strict policy from the cache key `csp:<host>:private`. The same block is
copied into `install/docker/build/entrypoints/docker-standalone-entrypoint.sh`.

Implemented on the paired branches: server `fbd846966b` (section root
address), `cd7504e8c0` (`share/encrypted`), `7f56e63df3` (`@encrypted`),
`c9d994c8e0` (`settings/external/encrypted`), `5ff1f96091` (proxy policy
test) and `c4a558817a` (checks); buildtools `6b39ecc061` (both paths in the
Lua rule). A CodeGraph sync after them finds `[HttpGet("@encrypted")]`,
`[HttpPut("settings/external/encrypted")]`, `PrivateLinkPath =
"share/encrypted"` and `encrypted-rooms/{id}/filter?folder={id}`.

## Goals / Non-Goals

**Goals:**
- One slug, `/encrypted-rooms`, for every address of the section, and
  `/share/encrypted` for the visitor's page, built the same way by the
  client and the server.
- Old addresses keep working through 4.1 without code that has to be
  found and removed later from many places: one redirect per address
  family.

**Non-Goals:**
- Code names (`private*` identifiers, the `(private)` route group, file
  and folder names other than the SDK URL folder, `PrivateRoomsSectionRoute`).
- The cache key `csp:<host>:private` and the server's `CspSettingsHelper`.
  They are internal, and renaming them would force a cache migration for no
  visible gain.
- `privacyroom/*` (proposal, "Out of scope").

## Decisions

1. **The redirect is one route per address family, in front of the guards.**
   - `client.js` gets `path: "/private/*"` (and `/private`), whose element
     replaces the leading `/private` with `/encrypted-rooms` and keeps
     `search` and `hash` (`<Navigate replace>`), as `E2eRoomsRedirect`
     does. It sits outside `PrivateRoomsSectionRoute`, so the target
     decides availability once (an unavailable section still falls back to
     Rooms there).
   - `/share/private` gets the same kind of element, to `/share/encrypted`.
   - Alternative: keep the `/private` routes rendering the section during
     4.1. Rejected: every helper would have to know two prefixes, and the
     removal would touch them all again.
   - Alternative: a server or nginx 301. Rejected: the client already owns
     these routes, and an nginx rewrite would need a matching buildtools
     revert.

2. **The visitor-page policy matches both paths for one release.** The
   former address loads the same SPA before it redirects, and its query
   names the link. So `isPrivateLinkPage`, the first script of `index.html`
   and the nginx Lua rule match `/share/(private|encrypted)/?`, and stay
   case-sensitive. The redirect element keeps the part after `#`, which is
   never sent to a server.

3. **The SDK redirects in `proxy.ts`.** A `NextResponse.redirect` from
   `/private…` to `/encrypted-rooms…` (basePath `/sdk` is added by Next),
   carrying the same framing, opener and resource headers the private branch
   sets today. The private branch has to be checked **before**
   `pathname.includes("rooms")`: `/encrypted-rooms` contains `rooms`, and
   the rooms branch sets none of these headers. `proxy.test.ts` pins both
   the order and the redirect.

4. **Only the substring checks that `/encrypted-rooms` matches change.**
   A check for `"/rooms/…"` with its leading slash never matches
   `/encrypted-rooms/…`, where `rooms` follows a hyphen, so
   `Article/Body/index.js` and `articleNavigation.ts` (which also tests the
   section first), `axiosClient.ts` and `UsersStore.ts` (whose
   `"rooms/archived"` sits behind `isPrivateRoomsRoute`) stay as they are;
   the renamed unit cases already pass `/encrypted-rooms/archived/filter`
   through them. `InfoPanelStore.getIsRooms` ORs its `"rooms"` match with
   `isPrivateRoomsRoute`, so its answer does not change either. Two checks
   do match: `sdk/src/proxy.ts`, handled by decision 3, and
   `components/SmartBanner/index.js`, whose `includes("rooms")` would start
   showing the app banner in the section; it now excludes
   `isPrivateRoomsRoute` and keeps `/ai-rooms` as it was.
   - Alternative: pick a slug without `rooms`. Rejected: the owner chose
     `/encrypted-rooms`, in step with `/ai-rooms`.

5. **The server renames without aliases.** `@private` and
   `settings/external/private` were added in 4.1 and no release has them,
   so an alias would only carry dead routes into 4.1. The paired server
   change also renames the server tests in `08_Private/ExternalLinks/*`.
   It leaves `files_2.0.json`, `sdk/docspace-api-spec` and the SDKs to the
   next regular regeneration: a fresh emission renames the two routes and
   nothing else of this change, but also carries other branches' pending
   documentation. Until then the server tests call `@encrypted` raw.

6. **The literals change in place.** Every site that spells a section
   address is changed to the new spelling where it stands, without new
   shared constants: after the change no code spells the former addresses
   except the redirects, so removing them after 4.1 touches the redirect
   routes alone either way.
   - Alternative: move every site to one constant per prefix. Rejected:
     a larger diff for the same result.

7. **Wording of one MODIFIED requirement.** The modified "Section
   addresses" grows past 500 characters with the longer slug. Its lead-in
   "these section addresses" became "these addresses" (the requirement's
   title already says so); nothing else changed.

## Risks / Trade-offs

- [Links and bookmarks from before the change stop working after one
  release] → the redirects cover 4.1. A follow-up change removes them,
  and its proposal names this break again.
- [An embedding host still configured with `rootPath: "/private/"` after
  the redirects go] → sidebar-section's former-addresses scenario covers it
  through 4.1. The Embed SDK documentation is updated by its owners
  (proposal, "Out of scope").
- [Client and server land in different releases] → neither order works
  alone: an older client does not serve the `share/encrypted` a newer
  server returns in `shareLink`, and a newer client's switch of private
  room links calls `settings/external/encrypted`, which an older server
  does not have. Both land in one release; merge order server,
  buildtools, client.
- [nginx misses the new path, and the visitor's page loses its strict
  policy] → the buildtools task lands before the client task that renames
  the page, and the server's `PrivateLinkProxyCspTests` asks for both paths.
- [The SDK private branch keeps a substring check that later matches another
  `…rooms` page] → the branch tests the first segment (`/encrypted-rooms` or
  `/private` only).

## Migration Plan

1. Server change merged (`shareLink`, the section root address and the two
   routes use the new spelling).
2. buildtools: nginx matches both visitor paths.
3. Client: routes, helpers, SDK, mocks and tests move to the new slug, and
   the redirects are added.
4. Rollback reverts all three. The redirects only go from old to new
   addresses, so a client rollback alone would leave server-built links
   unreachable until the server is rolled back too.

After 4.1 ships, a change of its own removes the redirects, the
`private` alternative of the visitor-page pattern and the nginx match.
