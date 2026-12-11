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
"share/encrypted"` and `encrypted/{id}/filter?folder={id}`; the last one
is from `3ef5bc246a`, which shortened `fbd846966b`'s `encrypted-rooms/…`
to the `/encrypted` slug.

## Goals / Non-Goals

**Goals:**
- One slug, `/encrypted`, for every address of the section, and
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
     replaces the leading `/private` with `/encrypted` and keeps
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
   `/private…` to `/encrypted…` (basePath `/sdk` is added by Next),
   carrying the same framing, opener and resource headers the private branch
   sets today. The branch tests the first segment, so `/private-notes` or
   another page that only begins the same is not taken for it.
   `proxy.test.ts` pins the redirect and its headers.

4. **The slug is `/encrypted`, which no Rooms path check matches.** The
   checks that tell Rooms addresses apart (`includes("rooms")`,
   `includes("/rooms/archived")`, `"rooms/archived"`) never match
   `/encrypted…`, so none of them changes; the renamed unit cases pass
   `/encrypted/archived/filter` through them. An earlier slug,
   `/encrypted-rooms`, contained `rooms` and needed the SDK proxy branches
   reordered and the app banner's check narrowed; the owner chose the
   shorter slug on 2026-12-10, before any release, and both workarounds
   were dropped.
   - Alternative: `/encrypted-rooms`, in step with `/ai-rooms`. Rejected:
     every `rooms` substring check would have to keep it out.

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

8. **The profile tab is `/profile/encryption`.** The tab is titled
   "Encryption" (`Common:KeysManagement`), so its address takes that word.
   The tab id is the path segment (`getProfileTabId`), so it becomes
   `encryption` too; component and file names stay. 4.0.x shipped
   `/profile/keys-management`, so it redirects for one release, outside the
   profile guards, and the guard then decides the new address. The
   `keys-management` exclusion from the admin-only `management` check in
   `Route.private.tsx` matches nothing any more and goes.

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
