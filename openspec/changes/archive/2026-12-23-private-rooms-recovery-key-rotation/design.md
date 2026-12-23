# Design

## Context

No stashed design document. The decisions come from the acceptance of stage 4a,
from the outline of stage 4b and from the owner's answers of 2026-12-22. The base
is the branch at `a0246745267`.

Answered by the acceptance of stage 4a: an entry made before the editor saves a
file opens the saved version, so entries can be carried over; a portal restored
from a backup gives its users new ids, so a backup does not touch this change.

### Client as it is

Read through CodeGraph on 2026-12-22 and compared again in task 1.1, with
`release/v4.1.0` merged and nothing in it missing from the branch.

- `replaceRecoveryKey` in `packages/shared/services/encryption/recovery-key.ts`
  sends `PUT privacyroom/recoveryKey` and repeats a lost call.
  `OrganizationKeyCreatePanel.tsx` asks before it makes words whether a file is
  prepared (`isAnyFilePrepared`) and refuses then.
- An issued entry is a version 2 wrap whose sender id is the id of a recovery key.
  `organizationKeyOf` in `recovery-key-sender.ts` picks the pin by that id and
  releases a key for a confirmed pin only. An id that is neither pinned nor the
  one of the settings is treated as a peer. The pins are in `tofu-store.ts`, each
  with its `keyId` and `origin`.
- The id of the settings reaches that check through `recovery-key-trust.ts` in the
  client and the SDK and through `noteRecoveryKeyOfSettings` in
  `packages/doceditor/src/hooks/useFilesSettings.ts`.
- `openRecoverySession` in `recovery-session.ts` holds one private half in a
  closure and offers `issue` and `check`; `checkRecoverySecret` in
  `recovery-key.ts` compares words with a published key and keeps nothing.
- The pass `recovery-key-coverage.ts` works from the report of files without an
  entry for the active key and asks for a confirmed key and the decision allowed
  before every batch. The decision carries over to a changed key.
- The change dialog `RecoveryKeyChangeDialog.tsx` already shows both fingerprints
  and the dates of the former pin.
- `recovery-key-rewrite.ts` puts the user's own entry in the place of an issued one
  the user opened.
- `useKeyDialogCloseGuard` in `packages/shared/dialogs/key-dialog-close-guard.ts`
  asks before a dialog with typed input closes. The dialogs of the tab, apart from
  the input of the words, close without it.
- `OrganizationKeyStateDialog.tsx` counts the date of the deletion with a constant
  of 7 days.

### Server as it is

Read in the source at `69db4d2891` of the branch
`feature/private-rooms-organization-key` of `../server`.

- `RecoveryKeyManager.ReplaceAsync` (`PUT privacyroom/recoveryKey`,
  `ReplaceRecoveryKeyRequestDto { publicKey, passwordHash }`): the owner or a
  recovery administrator; 404 without a key; 409 for a disabled key; the same public
  key answers the current key; 409 while a file of a private room has an entry for
  the key. It keeps the former key in `RecoveryKeySettings.FormerKeys`
  (`FormerRecoveryKey`: id, public key, time, reason). No route gives them out.
- The entries, the headers, the deletion of entries, the rooms of a user and the
  return of access (`GetRoomWrapsAsync`, `GetRoomHeadersAsync`,
  `DeleteRoomWrapsAsync`, `GetRecoveryRoomsAsync`, `SetRecoveryAccessAsync`) work
  with the id of the current key only. A file for which the user holds an entry
  under a key id of the current set needs no access and answers 409, whoever issued
  the entry.
- An entry for the recovery key is stored for the current active key only, once per
  file, under the lock of the key (`StoreWrapIfCurrentAsync`, `OpenWraps`), and only
  by a member with the right to create.
- `RecoveryKeyDto` carries no time of creation. The delay is
  `RecoveryKeyDeletionDelay`, from 1 minute to 365 days, 7 days by default.

### Server shapes

Read in the source at `734a416413` of the same branch. The routes start with
`privacyroom/recoveryKey` and are in `PrivacyRoomController`; the logic is in
`RecoveryKeyManager`. "Shape only" answers 501 after the sign-in, the installation and
the role: its logic lands with a later group of the server change.

| What | Action and DTO | State |
|---|---|---|
| Change of a key with entries | `ReplaceRecoveryKey` (`PUT`), `ReplaceRecoveryKeyRequestDto { publicKey, passwordHash, phraseMayBeKnown }`; 409 while an entry of the key replaced before is stored or the key is disabled | works |
| Settings, for every signed-in user | `RecoveryKeyDto.createdOn`, `formerKeys: FormerRecoveryKeyDto { id, phraseMayBeKnown }`, oldest first, the deleted ones included | works |
| Settings, for a recovery administrator | `formerKey: RecoveryKeyChangeDto { id, publicKey, changedOn }` while the change is open; `deletionDelay` in seconds | works |
| Refusal to disable | `DisableRecoveryKey` (`PUT disable`): 409 while the change is open | works |
| Deletion of the former entries | `DeleteFormerRecoveryKeyWraps` (`DELETE former`), `{ id, passwordHash }`, the owner alone, 204; 409 for an id that is not the one of the key replaced last | works |
| Entries and headers of the former key | `GetRecoveryKeyRoomWraps` with `keyId` in the query, `GetRecoveryKeyFileHeaders` with `keyId` in the body | the current id only, the former one is 404 |
| Entries for the current key by an administrator | `SetRecoveryKeyRoomWraps` (`PUT rooms/{roomId}/wraps`), `{ id, wraps: [{ fileId, privateKeyEnc }] }`, 0 to 200 items, a file named once; `RecoveryAccessWrittenDto` per item | shape only |
| Counts | `formerKeyFiles` in `RecoveryKeyCoverageDto`, its rooms and `RecoveryKeyRoomDto` | left out of the answers |
| People with issued entries | `GetFormerRecoveryKeyUsers` (`GET former/users`), `afterUserId`, `count` from 1 to 100; `FormerRecoveryKeyUsersDto { users: [{ userId, files }], hasMore }` | shape only |
| A file needs access | also when the only entry of the user names a former key as its sender; the store decides again at the moment of the write | not yet |

The mocks follow the state column. Groups 5 and 6 bring the rest when the server names
the commit of its logic.

Read again at `5f0d70af0b`, 2026-12-23. The shapes are the same, two refusals are new:

- `SetRecoveryAccess` answers 409 for an item whose entry was issued with a former key.
  409 for an item no longer means only that the user holds the key: the client reads the
  settings again and ends the recovery when they name another key (task 8.7).
- `SetRecoveryRoomOwner` answers 409 also for a file whose only entry is for the former
  key. No list of files to return names such a file before it is carried over, so the
  client says so by `formerKeyFiles` of the room.

### Settled with the server team

Answered on 2026-12-22 for the four questions of the contract; the reasons and the
measurements are in the design of the server change of the same name.

1. The proposed names stand but for the mark, `phraseMayBeKnown`: the 24 words are the
   recovery phrase in every name of the API. The delay is a whole number of seconds. A
   key stored without the time of its creation has none.
2. Issued entries are found by the text of the row, without reading the rows one by one
   and without a change of the database: the list of the people takes 62 to 67 ms on
   100 000 rows and 0.8 s on a million.
3. The id of the key is optional in the two reads: `keyId` in the query of the entries
   and in the body of the headers. Without it the current key is read. A page holds 200
   entries, a call 50 headers. An id that serves nothing is 404.
4. An entry of any file keeps the change open, one of a file outside the private rooms
   too, and the owner's deletion removes it.

Four more points of the server, taken as they are:

- A repeated deletion for the key replaced last answers 204.
- The settings name former keys only together with a key. A device keeps a mark it has
  seen in its own pin (decision 7).
- `formerKeyFiles` counts private rooms, so it can be 0 while the change is open. **The
  client tells an open change by `formerKey` of the settings, never by a count.**
- The deletion is one statement: every former entry goes or none does.

## Goals / Non-Goals

Goals: at every moment of a change a file that was prepared has an entry that some
phrase opens; the state of an unfinished change is on the server and survives any
closed page; the fingerprint of a user's key is compared before anything is issued to
that user.

Non-goals: two private halves in one session, a change that runs by itself, a
progress kept in the browser, returning access from the former key directly.

## Decisions

1. **The change is a period, not a moment.** It begins with the new public key and
   ends when no entry of the former key is stored. There are never more than two
   keys with entries, so every count and dialog knows two cases. Rejected: a list of
   former keys with entries; each screen would need a choice of the key.
2. **Nothing but the owner's deletion removes a former entry.** The outline had the
   write of the new entry delete the former one in the same transaction. The server
   cannot tell whether a new entry opens its file, and the write of an administrator
   carries no password, while every other deletion of entries does. So both entries
   stay, a check of the new ones can come first, and the owner ends the change with
   the password. Price: a change always needs the owner at its end, and after known
   words the former entries wait for that step; the block of the tab says so.
3. **One route for the change.** No released client calls the present one, so it takes
   the new case instead of a second route beside it. `isAnyFilePrepared` and its
   two texts go.
4. **Both phrases for carrying over, one private half.** The former words open the
   entries. The new words are only compared with the key of the settings and dropped:
   this proves on the spot that the key the files are wrapped for is the one the
   organization wrote down, also for an administrator with no personal key and no pin.
   Rejected: trust by the pin of the administrator, which needs an unlocked personal
   key and a dialog of its own.
5. **`carry` is one more method of the session**: the entry, the header, the id and the
   public key of the current key and the id of the maker go in, the verdict and a
   version 3 wrap come out. It uses the comparison of `issue` and
   `wrapDekForRecoveryKey`. The file key never leaves the closure.
6. **Issued entries are not replaced in bulk.** The outline had the run replace them.
   For that the client would wrap file keys for public keys the server names, for many
   users at once and with no comparison of a fingerprint. Instead a file issued with a
   former key counts as a file that needs access, so the present recovery with its step
   of the fingerprint returns it, and the tab lists the people. After an ordinary
   change a user who opens such a file gets an own entry (`recovery-key-rewrite.ts`) if
   they may create files in the room: its owner, a room manager, a content creator. The
   server answers 403 for the file of anybody else, and of everybody in an archived
   room. That is expected and shown to nobody: the issued entry stays, and the person
   stays in the list until access is returned with the current key.
7. **Three kinds of sender id**: the current key, a former key, a marked former key.
   The settings name them all, so an id of a former key is never taken for a peer. A
   marked one is refused before the pin is read, and the mark is written to the pin
   (`TofuKeyEntry`, one optional field, no new version of the store). The mark goes one
   way: settings without it do not lift it.
8. **An unfinished change blocks disabling and another change**, on the server by 409
   and in the tab by absent actions with the reason. The way out is always open to the
   owner: delete the former entries.
9. **The date is information, not a proof.** It comes from the server with the key. It
   helps two people who compare a fingerprint to notice that one of them sees an older
   key. The limit is a requirement of encryption-core for the outside review.
10. **Recovery works with the current key only.** Files resting on the former key are
    carried over first; the dialog says so in one sentence instead of asking for
    other words.
11. **The conveniences reuse what exists**: the time in the kept position of a check,
    `useKeyDialogCloseGuard` for the dialogs of the tab, the delay from the settings in
    place of the constant. Task 1.2 reproduced neither of the other two, so neither is
    changed. The import of the private key: 1000 imports take 2 ms, the check of 1000
    entries 2.2 to 3.3 s (Node, three rounds). The button that deletes bad entries: its
    label takes 228 px and has 310 px at a width of 1440 and 768, 285 px at 375 and
    230 px at 320 (Chromium in Docker, English). The kit cuts a longer label with an
    ellipsis. Task 7.1 shortened the English label to 146 px and limited it to about 25
    characters in the comment for the translators; no translation of it exists yet.
12. **A run goes file by file and batch by batch.** A room of 1000 files takes 31
    requests, 16 of them one after another; the headers of a batch are read four at a
    time. The rest is the opening, the comparison and the new entry, about 3.5 ms a
    file. Node 26 on an Apple M2, real ciphers, a stand-in for the server that answers
    after a delay, five rounds after a warm-up, the delays taken in turn:

    | Delay of an answer | Median | Range |
    |---|---|---|
    | none | 3.45 s | 3.42 to 3.65 s |
    | 20 ms | 3.77 s | 3.75 to 3.96 s |
    | 100 ms | 5.04 s | 5.04 to 5.12 s |

    A browser and the stand were not measured.

## Steps and failures of a change

| Moment | What is stored | If it breaks off here |
|---|---|---|
| Answer to the change lost | the new key, the former entries | the same request answers the new key |
| Changed, nothing carried over | the former entries; new files of users who trust the new key | the tab shows the number of files left; nothing is lost |
| Run in the middle | both entries for the files done | the server lists the rest; both phrases are asked for again |
| Member writes at the same time | one new entry, whichever came first | the other write answers "already stored" and counts as done |
| Everything carried over | both entries for each file | the block advises a check, then the deletion |
| Deletion broken off | every former entry | the change has not ended; the owner repeats the call |
| Answer to the deletion lost | no former entry | the same request answers 204 |
| Deleted | the new entries | the change has ended; bad files and those nobody prepared are files not prepared |

## Draft texts

English values, settled in the review of each group; brand and product names only
through variables. Every key gets a comment in `.meta` and all languages.

| Key | Text |
|---|---|
| OrganizationKeyReplaceText (changed) | You will get 24 new words. Files that are already prepared stay with the former key until you carry them over to the new one; then the owner deletes the former stored keys. Every user will be asked to review the new key. |
| OrganizationKeyReplaceOrdinary | Ordinary change: nobody else knows the present words |
| OrganizationKeyReplaceExposed | Someone else may know the present words |
| OrganizationKeyReplaceExposedText | Files that were returned to users with the present key stay closed until you return them again. The files keep their keys, so whoever has already opened them with these words can still do so. Carry the files over and delete the former stored keys soon. This choice cannot be taken back. |
| OrganizationKeyChangeTitle | The change of the key is not finished |
| OrganizationKeyChangeText | The key was changed on {{date}}. Former key fingerprint: |
| OrganizationKeyChangeLeft | Files prepared with the former key only: {{count}} |
| OrganizationKeyChangeBlocks | Until the change is finished, the key cannot be disabled or changed again. |
| OrganizationKeyChangeDeleteAdvice | No files depend on the former key any more. Check the prepared files, then delete the stored keys of the former key. |
| OrganizationKeyChangeOwnerDeletes | Only the owner can delete the stored keys of the former key. |
| OrganizationKeyCarryOver | Carry files over |
| OrganizationKeyCarryOverFormerWords | Enter the 24 words of the former key. |
| OrganizationKeyCarryOverWrongFormerWords | These are not the words of the former key. |
| OrganizationKeyCarryOverNewWords | Enter the 24 words of the new key. They are only compared with the key of this portal. |
| OrganizationKeyCarryOverLost | If the former words are lost, members have to open the portal and trust the new key: their browsers prepare the files again. Archived rooms have to be restored first. |
| OrganizationKeyCarryOverProgress | Rooms done: {{done}} of {{total}} |
| OrganizationKeyCarryOverDone | Files carried over: {{count}} |
| OrganizationKeyCarryOverStop | Stop carrying over |
| OrganizationKeyFormerDelete | Delete former stored keys |
| OrganizationKeyFormerDeleteText | The stored keys made with the former key will be deleted, and the change of the key will be finished. This cannot be undone. |
| OrganizationKeyFormerDeleteLeft | Files prepared with the former key only: {{count}}. They will no longer be prepared for recovery. |
| OrganizationKeyFormerDeleteUnchecked | The files prepared with the new key have not been checked since the change. |
| OrganizationKeyIssuedTitle | Returned files that rest on a former key |
| OrganizationKeyIssuedText | These files open on the devices where the user trusted the former key. Return access again so that they open on new devices too. |
| OrganizationKeyIssuedClosedText | Some of these files may be closed. Return access again so that they open. |
| OrganizationKeyIssuedFiles | Files: {{count}} |
| EncryptedFileIssuedClosedHint | Ask an administrator of your organization to return your access to it. |
| RestoreAccessFormerKey | Some of them may be prepared with the former organization key only. Carry the files over in the settings of the organization key first. |
| RecoveryKeyCreatedOn | Created on {{date}} |
| OrganizationKeyRoomAssignOwnerFormerKey | {{userName}} does not yet hold the keys of every file of this room. Some of its files are prepared with the former key only: carry the files over first, then hand over the keys. |
| RecoveryKeyCompareOnNewDevice | On a new device, compare the fingerprint and the date with your administrator outside this site. |
| OrganizationKeyAdminsRightsText (changed) | Recovery administrators hold the 24 words. Each of them can create, replace and disable the organization key, carry files over to a new key, change this list, return access to a user, add a member to any encrypted room, assign its owner and check the files prepared for recovery. Changes of the key and of this list need their own password, and opening files for others needs the 24 words. Only the portal owner can enable the key again or delete the stored keys of a former or disabled key. These actions are written to the audit trail. The list does not replace the words: keep them with people you trust. |
| OrganizationKeyCheckWrapsDelete (changed) | Delete damaged keys |
| OrganizationKeyCoverOthers (changed) | The files of these rooms are prepared when one of their members opens the portal. |

The list of the people names no key for a file, so `OrganizationKeyIssuedClosedText`
stands for the whole list as soon as the words of one former key may be known, and says
"some" and "may": files issued with a key without the mark still open.
`EncryptedFileIssuedClosedHint` stands in the editor under `EncryptedFileCannotOpenHeader`.

`OrganizationKeyReplaceRefused` is removed. Bad and not checked files use the texts of
the check (`OrganizationKeyCheckWrapsBad`, `OrganizationKeyCheckWrapsUnchecked`,
`OrganizationKeyCheckWrapsAuthor`), rooms not finished `RestoreAccessRoomsLeft`.

## Closing runs

- 2026-12-23, client in Docker, the private-room, encryption-key and
  organization-key specs and `plugins/settings-tab` at `941cb30042a`: 323 passed,
  none skipped or failed, no screenshot changed.
- 2026-12-23, SDK in Docker, `__tests__/e2e/private` at `941cb30042a`: 59 passed,
  7 skipped (`test.fixme` from before this stage), none failed. The build in the
  container needed `NODE_OPTIONS=--max-old-space-size=4096`; with the default heap it
  ran out of memory.
- 2026-12-23, the joint runs, made by the server session in the browser on one stand:
  server `5f0d70af0b`, Document Server 10.0.5.65, this client at `941cb30042a`. The steps
  are in "Joint runs (task 6.4)" of the server's change of the same name.
  - The client of `release/v4.1.0` (`a58a675957a`), passed: rooms, uploads, invitations, a
    link with a password, a new owner and leaving, on a portal without a key (369 requests)
    and on one with an unfinished change (510 requests). No request names the recovery key.
  - The acceptance, passed:

    | Step | Result |
    |---|---|
    | A run broken off and continued | stopped after 3 files of 7; the next run read the two rooms left and did the other 4 |
    | A member and an administrator prepare one file | every file has one entry for each key; the later request got the file named as already written |
    | A bad entry | not carried over, 1 file named with its author |
    | An archived room | its two files were carried over in the same run |
    | No former words | two members who trusted the new key prepared the 3 files of one room and, after its restore from the archive, the 2 of the other |
    | A new device | files issued with the former key were closed until they were returned again, then opened after the key was trusted |
    | Trusted, refused, never came | the upload of the first was prepared, that of the second was not until the key was trusted, the third could open the files later |
    | A change with known words | issued files closed in the client, the SDK and the editor, and open after they were returned |
    | The owner ends the change | 7, 7 and 9 entries deleted in three changes; the key was disabled after the first and the third |

  - Its findings about texts are task 8.8. A user who refused the new key is asked again
    when the page is opened again: that is the requirement (encryption-core, "A refused
    change SHALL stay refused for the page").
- 2026-12-23, after task 8.8: the four specs of the tab in Docker, 25 passed, no
  screenshot changed; `pnpm test:pre-push:no-cache` at `66e789b7e39` green, all three
  steps. The full runs above were not repeated for these texts.

## Risks / Trade-offs

- [An owner never ends the change] → the block stays for every recovery administrator,
  and disabling is not offered until it ends.
- [After known words the former entries exist until the owner deletes them] → the
  dialog and the block advise to do it soon; the deletion needs no finished run.
- [A user who never answers the change dialog prepares nothing] → the files show in the
  number of files not prepared; the server cannot name the users, the record is sealed.
- [An entry a member wrote for the new key does not open its file] → the former entry is
  still there, and the check of the prepared files finds it before the deletion.
- [Finding issued entries by their sender is slow on a large portal] → measured by the
  server team before the shapes are named; the client reads the list only when the
  settings name a former key.
- [Hundreds of thousands of files] → batches of 50 headers and 200 entries, as the check;
  a room of 1000 files takes 4 to 5 seconds (decision 12).

## Migration Plan

The server lands first and answers the present client as before, except that a change of
a key with entries is accepted. A server without the new fields: the client shows no
date, no block and no list, and a change of a key with entries ends with the refusal of
that server. No stored data is converted; a pin without the mark is read as not marked.
Rollback is a revert of the branch, since no released client offers a recovery key.
