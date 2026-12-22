# Design

## Context

No stashed design document. The decisions come from the review of stage 3b and
from the owner's answers of 2026-12-22. The base is the branch at `84f21479474`,
the merge of `release/v4.1.0` (task 1.1).

### Client as it is

Read on 2026-12-22; read again through CodeGraph in task 1.1.

- In `packages/shared/services/encryption/`: the pins are in `tofu-store.ts` and
  chosen by `organizationKeysOf` in `recovery-key-sender.ts`, by one id and one
  origin in the extras of the whole record; `room-file-access.ts` reports an own
  entry that does not open when its caller names a key id; the answers of the
  user are in `recovery-key-trust.ts`, the sealed pin record in
  `recovery-key-pin.ts`; the comparison is `session.check` in
  `recovery-session.ts`.
- In `packages/shared/services/private-room/`: the removal of an own entry is
  `own-entry-removal.ts`, registered by `RecoveryKeyTrust.tsx` of the client only;
  the readers that name the key id (`reportKeyIdOf`) are the media viewer,
  `encrypted-download.ts`, `encrypted-copy.ts` and
  `encrypted-filename-recovery.ts`. The recovery is `recovery-key-restore.ts`, the
  check `recovery-key-verify.ts` (headers in batches of 50, archived rooms
  skipped), the pass `recovery-key-coverage.ts`, which reads own entries by
  `POST files/access/own`.
- `FilesSettingsStore` counts a key as active only in the state `active`; the tab
  hook (`useOrganizationKeyTab.ts`) asks for `activeRecoveryKey`. A disabled key
  would look like no key, with the action to create one.
- The tab: `packages/client/src/pages/PortalSettings/categories/security/organization-key/`.
  The accounts menu: `packages/client/src/store/contacts/UsersStore.ts`. The
  notice: `packages/client/src/pages/Home/Section/Body/PrivateRoomReplacedKeyNotice.tsx`.

### Server as asked

Read in the source at `b7228531ca` (branch `feature/private-rooms-organization-key`
of the server: its groups 1 to 7). The routes are in
`PrivacyRoomController`, the logic in `RecoveryKeyManager`.

| Action | Route | Body and answer |
|---|---|---|
| `DisableRecoveryKey` | `PUT privacyroom/recoveryKey/disable` | `ChangeRecoveryKeyStateRequestDto { id, passwordHash }`; 200 `RecoveryKeyDto` |
| `EnableRecoveryKey` | `PUT privacyroom/recoveryKey/enable` | the same |
| `DeleteRecoveryKey` | `DELETE privacyroom/recoveryKey` | the same body; 204 |
| `SetRecoveryKeyWordsChecked` | `PUT privacyroom/recoveryKey/words-checked` | `{ id }`; `RecoveryKeyWordsCheckedDto { id, wordsCheckedOn }` |

- `RecoveryKeyDto` (the settings, the creation, the replacement, the change of the
  state): `id`, `publicKey`, `state` (`active` or `disabled`), and for a recovery
  administrator alone `isRecoveryAdmin`, `disabledBy`, `disabledOn`, `deletesOn`
  while the key is disabled, and `wordsCheckedOn` once there is one.
- Disabling is for the owner and a listed administrator, enabling and deleting for
  the owner. The refusals of a change of the state, in order: 403 role or SaaS;
  400 no `id`; 400 no `passwordHash`; 403 blocked or wrong password, each with its
  `error.type`; 404 no key; 409 another `id`; 409 a state that does not fit, an
  enabling from `deletesOn` on included. `deletesOn` is 7 days after `disabledOn`;
  in the past it means that the deletion has not finished.
- `words-checked`, in order: 403; 404 without an active key; 400 no `id`; 409
  another `id`. Each stored change is announced by `s:change-recovery-key` with the
  id and the state, the time of the words and of a check included, so the event may
  name the state the client already knows.
- While the key is disabled its id is among the skipped of a write, every route that
  needs an active key answers 404, and `POST` and `PUT privacyroom/recoveryKey`
  answer 409, for the same public key too.
- `uncheckedFiles` is always in `RecoveryKeyCoverageDto`, its rooms and the rooms of
  `RecoveryKeyRoomsDto`. An entry stored in the second of the check counts as not
  checked. The summary is read by every recovery administrator.
- `viewUrl` is in an item of `POST files/access/own` (`OwnFileKeysBatchDto`) that was
  not refused.
- `PUT recoveryKey/users/{userId}/rooms/{roomId}/access` answers 404 for a file
  without an entry of the key, before it asks whether the file needs access.
- `GET recoveryKey/rooms/{roomId}/wraps` leaves an audit event for a page with entries.

- `DELETE privacyroom/recoveryKey` deletes the key and its entries in the call. The
  date is stored first: after a deletion that broke off (500) the key stays disabled
  and enabling it answers 409, and a repeated call or the server's own pass, which also
  deletes a key on its date, finishes it. The delay is the setting
  `files:recoveryKey:deletionDelay`, 7 days by default.

## Goals / Non-Goals

Goals: a disabled key is shown for what it is and stops the client from preparing
files; the numbers of the coverage are honest; no automatic step takes a user's
way to a file. Nothing changes on a portal without a key.

Non-goals: two keys at once, a server copy of any private half, offline work.

## Decisions

1. **The own entry is never removed unasked.** The registration, the callback and
   `reportKeyIdOf` go; `deleteOwnFileEncryptionKey` stays for the dialog. The
   dialog sits next to the notice of a replaced key and in the shell of the SDK,
   from one shared component.
   It is offered per file, for an entry made for a key pair the user holds: an
   entry for a former pair already counts as missing on the server, so a
   recovery or a member returns that file without a removal. Before the offer
   the entry is tried with every key listed for the file, on a portal with an
   active recovery key only; an unread list or a recovery key the user has not
   confirmed gives no offer.
2. **Id and origin per pinned key.** `TofuKeyEntry` gets optional `keyId` and
   `origin`, written in the transaction that writes the key. No new version of the
   store: an entry without them is read, the old extras count for the key added
   last. A sender id chooses one key; no match, no key.
3. **Three answers of the record.** `readRecord` tells "none", "opens" and "does
   not open". Automatic writes happen for the first two only.
4. **An answer belongs to a key.** The key is taken before the question; after the
   answer it is compared with the key held, and the personal key must be
   unlocked. Only answers of a person are remembered for the page.
5. **One comparison.** The part of `session.check` that reads the name in a header
   becomes a function that takes a file key; the check, the recovery and the pass
   call it. `recovery-session.ts` stays out of `lib-entry.ts`.
6. **The recovery asks for headers before it issues**, in the batch size of the
   check. A failed request for headers is a room not finished, never a bad entry.
7. **The pass compares only entries somebody else wrote**, by the `viewUrl` of the
   batch read, with the range request that reads encrypted names, five at a time.
   Measured on 2026-12-22 for a room of 200 files, in Node with real ciphers, API
   answers without delay and a local server that answers a range request after the
   named delay; the median of five runs. A browser and the stand were not measured.

   | Entries of the room | API requests | Header requests | 20 ms | 100 ms |
   |---|---|---|---|---|
   | before, any entries | 3 | 0 | 0.8 s | 0.8 s |
   | after, all written by the user | 3 | 0 | 0.8 s | 0.8 s |
   | after, all written by others | 3 | 200 | 1.7 s | 5.5 s |
8. **A disabled key is a third case, not "no key".** `FilesSettingsStore` keeps
   `activeRecoveryKey` as it is, so every writer stops by itself, and adds the
   disabled key for the tab and for opening issued files.
9. **Opening does not depend on the state.** An issued entry opens by the pin of
   the device. After a deletion a device without that pin cannot open it; the
   pin record is not asked for, because a portal without a key sends no new
   request. This limit is a scenario of encryption-core, and the dialog that
   deletes the key says it.
10. **Numbers come from the server.** The tab adds nothing up. Announcements within
    a second lead to one read.
11. **"Cover all" is the existing pass** with the decision of the caller recorded
    as allowed. An administrator has no key of files of other rooms, so the tab
    names who can help instead. The question is the dialog of the first decision,
    with the fingerprint; "Not now" in it only closes it here, because the button
    is no place to withdraw a decision. The page runs one pass: the button joins a
    run that started by itself. The tab shows the progress, since the settings
    have no panel of operations. An archived room is not named: nobody can
    prepare its files until it is restored.
12. **The replacement is checked before words are made** by the rooms list, room by
    room until one has a prepared file. This is a hint; the 409 of the server
    decides.
13. **The reminder** is computed from the time in the settings, 180 days, in the
    browser. It is no proof that the words exist.
14. **Own access.** The entry of the menu loses its condition on the own row. After
    a recovery of oneself the marks of closed files on the page are dropped.

## Draft texts

English values, settled in the review of each group; brand and product names only
through variables. Every key gets a comment in `.meta` and all languages.

| Key | Text |
|---|---|
| OrganizationKeyDisable | Disable key |
| OrganizationKeyDisableText | New files will no longer be prepared for recovery, and access cannot be returned while the key is disabled. On {{date}} the stored keys will be deleted. Only the owner can enable the key again. |
| OrganizationKeyDisabledTitle | The organization key is disabled |
| OrganizationKeyDisabledText | Disabled by {{name}} on {{date}}. The stored keys will be deleted on {{deleteDate}}. |
| OrganizationKeyDisabledOwnerDecides | Only the owner can enable the key again or delete it now. |
| OrganizationKeyEnable | Enable key |
| OrganizationKeyDeleteNow | Delete now |
| OrganizationKeyEnableText | New files will be prepared for recovery again, and the stored keys will not be deleted. |
| OrganizationKeyDeleteNowText | The stored keys of all files prepared for recovery will be deleted. This cannot be undone. Files returned to users earlier open only on devices that already trust this key. |
| OrganizationKeyBeingDeleted | The deletion date has come. The stored keys are being deleted. You can create a new key when it is done. |
| OrganizationKeyStateChanged | The key was changed by someone else. The page shows its current state. |
| OrganizationKeyCreatedByOther | Another administrator has already created a key. |
| OrganizationKeyCoverageTitle | Files prepared for recovery |
| OrganizationKeyCoverageUnchecked | {{count}} not checked |
| OrganizationKeyCoverageFailed | Could not load the numbers. |
| OrganizationKeyCoverAll | Prepare all files |
| OrganizationKeyCoverOthers | A member of these rooms has to open the portal to prepare their files. |
| OrganizationKeyCoverRunning | Files are already being prepared in another browser tab. |
| OrganizationKeyWordsReminder | Check that you still have the 24 words. |
| OrganizationKeyBackupText | After the portal is restored from a backup, access can be returned only for files that room members prepare again. |
| OrganizationKeyRoomAssignOwnerActingText | {{owner}} will become a room manager and will get an email. |
| OrganizationKeyRoomAssignOwnerActingSelfText | You will become a room manager. |
| OrganizationKeyRoomHandOutFailed | The keys of {{count}} files could not be handed over. Try again. |
| RequestAccessAgain | Request access again |
| RequestAccessAgainText | Your stored key for this file will be removed so that access can be given again. Another device of yours may still open the file. |
| RestoreAccessNoUserKey | This user has not set up a new encryption key yet. |
| RestoreAccessRecoverable | {{count}} files can be returned. |
| RestoreAccessNotPrepared | {{count}} files are not prepared for recovery and cannot be returned. |
| RestoreAccessBadEntries | {{count}} files have a damaged stored key. |
| RestoreAccessUnchecked | {{count}} files were returned without a check. |
| RestoreAccessRoomsLeft | Some rooms were not finished: {{rooms}}. |
| RestoreAccessInterrupted | The recovery was interrupted. Returned files: {{count}}. |

## Risks / Trade-offs

- [More requests in a recovery: up to 4 per 200 files] → they go in batches; the audit
  trail names each read, and the text of the action says so.
- [A device with several old pins asks once more] → one dialog, with the
  fingerprint shown.
- [A forged time in the reminder] → it decides nothing.
- [A user in an archived room cannot ask again] → the server refuses the removal
  there; an administrator returns access after the room is restored.

## Migration Plan

No migration of stored data. An older client of this branch reads the new fields
of the pin store as unknown and ignores them.

## Open Questions

None open. The three questions of the server's design, answered by the client in
task 1.2 as the server assumed:

1. No state of its own for a key whose date has come: `disabled` with `deletesOn`
   in the past. The tab tells it by the time (key-management, the tab of a
   disabled key).
2. The removal of an own entry stays refused with 403 in an archived room
   (`FileStorageService.DeleteOwnFileKeyAsync`); the client offers no request for
   access there (key-management, "A user asks for access to a file again").
3. The names `words-checked`, `wordsCheckedOn` and `uncheckedFiles` stay.

## Closing runs

- 2026-12-22, client in Docker, the private-room, encryption-key and
  organization-key specs and `plugins/settings-tab` at `3cdf8f0204f`:
  315 passed, none skipped or failed. Six screenshots of the tab were
  rewritten: "0 not checked" replaced the former sentence.
- 2026-12-22, SDK in Docker, `__tests__/e2e/private` at `6a01e609522`:
  58 passed, 7 skipped (`test.fixme` from before this stage), none failed.
- 2026-12-22, the library for the Document Server, built from `84f21479474`
  (before the stage) and from `3cdf8f0204f`: the bundles differ only in the
  comments that name the source paths.
- 2026-12-22, `pnpm test:pre-push:no-cache` at `6551621e2f8`: green in 212 s.
- 2026-12-22, task 8.3: the client of `release/v4.1.0` at `58803e89d22`
  against the server at `4eef30462e` on the joint stand (`localhost:8092`,
  self-hosted). The server session drove the browser; the requests and the
  screenshots it saved were read here.
  - Portal without a key: a room was created, two files uploaded, two members
    invited, a link with a password made, the owner changed and the former
    one left. Every write was answered 200 or 201.
  - Portal with a disabled key: the same steps in a new room, with the same
    answers. The key had no entry in any write.
  - In both runs the client sent no request naming the recovery key. The only
    refusals were reads of the room, 403, in the second the former owner left
    it.
- 2026-12-22, task 8.4: the acceptance by the list of the contract
  page, passed. The client of this branch at `1a420baf174`, the server at
  `4eef30462e`, the deletion delay set to 10 minutes. The server session drove
  the browser and checked the letters, the events and the stored entries (its
  `design.md`, "Joint runs"); the requests and the screenshots of all 11 steps
  were read here. Order of the run: 1-4, 8, 9, 7, 6, 11, 10, 5.
  - 1-4: the disabled key took no entry for a new file and names stayed
    readable. Enabled again, the file was covered after "Prepare all files" and
    a visit of its member. Deleted by the owner, the key left the tab with the
    offer to create one; files got entries for the new key only after "Trust
    new key".
  - 5: at the date the tabs of the owner and of the administrator changed to
    "no key" by themselves, with no request to delete from any browser.
  - 6: in an archived room the check read the files, access was handed to a
    member with a new key, one entry that did not open its file was deleted;
    no addition of a member was offered.
  - 7: the assignment of an owner who was no member was refused with 400, and
    the dialog led through the addition and the hand-out back to it.
  - 8, 9: an administrator demoted and promoted again saw the fingerprint
    alone; an administrator with a new personal key returned 3 of 3 files to
    themself.
  - 10: after the restore the coverage was 0 of 8 under the same key. User ids
    are new, so the recovery administrators are named again, and personal keys
    are not in a backup, so only files made afterwards can be prepared.
  - 11: the entry made before a change in the editor opened the saved version.
  - Two files of a sender who had left the room were covered at a later visit
    than the first: the pass opens them with the pinned key of that sender, and
    the device pinned it only then, in another room (encryption-core, "Peer
    public keys are pinned on first use").
  - Found by the run and fixed: a pin record that says the same was written
    again (`bd0f234340e`, not on the stand; covered by a unit test).
