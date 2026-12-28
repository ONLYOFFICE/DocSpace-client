# Design

## Context

See proposal.md for the reasons. State of the branch
`feature/private-rooms-organization-key` on 2026-12-23, at `8935197691`:

- It holds everything of `release/v4.1.0`, which had no new commit on that day.
- The texts that name the type of encryption, or say that access cannot be
  restored, have their second wording (keys ending in `WithRecoveryKey`). A
  search of the English locales of all packages found no claim of end-to-end
  encryption without one. `KeySetupPassphraseDescription` ("Only you know it")
  speaks of the passphrase and stays true.
- Of what a user has to be told, two things have no text in Keys management: that
  a record in the audit trail does not prevent a recovery, and that disabling
  takes nothing back. The tab tells administrators about the audit trail, and
  the change for known words says that the files keep their keys.
- `Common.json` holds 182 keys of the recovery key, its tab and the recovery of
  access. 120 of them exist in English only, and so does
  `RoomUserAddedByOrganization`. The tests of `common/tests` that
  find this run in the manual CI and are skipped by the pre-push gate.
- The other tabs of the Security category link to the Help Center through
  Common:LearnMore. The addresses come with the portal settings
  (`externalResources`), whose source is `../buildtools`,
  `config/externalresources.json`; the settings store has one getter for each.
- The pass over existing files was measured in Chromium, in Firefox and in a
  WebKit build for Windows, which was 40 to 60 times slower than Chromium. The
  library computes X25519 in JavaScript in every browser, so that build differs in
  the speed of its JavaScript, and nothing follows from it for Safari on macOS
  (design.md of `private-rooms-recovery-key-coverage`), which is measured below,
  "The pass in Safari".

### Server

Read in `../server` at `4de99bbe6c` on 2026-12-23. Two commits followed the stand
acceptance of stage 4b (`f586d8a089`): `686d23adbd`, the findings of the server's
hand-over check, and `4de99bbe6c`, fewer reads in a write of file keys and one log
entry for an unreadable key set. They are why task 5.4 was run. A user who may not
create files in a room keeps an issued entry, also after opening the file: the server
refuses their own entry in its place.

The audit trail has its events of the
recovery key: `MessageAction` in `common/ASC.Core.Common/Messaging/MessageAction.cs`,
from `RecoveryKeyCreated` on. Their English texts are in
`common/services/ASC.AuditTrail/AuditReportResource.resx`; the Russian, German and
French files beside it, which were looked at, hold none of them. This change asks
the server for translations only.

Read again at `3406977ff9` on 2026-12-24. `GET recoveryKey/rooms` names `readOn`, the
server's time before it reads the page. `PUT recoveryKey/verified` needs it back as
`startedOn` and stores it as the time of the check: 400 without it, for a value that
is no date and for a time to come, before the id is looked at; an earlier time than
the stored one is answered with 200 and changes nothing. A former recovery key no
longer counts as a holder of a file when a user removes their own entry. The letters
about a created or replaced key and about a changed list go to the listed recovery
administrators too, and the limits of wrong passwords are the stricter of the sign-in
settings and 5 attempts in 60 seconds with a block of 60 seconds.

No stashed design document covers the recovery key.

## Goals / Non-Goals

**Goals:** texts, guide and outside review that say the same thing; one merge of
the paired branches; nothing new on a portal without a key.

**Non-Goals:** new behaviour of the key itself; a second source of texts beside
`Common.json`; a copy of the guide in the interface.

## Decisions

1. **Approval first, translation second.** The lawyers get every text at once and
   the translators only the approved ones. The other order translates into 31
   languages twice. The two new texts below are written before the approval, so
   that it covers them.

2. **The pack for the lawyers is generated from `Common.json`**, as `texts.md` in
   this folder: key, place on the screen, text, the pairs with and without a key
   beside each other, under the questions they belong to. `texts.mjs` puts the
   present texts in and fails when a key is missing. A list typed by hand would miss
   keys. `Common.json` stays the source, and
   answers are applied there. Texts that were not exact are corrected before the
   pack goes out: the lawyers approve what is true.

3. **The facts for the user go into the block of Keys management**, not into the
   first notice or the consent dialog. The block is there at any time, to users
   who never got a dialog too. The notice is read once and would grow past what
   is read at all.

4. **One guide, in the repository, published by the Help Center.** The source
   beside the code is reviewed with it and gives `private-rooms-release-gate` 3.1
   its recovery procedure. Kept only in the Help Center, it would drift from the
   interface unseen.

5. **The link of the tab has no fallback.** The neighbours lead to the front page
   of the Help Center when their entry is missing. For the holder of the 24 words
   a page that says nothing about them is worse than no link, and an installation
   with an older `externalresources.json` has no entry.

6. **The outside review has a brief of its own**, `review-brief.md` in this folder,
   and does not wait for the penetration test. It asks about:
   - the derivation of the key pair from the 24 words;
   - the version 3 wrap: layout, binding, no sender;
   - the limit of a new device ("A new device cannot prove that the key it is
     shown is the latest");
   - the time with two keys, from a change until the former entries are deleted.

   The first two cannot be altered after a portal has created a key without a new
   format and a second pass over its files. The brief states the design and its
   limits as the main specs do, with test vectors from the unit tests. A finding
   that is a defect is told to the owner and is not written into this repository;
   here only the date and the outcome are recorded. The preliminary review of
   2026-12-23 settled all but one question, whether base mode without an
   authenticated maker is acceptable for a format that stays; the last two subjects
   are accepted limits, stated in full by the deltas of this change. A second
   preliminary review of the same day, by another AI agent, recommends to accept base
   mode and one key pair in both uses, and asks for no change of the format. By
   decision 9 it does not tick 4.2; its evidence went into the brief.

   **Outcome, 2026-12-24.** A cryptographer read the report of the second review and
   agrees with it, as the plan owner reports. The format stays as it is:

   | Subject | Outcome |
   |---|---|
   | Key pair from the 24 words | Accepted. One pair serves both uses, as RFC 9180, 9.2.3, allows; there is no formal proof for it, and a second pair can be added later without a second pass over the files |
   | Version 3 wrap | Accepted in base mode, on two conditions: its maker is nowhere shown as verified ("The maker named in a recovery-key wrap is not proof"), and the server's check of who may write such an entry is named in the scope of the penetration test (`private-rooms-release-gate` 1.8) |
   | A new device | No objection to the limit as the brief states it |
   | The time with two keys | No objection to the limit as the brief states it |

   Two limits are added to the delta of `private-rooms/encryption-core`: no
   protection against a quantum computer, and what a passed check does not prove.

7. **The full runs are repeated on the final state.** The wide private-room suites
   last ran before task 8.8 of stage 4b, and the texts of nearly every screen
   change here. Screenshots are renewed once, after 2.3.

8. **The merge is not a task of this change.** It follows the archive, so that the
   release branch gets the finished specs with the code. The server goes first: a
   client of `release/v4.1.0` was run against the server branch in stage 4b.

9. **A preliminary review narrows what people are asked.** Agents that did not take
   part in the work check the texts against the specs and the code, the
   cryptography against the code and the published standards, and the guide as a
   reader who knows nothing else. What they settle is handed over with its
   evidence, what they cannot settle as a short list of questions, each with
   options and a recommendation. Their result is preparation and never counts as
   an approval: 2.3, 3.3 and 4.2 are ticked by an answer from a person.
   The preliminary legal review of 2026-12-23 was checked against the code, and what
   held is in the texts (11.1).

10. **A disabled key counts for the texts about who can open the files, and not
   for the texts about restoring access** (the owner, 2026-12-23). Until it is
   deleted, its words open the files prepared before, so a promise that only the
   members can read them would not hold. The server returns no access while the
   key is disabled, so a promise of that would not hold either. The two groups ask
   two hooks, `useRecoveryKeyOpensFiles` and `useHasRecoveryKey`;
   `hasActiveRecoveryKey`, which also decides about requests, is left as it was.
11. **What the preliminary legal review left to decide** (2026-12-24; it does not tick
   2.3). Group 11 of the tasks put in what concerns a portal with a key, group 12 the
   rest.
   - Who can read the files: both wordings name the people who have a link to them,
     as "Texts name who was given access, not who is a member" of
     `private-rooms/encryption-core` asks. The first wordings are shown on every
     portal, so this is the one change of this work outside the recovery key.
   - Existing files: one member's answer is enough, as before, and the question says
     so before it is answered. The button reads "Don't allow", because the answer is
     recorded and does not come back on its own.
   - The two dialogs that ask to trust a key say that files added while it is in use
     can be opened by its holder. For a changed key that begins with the answer. For
     an issued file it does not depend on it: a key seen first is trusted for new
     files already.
   - The audit trail is named with "while it is on", and the block for users says
     that use of the words outside the portal is not recorded.
   - The dialogs of disabling, deleting and changing the key name the copies of the
     database, not the guide alone.
   - The check speaks of stored keys that passed it, not of files that can be
     recovered, and the text about a backup says that nobody opens the older files.
   - An administrator confirms that the fingerprint is the same, compared outside
     the portal, and that they have no reason to think the words are known to anyone
     who should not know them. Neither statement is recorded anew.
   - The SDK stays without a notice ("SDK shows nothing about the recovery key").
     The guide asks the organization to tell the users of embedded rooms before the
     key is created.
   - The guide has a section on what the organization settles before it creates the
     key. It is no legal advice and says so.

12. **The texts are approved** (2026-12-24). A lawyer read the report of the
   preliminary legal review, which holds the wording of groups 11 and 12, and agrees
   with it, as the plan owner reports. The texts of `Common.json` are the approved
   ones; `texts.md` shows them. A later change of a text under the seven questions
   needs a new approval.
13. **What was settled before the merge** (the plan owner, 2026-12-24).
   - Changes of the key are confirmed with the password of a workspace account, and
     the server stays as it is. Accounts of SSO and LDAP may have no such password,
     and the profile sets none for them, so the tab and the guide say whose password
     is meant and who can act instead: another recovery administrator, or an owner
     who has a password.
   - The dialog that disables a user names the keys to files in encrypted rooms on
     every portal, with a recovery key or without one. It is, after the seven texts
     of decision 11, the second change of this work a portal without a key sees.
   - The texts of the key say "workspace", the word the rest of the product uses.
     The meaning is the same, so the lawyer is told of it and not asked. The new and
     reworded texts are listed in `texts.md` under "Changed after the approval".
     The plan owner accepted five of them on 2026-12-25 without a new reading by the
     lawyer: none is under the seven questions of decision 12, and each was compared
     with the code. The sixth, of the dialog that disables a user, the lawyer approved.
   - The time of a check is when it began, by the server's clock, so an entry stored
     while the check runs is counted as not checked. The browser keeps that time with
     the position and sends it back as it came; its own clock takes no part.
     Once the damaged entries of a full check are deleted, the time is recorded
     without a second check: what was deleted is counted as not prepared, and what was
     stored since is newer than the time.
   - The pass opens entries the organization issued, under the check of every reader
     (2026-12-25). After a change of the key it so prepares files whose former words
     are lost, and the user's own entry then takes the place of the issued one.

## Draft texts

| Key | English |
|---|---|
| RecoveryKeyBlockLimits | Whoever holds the 24 words of this key can open every file prepared for recovery, including earlier files if you or another member allowed it. Access returned through the portal is recorded in the audit trail while the trail is on, but the record does not prevent it. Use of the words outside the portal is not recorded. Disabling the key takes nothing back from those who have already opened a file with it. |
| OrganizationKeyDisableLimits | Files that somebody has already opened with this key stay readable to them: disabling the key does not change the keys of the files. |

## Contents of the guide

For administrators of a self-hosted portal. Each section names the screen it
speaks of and says what the user sees meanwhile.

1. What the key is for, who can open what, and the limits in plain words; what the
   organization settles before it creates the key.
2. The 24 words: where to keep them, whom to give them to, a workplace to enter
   them on (no browser extensions).
3. Creating the key; giving its fingerprint to users outside the portal.
4. Recovery administrators; what to do when one leaves.
5. Returning access to a user, and handing rooms to a successor, with the
   comparison of the fingerprint.
6. Checking the words and the prepared files; the reminder.
7. Changing the key: with the former words, without them, and when they may be
   known to others. A change protects the entries written after it. It does not
   reach copies of the database, and files keep their keys.
8. Disabling, the days until the deletion, taking it back.
9. Backups: what a portal backup restores and what a full copy of the database,
   the storage and the server configuration with its machine key does.
10. Archived rooms, users with an older client, files nobody holds a key for.

## Questions to support and the owner of the plan

Left after the draft was checked against the code and read by two readers who knew
nothing else, one as an administrator and one as first-line support. The guide
promises nothing on these points until they are answered.

The plan owner accepted the guide on 2026-12-25 without waiting for support. The
first four questions are answered before the Help Center publishes the guide and do
not hold the merge; the fifth is answered in the guide.

| Question | Recommended |
|---|---|
| What is the supported procedure for a full copy of the server, and for restoring it? The copy has to hold the database, the file storage and the server configuration with its machine key, because the personal keys in the database are encrypted with that key. | Publish the steps for the server and link them from section 9 |
| Which versions of the desktop and mobile apps know the organization key? | List them in section 10 |
| The key is disabled and the owner cannot be reached before the deletion. May support help to change the owner of the portal? | A described way of escalation; the guide names only what a new owner can do |
| The fingerprint changed and the audit trail shows no change. Who takes the case? | Treat it as a security incident |
| How long do blocked attempts of the password last? | Answered on 2026-12-24: five wrong passwords within 60 seconds block for 60 seconds, and the sign-in settings can only make this stricter |

## Runs of the guide

Run by hand on 2026-12-23 (task 3.2) on one stand of its own: the server at
`4de99bbe6c`, the client at `16817f86525`, a portal of ten users and five encrypted
rooms. The guide was corrected by what happened. No defect of the server was found.

| Section | What to try | Date, result |
|---|---|---|
| 3 | Creation with a wrong word and a wrong password; the message and the dialog of the users | As written. **Review key** in the profile needs the unlocked personal key: added |
| 4 | Adding and removing people, the e-mails, the tab for an administrator off the list | As written. The choice of people ends with **Select**: added |
| 9 | Restore of a portal backup; restore of a full copy with the machine key and without it | Portal backup: old encrypted files closed to everybody, a file added after the restore opened and was returned with the same 24 words; every user had to set a new password from an e-mail: added. Full copy with its machine key: sign-in, own keys and return of access work, a later file is gone, users who had seen a later key are asked about the change. With another machine key: nobody signs in with a password, and after a new password the user has no key: added as a warning |
| 5 | Return of access before the reset, the recovery phrase, reset and new key, return of access; files prepared later or with a damaged key | As written, except who sees the message about returned files and when the question about the key comes; other members are asked about the user's new key: corrected |
| 5 | A room handed to a successor, then the leaver disabled | As written. The portal refused to disable the owner until the room was handed over |
| 7 | Exposed words in the order of the guide; lost words with an archived room; deletion of the former keys | As written. Nine files carried over, those of the archived room included; after lost words ten of ten were prepared again by the members |
| 7 | Don't trust, then Review key | As written. A file added before the key was trusted was prepared afterwards |
| 8 | Disable, enable, delete at once; the deletion on the date; a new owner during the countdown; the e-mails | As written. The deletion came within a minute after the date. Returned files of a user who can only view depend on a trusting device even when they were opened: corrected in the guide and in two texts (task 2.8) |
| 6 | The number of files not prepared, before and after a member allows recovery | As written, a damaged entry with "0 not checked" included |
| 10 | An older app or a page left open; the places in the menus; the audit trail; wrong passwords | As written. The audit trail held every event the guide names; the sixth wrong password in a row was refused as too many. A room of a removed owner carries the mark |

### The released client against this server

Task 5.4, the same day and stand: the client of `release/v4.1.0` at `a58a675957a`,
first on the portal without a recovery key, then with an active one. Both times a room,
uploads, an invitation, a password link opened by a visitor, a new room owner, reading
and downloading by a member, and a document edited and saved worked. The client sent no
request of the recovery key. Two requests failed: the visitor's usual 401 on
`files/settings`, and a 404 on `finalize` after the creation of a document, which was
there all the same. With a key, files returned by the organization stay closed in that
client, and files it adds get no entry for the key; both are as designed. A page left
open while the portal was updated went on uploading. The current client then opened the
returned files and prepared the files the released one had added.

Repeated the same day for task 6.8, with the server at `190c03090d` and the client of
this branch at `53d7f1ada94`, on a new portal, with the same result. The released client
was again the build of `a58a675957a`: the one later commit of its branch only updates two
packages, ai-chat and ui-kit. A new owner who had not opened the files yet read those of
the former owner, who had left with the hand-over, only after that user was invited
again; the files of an owner who left have a task of their own. The current client then
prepared all files, 8 of 8.

Checked in the same run with the client of this branch:

| What | Result |
|---|---|
| Check with the 24 words, one damaged entry, **Delete damaged keys** | The request named the current key; only that entry was deleted, and the file was prepared again when a member opened the room |
| The same request without `id`, with another `id`, with another `id` and no files | 400, 409, 200 with an empty list |
| **Request access again** for a file with no entry but the user's own and a link's | 409, the entry stayed, the dialog said that the stored key was not removed |
| The same with the entries of the others back | 204; the owner then returned the access with the 24 words and the file opened |

Repeated on 2026-12-24 after 13.7, with the server at `3406977ff9`, the client of
`release/v4.1.0` at `35ac3ea9a4e`, which brings the new upload panel and newer builds of
ui-kit and ai-chat, and the client of this branch at `dc1eee0f397`, on a new portal. The
result was the same: every step worked, the released client sent no request of the
recovery key, and the two requests that fail are the two named above. The current client
then prepared all files, 8 of 8. The pages of the SDK were not part of this run.

Checked in the same run with the client of this branch:

| What | Result |
|---|---|
| Check with one damaged entry, then **Delete damaged keys** | No time while the damaged entry was there. After the deletion the client sent the `readOn` of the first page as `startedOn`, digit for digit, and the server stored it. No second check was needed. The entry prepared again afterwards counted as not checked |
| Check interrupted between two rooms, a file added to the room already read, the check gone on with | It went on after the last file it had read, sent the time the first part began, and the added file counted as not checked |
| `PUT recoveryKey/verified` without `startedOn`, with no date, with a time to come, with an earlier time, with another `id` | 400, 400, 400, 200 with the stored time unchanged, 409 |
| **Request access again** with no entry but the user's own and a link's; with the former recovery key's beside them; with the entries of the others back | 409, 409, 204; at 409 the entry stayed and the dialog said so |
| Six wrong passwords in a row, with the sign-in settings at 50 attempts and one second | Five refused as wrong, the sixth as too many; the right password was refused 3 seconds later and taken after 62 |
| E-mails about a changed list and a replaced key | One each to both recovery administrators on the list, none to the owner, who had made the change, and none to an administrator off the list |

Repeated on 2026-12-25 for the changes made after that run, with the server at
`fbb5cc4ba1` and the client of this branch at `b68512034cb`, on a new portal. The released
client and the pages of the SDK were not part of this run.

| What | Result |
|---|---|
| Check of prepared files | Every read of stored keys and of file headers named the `id` of the key; two damaged entries were found, deleted with the password, and prepared again when a member opened the room. The re-read just before the deletion names no key; the deletion itself does |
| `PUT recoveryKey/verified` again with the same and with an earlier time | 200 with the stored time, no audit record, no event for the other recovery administrator; a new check gives the event |
| Key replaced by another administrator during a check | The check ended, its dialog closed without a message, no time was sent, and the tab showed the new key and the unfinished change |
| Key replaced and files carried over while access was being returned | The recovery ended as interrupted with 0 returned files, nothing was written |
| Key replaced while access was being returned, files not carried over yet | Nothing was written, but the dialog counted the files as not returned instead of saying that the recovery was interrupted: the server has no entries of the new key to answer with. Changed after the run by `private-rooms-recovery-interrupted-by-key-change`, checked by unit tests |
| New owner of a room whose former owner is a room administrator; whose former owner has become a user | Room manager; Content creator. Neither the dialog nor the e-mail names a role |
| Look of the tab: no key, enabled, change not finished, disabled for the owner and for a recovery administrator, dark theme, 375 px | As in the screenshots of the E2E tests |
| Key disabled, deletion after a delay shortened to 6 minutes | The stored keys were gone about a minute after the time shown, and an open tab offered to create a key without a reload |

The note for accounts of SSO and LDAP was not seen on the stand; a unit test covers it.

Repeated on 2026-12-28 for the server's changes of 2026-12-27 and the merge of the release, with
the server at `5f7f6698f4` and the client of this branch at `63acf13f11d`, on a new portal. The
released client and the pages of the SDK were not part of this run.

| What | Result |
|---|---|
| Portal without a key, two rooms with files, an invitation | No request of the recovery key |
| Preparation of the files that existed before the key | Written in batches per room, 5 of 5; the check with the 24 words found all five good |
| `PUT files/access` with 10,000 entries, with 10,001 | 200 with an answer per file, 400 for the whole call |
| Key replaced while access was being returned, files not carried over | The dialog said that the recovery was interrupted, and nothing was written |
| Files carried over, stored keys of the former key deleted, access returned | 6 carried over, the former entries gone, 4 of 4 returned |
| Returned files at a user who had not answered the change of the key | They open once the user trusts the new key. The names showed after the room was opened again, not at once. Changed after the run by `private-rooms-names-after-trusted-key`, checked by unit and E2E tests |
| Member added with the keys of the files; new room owner | 2 of 2 handed over; the former owner, a room administrator, is room manager and got the e-mail |
| Role given to the same user while the dialog of adding a member was open | 409, the role stayed, and the dialog went on to the files |
| Recovery administrator made a room administrator who still administers the documents | 403 on the recovery calls, gone from the list, not offered in the picker |
| Portal handed to a listed recovery administrator and back | The new owner acted as recovery administrator and the former owner got 403 and a tab without actions; after the way back the same held the other way round, and the administrator had to be listed again |
| Key disabled, deletion after a delay shortened to 6 minutes | The stored keys were gone within half a minute of the time shown, those of the members stayed, and an open tab offered to create a key without a reload |

The server logged no error about the key. The note for accounts of SSO and LDAP was again not
part of the run.

Run again on 2026-12-28 for the fixes of the pull request review, with the same server and the
client at `04bbde6a22d`, on a new portal.

| What | Result |
|---|---|
| Portal without a key, two rooms with files, invitations | No request of the recovery key |
| Key created, the answer lost and two reads of the settings failed | The server had stored the key, the repeated request got 409, the next read found it, and the tab showed the key with no error |
| Upload with the entry of the recovery key held back | The members got their entries 0.1 s later, and one opened the file while the entry was still held |
| Access returned over two rooms while the user's room stays open | 5 of 5 and 7 of 7 returned. After one file was opened the notice came, and all five names showed with no reload |
| The same for a member who may only view the room | The files open. The server does not let this member replace an entry, so there is no notice, and the other names show when the room is opened again |
| Key replaced and trusted while a run of the pass was held at a write | The server skipped the entries for the former key, a new run started at once, 7 of 7 prepared |
| Key disabled and enabled, the first read of the settings outdated each time | The second read, 2 s after the announcement, brought the state; nothing was written for the disabled key |
| File uploaded while the key was disabled | Prepared when the page was opened again, not at once. Changed by `private-rooms-pass-after-enabled-key` and run again on the same portal: prepared 0.1 s after the settings were read |
| Profiles of the people with returned files that could not be read, and answers out of order | The error was shown and the action stayed available; a late answer left the open dialog as it was, and the dialog of the next person started with the fingerprint not compared |

The server logged no error about the key. The pages of the SDK were not part of this run. That
the dialogs of the tab follow a change of the stores while they are open was not provoked.

Run again on 2026-12-28 for the id of the replaced key, the event of a deletion and the fixes of
the second review of the pull request, with the server at `de158de803` and the client at
`769ceef3a56`, both with the newest release merged, on a new portal.

| What | Result |
|---|---|
| Portal without a key, two rooms with files, invitations | No request of the recovery key |
| Key replaced by another administrator while the owner has the panel of the change open at the password | The panel closed with its message and the tab showed the new key |
| The same on a page whose settings stay outdated, the change sent from there | 409 for the `id` of the former key, the key of the other administrator stayed |
| `PUT recoveryKey` without `id`, with zeros, with the `id` of a former key, with that `id` and the current public key | 400, 400, 409, 200 with the current key |
| Key with 5 prepared files replaced, the answer lost | The same request with the same `id` went again and got 200 with the same new key; one former key was added and one event came |
| Consent taken back and given again on one page, one file without an entry meanwhile | Nothing written before, the file prepared after |
| Files carried over, stored keys of the former key deleted, access returned to a member with a new personal key | 5 of 5, the former entries gone, 5 of 5 |
| Returned file downloaded after **Don't trust** | The message named the cause and what to do. Trusted in a second tab, the names showed in both tabs |
| Key disabled by an administrator while the owner's check of the prepared files was running | The dialog stayed open until its result, which said that the check was not complete; then the tab showed the disabled key |
| Key deleted by the owner | All seven open pages got the `id` with `deleted`. A page that held the key and one that had none read the settings once or twice and stopped; a page given outdated settings read on until the key was gone, 5 s |
| Key disabled while an administrator has the panel of the change open | The panel closed with its message |
| Key disabled, deletion after a delay shortened to 6 minutes | Deleted 28 s after the time shown, `deleted` on all seven pages, one or two reads each, and the open tabs offered to create a key |

The server logged no error about the key. Not provoked on the stand and covered by unit tests: a
page where private rooms are not offered, a deletion of damaged keys that stops halfway, a profile
of a new owner that cannot be read, the shortened list of files to ask access for, an upload during
the decision of trust. The pages of the SDK were not part of this run.

## The pass in Safari

Run on 2026-12-23 on the branch at `7ffe45ee654`, on macOS 27.4 with an Apple M2.
The functions of `packages/shared/services/private-room/__bench__` (`measurePage`,
`measureStall`) were bundled for production and run in a visible tab of the
installed browser, as in `private-rooms-recovery-key-coverage`: 200 files, one own
entry opened and one version 3 wrap made per file. The requests were answered from
memory, so the table holds the work in the browser only.

| Browser | Rounds after a warm-up | Open, median | Wrap, median | Longest stall |
|---|---|---|---|---|
| Safari 27.4 | 10, in two runs | 0.26 s (0.25 to 0.41) | 0.12 s (0.11 to 0.23) | 9 ms |
| Chrome 159, headless, the same machine | 5 | 0.17 s (0.17 to 0.18) | 0.07 s | 5 ms |

Another process held about one of the eight cores during the runs, so an idle
machine is not slower than this. The clock of Safari moves in steps of 1 ms; open
and wrap together agree with the time of the whole round. The batches of 200
files, the absence of pauses and the start without a button stand for Safari too.
An older Mac, an iPhone and an iPad were not measured.

## Preliminary closing runs

Run on 2026-12-23 on the code of `561cdfd25e6`, before the answers of the lawyers,
to find trouble early. They do not close 5.3 and 5.6: both are repeated after the
approved texts, the translations and the last merge of the release.

| Run | Result |
|---|---|
| E2E of private rooms, keys management and the organization key, client, Docker, 325 tests | 308 passed; 17 differ in a screenshot of the organization key tab only and pass without the comparison. 2.5 renews them |
| `__tests__/e2e/private`, SDK, Docker, 66 tests | 59 passed, 7 skipped, as in the closing run of `private-rooms-recovery-key-rotation` |
| `pnpm test:pre-push:no-cache` | green, 243 s |
| The manual CI | not run: it waits for the translations (2.4) |

## Closing runs

Run on 2026-12-24 on the code of `dc1eee0f397`, which holds `release/v4.1.0` at
`35ac3ea9a4e`. The mocks were compared with the server branch at `6804099e3a`: of its
commits since `552b17d8eb` that touch private rooms, all are mirrored or change no
answer the mocks give, and after `3406977ff9` only the multi-region site service changed.

| Run | Result |
|---|---|
| E2E of private rooms, keys management and the organization key, client, Docker, 325 tests | 325 passed, screenshots compared |
| `__tests__/e2e/private`, SDK, Docker, 66 tests | 59 passed, 7 skipped, as before |
| `common/tests` with the completeness of every language, `pnpm licenses-audit` | green |
| `pnpm test:pre-push:no-cache` at `66981417cab`, TSC in the six packages included | green, 239 s |
| The manual CI | replaced on 2026-12-25 by the same E2E suites here, see below |

`release/v4.1.0` was then merged at `ef52e04c8a9`, one commit that changes two files of
the plugin E2E; the two specs that use them were run again.

The two E2E runs above used images built on 2026-12-22, with the packs of ui-kit and
ai-chat of that day: `tests-dev` mounts the sources, not the dependencies. An image has
to be built again when `pnpm-lock.yaml` changes.

The rest of the manual CI, all E2E suites, was therefore run here on 2026-12-25, on
`3e89f59b781` in images built from it, with the comparison of screenshots and no retries:

| Suite | Result |
|---|---|
| Client, 1846 tests in five parts | 1804 passed, 4 skipped, 38 failed |
| SDK, 428 | 421 passed, 7 skipped |
| Doceditor, 138 | 130 passed, 8 skipped |
| Login, 110 | passed |
| Management, 39 | passed |

Of the 38, 26 showed a screenshot older than this change: the tab of the organization key
in the security settings, or the texts of a portal without a key. The 28 pictures of these
tests are renewed, and the tests pass twice in a row. One of them, "save restricted
settings", also read the request before it arrived; it waits for it now. "Initial state" of
`access-control.spec.ts` failed once after that and passed in the 18 runs that followed; the
cause of that one failure is not known.

The other 12 are red on `release/v4.1.0` at `ef52e04c8a9` as well, in the same image:

| Test | On the release |
|---|---|
| `unpaid-portal-requests.spec.ts`, five tests: `GET files/settings` is not on the list | red every time |
| `ai-chat-service-limit.spec.ts`, two; `design-reference.spec.ts`, "71 Developer Tools: Plugin SDK"; `live-chat.spec.ts`, the switch on a phone: screenshots | red in the one run made |
| `ai-projects.spec.ts`, the default intro; `keyboard-navigation.spec.ts`, Shift+Tab in rooms; `modal-focus-trap.spec.ts`, back to the row on Escape | red in 1 of 3, 2 of 3 and 4 of 24 runs |

Repeated on 2026-12-25 on `5a5835a09e9`, after group 13 was finished and
`release/v4.1.0` merged at its head of that day (29 commits, most of them the badges of plugins), in
images built from it, with the same rules:

| Suite | Result |
|---|---|
| Client, 1852 tests in five parts | 1836 passed, 4 skipped, 12 failed |
| SDK, 428 | 421 passed, 7 skipped |
| Doceditor, 138 | 130 passed, 8 skipped |
| Login, 110; management, 39 | passed |
| TSC, lint and unit tests of the six packages, nothing from the cache; `common/tests` with every language; licenses | green |

No test of the private rooms or of the organization key failed. Eleven of the 12 are in the table above;
the twelfth, the transaction history in `billing-wallet.spec.ts`, missed its screenshot once by
the label of a top-up in progress and passed when the file was run five times over.
The server commits after `6804099e3a` were read up to `31855b3212`: no answer the mocks give changed.

A text changed after this on the word of the lawyers asks for the specs of its dialog
again, not for the whole set.

## Risks / Trade-offs

- [The lawyers ask for another promise, not another wording] → That changes
  requirements: it goes back to the owner before anything is translated.
- [The cryptographer asks for another derivation or layout] → No released portal
  has a key yet, so the format can still change; a change of its own then comes
  before the merge. This is why 4.1 starts first and does not wait for the texts.
- [The outside answers take long and `release/v4.1.0` moves on] → The release is
  merged into the branch again before the closing runs (5.1).
- [Longer translations break the layout of the tab] → 2.4 looks at the longest
  language at the width of a phone.
- [Safari turns out slow] → Measured on 2026-12-23, it does not: see "The pass in
  Safari".

## Migration Plan

1. Close the tasks, archive the change here and its part in `../server`.
2. Merge the server branch into its `release/v4.1.0`, then the client branch.
3. Add the address of the guide in `../buildtools` once the page is published; this
   can be before or after the merge.
4. Until the first portal creates a key, rolling back is a revert of the merge.
   Afterwards the entries of the recovery key stay in the database unused, and
   files open with the users' own entries.
