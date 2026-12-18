# Proposal

## Why

`private-rooms-encrypted-rooms-redesign` (archived 2026-12-02) renamed the
section and its rooms to "Encrypted rooms" in every text, and kept the
addresses as a non-goal. The addresses still say `private`: the section at
`/private`, the visitor's page at `/share/private`, the SDK pages at
`/sdk/private`, and the two routes of the server added for this version. A user
who reads "Encrypted rooms" in the menu sees `/private` in the address bar, and
`/share/private` in every external link of an encrypted item. No released version carries
these addresses (v4.0.2 has none of them), so they can still change before
4.1 ships.

## What Changes

- **BREAKING** (addresses): the section moves from `/private…` to
  `/encrypted…`: the list `/encrypted/filter`, a room
  `/encrypted/{id}/filter`, the archive
  `/encrypted/archived/filter`.
- **BREAKING**: the page of a visitor of an external link moves from
  `/share/private` to `/share/encrypted`, with the same `key` and `folder`
  parameters and the same page policy.
- **BREAKING**: the SDK private pages move from `/sdk/private`,
  `/sdk/private/[roomId]`, `/sdk/private/archive` to `/sdk/encrypted…`.
- **BREAKING**: the profile tab of the encryption key moves from
  `/profile/keys-management` to `/profile/encryption`, after its title.
- `/e2e-rooms` keeps leading into the section, now to `/encrypted…`.
- For one release the old addresses keep working: `/private…`,
  `/share/private`, `/sdk/private…` and `/profile/keys-management` are replaced with their new
  counterparts, keeping the query and the fragment. The page at
  `/share/private` gets the same script policy as the visitor's page until it
  is replaced. The release after 4.1 removes these redirects in a change of
  its own.
- Paired server change `private-rooms-encrypted-addresses` in `../server`:
  - the address it writes for the section root becomes
    `encrypted/{id}/filter?folder={id}`. A private room keeps its Rooms
    address in letters, the editor's back link and audit links (its root
    folder type is Rooms), and the client moves that address into the section
    as it does today;
  - the link address it returns in `shareLink` becomes
    `share/encrypted?key=<key>`;
  - **BREAKING** (API, added in 4.1): `GET api/2.0/files/@private` becomes
    `GET api/2.0/files/@encrypted`, and
    `PUT api/2.0/files/settings/external/private` becomes
    `PUT api/2.0/files/settings/external/encrypted`.
- Paired `../buildtools` edit: the nginx rule that gives the visitor's page
  its own content security policy matches `/share/encrypted`, and
  `/share/private` too for the release of the redirects.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/sidebar-section`: every section address, through the routes
  `/private`, `/private/filter`, `/private/archived(/filter)`,
  `/private/:room(/filter)` and the `/e2e-rooms` redirect. Adds the
  redirect of the former addresses.
- `private-rooms/room-membership`: the address a new room opens at.
- `private-rooms/sdk-surface`: the SDK private page addresses. Adds the
  redirect of the former SDK addresses.
- `private-rooms/feature-gating`: the SDK addresses its opt-in requirement
  names.
- `private-rooms/server-contract`: the server route `files/@private`
  (operation `GetPrivateRoomsFolder`) and the link address `share/private`
  (`shareLink` of the link DTOs).
- `private-rooms/encryption-core`: adds the former visitor-page address and
  the policy it is served with while it redirects.
- `private-rooms/key-management`: the address of the profile tab. Adds the
  redirect of its former address.

## Breaks current behaviour

- Section addresses, "Navigation into the new private room", "E2E rooms
  entry points lead to the section" and the other sidebar-section
  requirements that name addresses: every user who opens encrypted rooms
  sees `/encrypted…` instead of `/private…`. A bookmark to `/private…` still opens the same place for one release,
  then stops.
- "The address of a link of a private item is one route without a secret":
  every new or read link of a private item reads `share/encrypted?key=…`.
  Links handed out before the change open through the redirect for one
  release. After that they no longer open, so link visitors of the 4.1 beta
  need the new address.
- SDK requirements: an embedding host that opens `/sdk/private…` directly is
  redirected for one release. A host that embeds the client with the root
  path `/private/` lands on `/encrypted` through the same redirect, and
  has to change its configuration before the redirects are removed.
- "The E2E rooms app gates private rooms" and "Private root": API callers of
  `GET files/@private` and `PUT files/settings/external/private` get 404
  after the change. The web client does not call `files/@private`; it calls
  the setting route only from the administrator's toggle, which moves with
  it. Both routes are new in 4.1, so no released integration uses them.
- No row of `openspec/deviations.md` names these addresses.

## Out of scope

- `api/2.0/privacyroom/*`: released since v1.0, and the desktop
  application's crypto engine writes keys through `PUT privacyroom/keys`.
  `private-rooms-remove-dead-api-calls` task 2.0 is agreeing its contract
  with the desktop developer; a rename belongs there, not here.
- `files/file/{fileId}/publickeys` does not name the section.
- Request and response field names (`private`, `privateRoomLinks`,
  `privacyFilter`, `searchArea=PrivateRooms`, folder type `PrivateRooms`),
  locale keys, stores, file names and capability names. They stay, as in the
  redesign.
- The Embed SDK package's own documentation of `rootPath`. It lives
  outside this repository and is updated by its owners.

## Decisions taken by a human

- The new slug is `/encrypted` (owner, 2026-12-10; first chosen as
  `/encrypted-rooms`, shortened the same day before any release).
- The former addresses redirect for exactly one release (owner,
  2026-12-10).
- The profile tab `/profile/keys-management` follows the encryption naming
  too (owner, 2026-12-10); its address is `/profile/encryption`.

## Impact

- Client: routes in `packages/client/src/routes/client.js`, the section
  helpers and every place that builds or matches a section address; the
  visitor page path in `packages/shared/utils/privateLinkPage.ts` and the
  first script of `packages/client/index.html`; the SDK route folder
  `packages/sdk/src/app/(private)/private`, `packages/sdk/src/proxy.ts`,
  `packages/sdk/src/utils/private-room-address.ts`; MSW handlers for
  `files/@private` and `files/settings/external/private`; unit tests and
  the E2E specs that open these addresses.
- Server: `../server` change of the same name. Depends on it landing in the
  same release.
- buildtools: `config/nginx/onlyoffice.conf` and the copy of its rule in
  `install/docker/build/entrypoints/docker-standalone-entrypoint.sh`.
