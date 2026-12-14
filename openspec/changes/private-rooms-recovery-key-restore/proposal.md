# Proposal

## Why

Stages 1 and 2 of the recovery key of a self-hosted portal
(`private-rooms-recovery-key-recipient`, archived on 2026-12-12, and
`private-rooms-recovery-key-coverage`, archived on 2026-12-14) delivered the
key, the trust of a user's browser in it and the entries written for it
with new and existing files. Nobody can use those entries yet: there is no
page where the portal owner creates the key, and no way to give a user who
lost the personal key the files back. This is stage 3a, restore: the
settings page of the key, the recovery of one user's files in the browser
of a recovery administrator, and the opening of the file keys the
organization issued. The change has the same name in `../server`.

The first task group settles what the hand-over check of stage 2 and the
owner's decisions of 2026-12-14 asked of the client before any file key is
issued by the organization.

## What Changes

- The pin record of the recovery key gets version 2: it also says how the
  key came to be trusted, seen for the first time or confirmed by the user
  with its fingerprint shown. A device that holds the pin of another key
  follows only a record of the second kind. A device remembers the time of
  the last record it saw or wrote and ignores an older one. A record of
  version 1 is read as "seen for the first time".
- Trust in the recovery key ends on the page when the key leaves the files
  settings, stops being active or the personal key locks. The pass checks
  the decision before every batch and ends a room whose report does not
  move on. A key id the server names among the skipped makes the client
  read the settings again.
- The client side of the server contract of this stage: the flag of the
  files settings that names the caller a recovery administrator, the list
  of recovery administrators, the list of refused recipients in the answer
  of a file-key write, the password confirmation at the creation and
  the replacement of the key, and the five routes of a recovery
  administrator. Blocked until the shapes are on the server branch.
- A tab "Organization key" in the Security category of the portal settings,
  on a self-hosted portal only: the creation of the key in three steps with
  the password of the owner's account, sent as the hash the sign-in form
  builds, with one text for a wrong password and one for an account that
  has none, the fingerprint, the list of recovery
  administrators, the check of the secret, and the replacement of a key no
  file is wrapped for.
- Recovery of one user in the browser of a recovery administrator, started
  from the accounts list: the fingerprints of the user's keys, the 24 words
  typed once, the files issued room by room in pages and batches, a visible
  state while the key is in memory, a Stop button, and a run that goes on
  from the server's state after an interruption.
- A file key issued by the organization is opened only with the recovery
  key the device pinned. A device without a pin takes the user's own record
  or asks the user with the fingerprint shown; without either the file does
  not open. The client then writes the user's own entry in the place of an
  issued one the user opened, in batches, and tells the user once how many
  files were returned. No announcement of the server tells the user: the
  client learns it when a file opens. An entry the user may not replace, or
  never opens, stays issued and keeps opening by the pin. The editor, the page of a link visitor and the SDK open such a
  file by the device's pin, write nothing and show nothing.
- The texts that say access cannot be restored get a second wording for a
  portal with an active recovery key, by the rule of stage 2. Draft English
  texts are in design.md, "Draft texts".
- A portal without a recovery key behaves as it does today: no new request,
  dialog or text, with one exception named below (the tab of the portal
  owner).

Out of scope, each owned by a later stage or by another repository:

- Switching the key off, the screen of the coverage summary and the
  reminder to check the secret every six months (stage 4).
- A successor, rooms without an owner, the check of stored wraps, reading a
  file header by an administrator and the removal of the organization's
  entries (stage 3b).
- The replacement of a key that already has wraps, and with it the
  rewriting of the issued entries a user never opened (stage 4). No report
  of issued entries is asked of the server, and the pass rewrites none.
- Any interface for a recipient whose entry the caller may not replace.
- Legal review and translations of the new texts: a condition of release,
  owned by the stage of texts. This change adds English drafts only.
- The items of the server's first task group that change no shape the
  client reads. They are specified in the server's change of the same name.
- The recovery key on SaaS, and any change in the desktop and mobile
  applications.
- The merge of the feature branch into `release/v4.1.0`.

Decisions that need a human:

1. The stage-3a contract with the server is a draft; its open points and
   what this change asks beyond it are in design.md, "Open Questions".
2. The tab "Organization key" is shown to the portal owner of a self-hosted
   portal that has no recovery key yet, since the key is created there. It
   is the one new element such a portal gets (design decision 9).
3. `Common:EncryptedFileKeyReplacedHint` is shown by the editor only, which
   holds no knowledge of the key for its texts; it keeps its one wording
   unless the owner of the plan decides otherwise (design decision 15).
4. A recovery key is still created on test stands and in beta only, until
   the outside review of `private-rooms-release-gate` (its task 1.8).

Decided by the owner of the plan on 2026-12-14 and built in: the stage is
split into 3a and 3b; a device without a pin takes an issued file by the
user's own record or by a dialog with the fingerprint; the recovery key
stays in memory for one recovery of one user; only DocSpace administrators
are recovery administrators and the portal owner always is one; recovery
is recorded in the audit trail only and announced to nobody; the owner
types the account's password at the creation and the replacement of the
key; the files settings tell a caller whether they are a recovery
administrator; issued entries the user never opens are left for stage 4.

Depends on `../server`, change `private-rooms-recovery-key-restore`, branch
`feature/private-rooms-organization-key`, by the backend team: the list of
recovery administrators with its flag in the files settings, the password
at the creation and the replacement, the five routes of a recovery
administrator, and the rule of who may replace a stored file-key entry
with the list of refused recipients in the answer. None of it is on that branch at `f34f968a85` (design.md, "Server as
it is"). Every task that needs one of these shapes is blocked until the
shape is on the branch and has been read through CodeGraph. Both teams
first merge a fresh `release/v4.1.0` into the feature branch. No Document
Server work.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/encryption-core`: version 2 of the pin record and the
  trust decision, the end of trust, the opening and the rewriting of a file
  key issued by the organization, and the session that holds the private
  half for one recovery. Led here by the requirements "The pin of the
  recovery key is recorded for the user's other devices", "A changed
  recovery key is used only after the user confirms it", "The recovery
  private key lives for one operation", "The editor and the link visitor
  page take no part in recovery-key trust" and "Nothing changes on a portal
  without a recovery key", which this change modifies. "The pass does not
  rewrite entries issued by the organization" stays as it is. "The
  recovery key is pinned per user under a constant name", "Existing files
  are covered by a pass in the background" and "The recovery key of the
  portal is read from the files settings" keep their text; the new
  requirements stand next to them.
- `private-rooms/key-management`: the tab of the portal settings, the
  recovery dialog, the dialog for an issued file on a device without a pin,
  the message about returned files and the second wordings. UI areas: the
  Security category of the portal settings, the accounts list, Keys
  management and key setup; i18n keys `Common:KeySetupNotStored`,
  `Common:RecoveryKitWhatText`, `Common:RecoveryPhraseHint`,
  `Common:ResetEncryptionKeysWarning`, `Common:GhostStateDetected` and the
  planned `Common:OrganizationKey*` and `Common:RestoreAccess*`.
- `private-rooms/sdk-surface`: the SDK opens an issued file by the device's
  pin and shows nothing. Led here by "SDK shows nothing about the recovery
  key".
- `private-rooms/server-contract`: the behaviour asked of the server.
  Routes: `GET api/2.0/files/settings`, `PUT api/2.0/files/{fileId}/access`,
  `PUT api/2.0/files/access`, `POST` and `PUT api/2.0/privacyroom/recoveryKey`,
  and the planned
  `api/2.0/privacyroom/recoveryKey/admins` and
  `api/2.0/privacyroom/recoveryKey/users/{userId}/…`. Led here by "No
  administrative recovery endpoints".

## Breaks current behaviour

On a portal without a recovery key, one thing: the portal owner of a
self-hosted portal with the private rooms application on sees a fourth tab
in the Security category of the portal settings. Nobody else sees
anything, no request is added, and the existing private-room E2E suites of
the client and the SDK have to pass with no change to a spec or a
screenshot ("Nothing changes on a portal without a recovery key", with the
tab named in it).

On a portal with a recovery key:

- `encryption-core`, "The pin of the recovery key is recorded for the
  user's other devices" and "A changed recovery key is used only after the
  user confirms it" (modified): a user whose device pinned one key and
  whose record names another, seen for the first time elsewhere, gets the
  change dialog on that device where the record settled it before. Every
  user type that can enter a private room; the SDK shows nothing, as
  before.
- `encryption-core`, "The recovery private key lives for one operation"
  (modified): the operation may now be one recovery of one user, which the
  recovery administrator sees as a state on the screen.
- `encryption-core`, "The editor and the link visitor page take no part in
  recovery-key trust" (modified): both open a file the organization issued
  when the device holds the pin; nothing is shown or written.
- `encryption-core`, "Nothing changes on a portal without a recovery key"
  (modified): scenarios added, and the owner's tab named as the exception.
- `encryption-core`, new: the client writes the user's own entry in the
  place of an issued one the user opened; the user sees one message. An
  upload, an invitation, a link creation and a re-wrap go on when the
  server names a recipient it did not let the caller replace.
- `key-management`, "Recovery-key change dialog" (modified): the dialog is
  also shown where a record of a key seen for the first time names another
  key than the device pinned.
- `sdk-surface`, "SDK shows nothing about the recovery key" (modified): an
  embedding host sees no difference; a file the organization issued opens
  in the SDK on a device that holds the pin.
- `server-contract`, "No administrative recovery endpoints" (modified): a
  recovery administrator of a self-hosted portal is given the
  organization's wraps of a user's files and may store file keys for that
  user. The portal owner and DocSpace administrators the owner named;
  plugins and SaaS portals are not affected.
- New for the portal owner and the recovery administrators: the tab, the
  entry in the accounts list and the recovery dialog. New for a user whose
  access was returned: one message, and on a device without a pin one
  dialog.
- The texts of design.md, "Draft texts", are shown in their second wording
  to every user of the client and the SDK.

No row of `openspec/deviations.md` is touched.

## Impact

- `../server`, by the backend team, on the branch named above.
- `packages/shared/services/encryption`: the pin record, the trust module,
  `room-file-access.ts`, a new module for the recovery session, and the
  unit tests next to them. The library built for the Document Server keeps
  its exports.
- `packages/shared/services/private-room`: the pass, and new modules for
  the recovery of one user and for the rewriting of issued entries.
- `packages/shared/api/privacy` with its types; the MSW handlers under
  `packages/shared/__mocks__/handlers/privacyroom` with their contract
  tests. The new routes wait for the server.
- `packages/shared/dialogs`: a new dialog for an issued file on a device
  without a pin; the texts of key setup and of the recovery phrase.
- `packages/client`: the files settings store, the trust component, the
  Security category of the portal settings with its route and tree node,
  the accounts context menu and a recovery dialog, Keys management.
  `packages/sdk` and `packages/doceditor`: the id of the settings key given
  to the check, and the second wordings in the SDK.
- `public/locales/en/Common.json` with its `.meta` comments: the new keys
  of design.md. No existing key changes its text.
- New E2E specs for the tab, the recovery and the issued files; no edit of
  an existing spec or screenshot.
- `packages/login` and `packages/management`: nothing beyond the shared
  types and mocks they compile.
