# Proposal

## Why

A self-hosted portal is to get a recovery key: one more recipient of the
file keys of private rooms, whose private half the portal owner keeps
outside the portal as 24 words. The work is planned in five stages, each
with a change of the same name in this repository and in `../server`. This
is stage 1: the wrap format for that recipient, the key itself, and the
client side of the server contract the later stages build on.

The open change `private-rooms-admin-recovery` described another model: the
private key of every user wrapped for named administrators, and handed back
under a one-time passphrase. That model is abandoned. Its folder is removed
together with this proposal, and nothing of it was built.

## What Changes

- A new file-key wrap format, version 3, used only for the recovery-key
  recipient: HPKE base mode with no sender key, the same 102 bytes as
  version 2, a label of its own, bound to the id of the recipient and the id
  of the file. The id of whoever made the wrap stays in the blob as a hint
  that proves nothing. Wraps for members and for external links, and the
  wrapped secrets of links, stay version 2 and are not touched.
- The recovery key pair is derived from 24 generated words in the portal
  owner's browser, the same way every time. Only the public key is sent to
  the server; nothing sealed is stored there. The private key exists in
  memory for one operation and reaches no cache, no remembered-device record
  and no passkey record.
- A check of the secret: the key is derived again and its public half is
  compared with the one the portal publishes.
- The client reads the recovery key of the portal from the files settings it
  already loads, and types the planned server shapes: the route that creates
  the key, the new field of the answer to a file-key write, and the two batch
  routes.
- A portal without a recovery key behaves as it does today: no new request,
  dialog or text.
- An inventory of what else produces file-key wraps outside this repository
  (desktop and mobile applications), as a written result with no code.
- `openspec/changes/private-rooms-admin-recovery` is deleted.

Out of scope, each owned by a later stage:

- Whether and how a user's browser trusts the recovery key, and anything a
  user is told about it (stage 2).
- Wrapping file keys for the recovery key during upload, creation, copy or
  the background pass, and the coverage report (stage 2).
- Recovery itself, the routes of a recovery administrator, a successor and
  rooms without an owner (stage 3).
- Switching the key off, replacing it, and the check of stored wraps
  (stage 4).
- Audit events, texts, translations and the administrator's guide (stage 5).
- The settings page that hosts the creation of the key and the check of the
  secret. Stage 1 delivers the service and API layer only, so nothing in the
  interface reaches it yet.
- The recovery key on SaaS, and any change in the desktop and mobile
  applications.

Decisions that need a human:

1. The scheme that derives the key pair from the 24 words is built from
   published standards only, is checked against their test vectors and gets
   an internal review before it is implemented (task 3.1, decided by the
   owner on 2026-12-11). The review by an outside cryptographer does not
   block development: it is a condition of general availability, added to
   the external test of `private-rooms-release-gate` (its task 1.8). Until
   that review a recovery key may be created on test stands and in beta
   only. design.md, decision 3, holds the scheme.
2. The stage-1 contract with the server is a draft both teams still have to
   agree on. The points it leaves open are listed in design.md, "Open
   Questions".
3. `private-rooms-release-gate` (criterion 1.7 and its proposal),
   `private-rooms-beta-release` (release notes) and
   `private-rooms-server-hardening` name `private-rooms-admin-recovery`.
   Which stage of the recovery key the release gate waits for instead is the
   owner's call (task 1.2).

Depends on `../server`, change `private-rooms-recovery-key-recipient`,
branch `feature/private-rooms-organization-key`, by the backend team: the
settings records of the recovery key with its id and states, the route that
creates it, the recovery-key recipient in the file-key write with the new
field of its answer, and the two batch routes. None of it exists on that
branch at `3d2d3854dd` (design.md, "Server as it is"). The wrap format, the
key derivation and the inventory need nothing from the server and come
first; every task that needs a server shape is blocked until that shape is
on the branch and has been read through CodeGraph. No Document Server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: the version 3 wrap and the recovery key
  pair. Led here by the wrap blob format of the requirement "DEK wrapped per
  recipient with authenticated HPKE", which is modified to say whom it
  covers.
- `private-rooms/server-contract`: the behaviour asked of the server.
  Routes: `GET api/2.0/files/settings`, `PUT api/2.0/files/{fileId}/access`,
  and the planned `POST api/2.0/privacyroom/recovery-key`,
  `PUT api/2.0/files/access` and `POST api/2.0/files/access/own`. The
  requirements "No administrative recovery endpoints" and "File access
  entries write" are modified.

## Breaks current behaviour

None for existing users. A portal without a recovery key sends the same
requests and shows the same dialogs and texts as before, and stage 1 adds no
interface that could create a key. This is a requirement of its own
("Nothing changes on a portal without a recovery key") with a unit test on
the requests of an upload, and the existing private-room E2E suites of the
client and the SDK have to pass with no change to a spec or a screenshot.

Requirements modified:

- `encryption-core`, "DEK wrapped per recipient with authenticated HPKE":
  the text now says that it covers members and external links and that a
  version 3 blob is refused where such a wrap is expected. No user sees a
  difference: no file of a room carries a version 3 wrap for a user.
- `server-contract`, "No administrative recovery endpoints": narrowed from
  "no endpoint for administrative key recovery" to what stays true after the
  server work, that no endpoint hands a user's key, a file key or another
  recipient's wrap to an administrator. The registration of a recovery
  public key appears; on a self-hosted portal only its owner can use it. No
  user type, room role, embedding host or plugin is affected.
- `server-contract`, "File access entries write": an entry for the recovery
  key is stored when the key is active, and the answer gains a second list.
  A client that does not send such an entry, which is every client until
  stage 2, gets the same answer as today with an empty second list.

No row of `openspec/deviations.md` is touched.

## Impact

- `../server`, by the backend team, on the branch named above.
- `packages/shared/services/encryption`: the wrap functions and their size
  and version check, a new module for the recovery key pair, and the unit
  tests next to them. The library built for the Document Server keeps its
  exports.
- `packages/shared/api/files` and `packages/shared/api/privacy` with their
  types, and the files settings store of `packages/client`; the MSW handlers
  under `packages/shared/__mocks__/handlers/{files,privacyroom}` with their
  contract tests. All of these wait for the server.
- No locale key, no screenshot, no change in `packages/sdk`,
  `packages/doceditor`, `packages/login` or `packages/management` beyond
  the shared types they compile.
- `openspec/changes/private-rooms-admin-recovery` removed. The changes that
  still name it are listed under decision 3.
