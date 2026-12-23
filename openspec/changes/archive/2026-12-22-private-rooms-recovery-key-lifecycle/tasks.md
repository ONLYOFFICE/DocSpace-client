# Tasks

The backend work is done in `../server` under the change of the same name; nothing of it is committed from here. Group 1 needs nothing new from the server and comes first. A task marked BLOCKED starts after the server team has named the commit of the shapes or of the logic it needs; mocks and contract tests mirror the server's code, never the contract page. The private-rooms specs have no `verification.md`: each requirement is tied to its test by the name of the scenario. Every task on a path that a portal without a recovery key runs through keeps the check that such a portal sends no new request and shows nothing new.

How the work is checked in this stage:

- One task is one commit with its tick (the "Commits" paragraph of `openspec/config.yaml`). **Pushes happen once per task group**, on the developer's word.
- "Verify" names the narrowest command: `UT <file>` is `pnpm exec vitest run <file>` in the package, `TSC` is `pnpm exec tsc` in the packages named, both through the `test-runner` agent. Nothing wider runs per task.
- E2E runs in Docker, `pnpm test:e2e:docker:dev <specs>`, once per group that has an interface, over the spec files the group names. The full private-room suites run once, in group 8.
- "Proven red" is asked where a task says "Red": one mutation per requirement.
- Texts: new keys go into `Common.json` with their comment and all languages in the commit of the task (`translate-comments`, then `translate-locales`); a changed English value also passes `translate-stale`. Verify: `cd common/tests && npx vitest run test/locales.test.js`.
- A note to the server team is one log entry of at most 600 characters on the stage page.

## 1. First: the base and the rules of stages 3a and 3b

- [x] 1.1 By the developer, before the first session: merge a fresh `release/v4.1.0` into the branch. By the session: `codegraph sync`, read "Client as it is" of design.md again and correct it. Verify: TSC in shared, client, sdk, doceditor, login and management; `npx -y @fission-ai/openspec@2.3.0 validate private-rooms-recovery-key-lifecycle --strict`
- [x] 1.2 Settle the open questions with the server team in the journal of the contract page; write the answers into design.md and the deltas. Verify: the same validation
- [x] 1.3 The own entry stays (decision 1): remove the removal, its registration, the callback and `reportKeyIdOf`. Verify: `UT room-file-access-tofu.test.ts`, `RecoveryKeyTrust.test.tsx`, `EncryptionShell.test.tsx`; TSC shared, client, sdk. Red: an author with a new key, a reader on a new device
- [x] 1.4 Id and origin per pinned key (decision 2). Verify: `UT room-file-access-tofu.test.ts`, the tests of the pin store, the composition test of the library for the Document Server. Red: a wrap that names another pinned key; pins made before this change
- [x] 1.5 The record that does not open, and an answer that belongs to a key (decisions 3 and 4). Verify: `UT recovery-key-trust.test.ts` with the new scenarios of three requirements. Red: the key changed while the dialog is open; the record kept
- [x] 1.6 The comparison before a recovery and a hand-out writes (decisions 5 and 6), with the two counters in the dialog. Verify: `UT recovery-key-restore.test.ts`, `RestoreAccessDialog.test.tsx`; locales. Red: an entry with the key of another file
- [x] 1.7 E2E of the group: `private-room-recovery-restore.spec.ts`, `private-room-recovery-key.spec.ts`, and `private-recovery-key.spec.ts` of the SDK. Verify: the three in Docker; then ask for the push

## 2. Server contract

- [x] 2.1 Update `../server`, run `codegraph sync` there, read the shapes at the commit the server team named, and write them into "Server as asked" with action and DTO; correct the server-contract delta where the code differs. Verify: the validation
- [x] 2.2 Types and functions of `packages/shared/api` for the four routes and the new fields. Verify: `UT contract.test.ts`; TSC shared
- [x] 2.3 Mocks for them, and the changed answers: 409 while disabled, archived rooms, the assignment with an acting owner, 404 without an entry. Until the server's log entry for the logic they follow its delta and say so. Verify: TSC shared, client, sdk, login, management

## 3. A disabled key

- [x] 3.1 The disabled key in `FilesSettingsStore`, and every writer stops (decision 8). Verify: the store tests, `UT recovery-key-coverage.test.ts`. Red: an upload and the pass while the key is disabled
- [x] 3.2 Issued files open while the key is disabled and after it was deleted, by the pin alone (decision 9). Verify: `UT room-file-access-tofu.test.ts`. Red: a device without the pin
- [x] 3.3 The block of the tab with its states, and who sees the tab. Verify: `UT organizationKeyTab.test.tsx`, a new test of the block for each role; locales
- [x] 3.4 The dialogs to disable, to enable and to delete at once, with the password and the refusals. Verify: a new test per dialog; locales
- [x] 3.5 E2E: `portal-settings-organization-key.spec.ts` with screenshots of each state for the owner, a recovery administrator and another administrator. Verify: Docker; then ask for the push

## 4. Creation, words and backup

- [x] 4.1 The replacement that is impossible, and a key created by somebody else (decision 12). Verify: `UT OrganizationKeyCreatePanel.test.tsx`; locales
- [x] 4.2 The time of the words and the reminder. Verify: `UT organizationKeyCheck.test.tsx` at 180 and 181 days, no word in the request; locales. Red: the request of a check that does not match
- [x] 4.3 The text about a backup. Its sentence is checked on the stand in 8.4. Verify: locales

## 5. Recovery

- [x] 5.1 The outcomes of a recovery, one room failing, files that cannot be returned named before the words. Verify: `UT recovery-key-restore.test.ts`, `RestoreAccessDialog.test.tsx`, one test per outcome; locales
- [x] 5.2 The own row of the accounts list, and the marks of closed files dropped afterwards (decision 14). Verify: the test of the menu in the store
- [x] 5.3 The action to request access again, in the client and in the SDK (decision 1). Verify: `UT PrivateRoomReplacedKeyNotice.test.tsx`, the test of the SDK shell; locales. Red: no request without the confirmation
- [x] 5.4 E2E: `private-room-recovery-restore.spec.ts` with own access and with a request for access; the SDK file. Verify: Docker; then ask for the push

## 6. Coverage and rooms

- [x] 6.1 The numbers of the portal and of the rooms, read once for several announcements. Verify: `UT OrganizationKeyRooms.test.tsx`, a new test of the block; locales
- [x] 6.2 "Prepare all files" (decision 11). Verify: `UT recovery-key-coverage.test.ts`, the test of the block. Red: no request that writes names a room the caller is no member of
- [x] 6.3 An owner for every room; archived rooms: no addition of a member, hand-out to a present one, the check reads them. Verify: `UT OrganizationKeyAssignOwner.test.tsx`, `OrganizationKeyRooms.test.tsx`, `OrganizationKeyWrapsCheck.test.tsx`; locales
- [x] 6.4 The pass compares entries somebody else wrote (decision 7). Measure the requests and the time of a room of 200 files before and after, into design.md. Verify: `UT recovery-key-coverage.test.ts`. Red: an entry that does not fit the file
- [x] 6.5 E2E: `portal-settings-organization-key-rooms.spec.ts` and `portal-settings-organization-key-check.spec.ts`. Verify: Docker; then ask for the push

## 7. Texts

- [x] 7.1 The second wordings that promised access; the texts of the check about the audit trail and about deleted entries; the hand-out that tells a missing entry from a failure. Verify: locales; `translate-stale` finds none of the changed keys

## 8. Integration and closing

- [x] 8.1 Bring every mock and contract test to the final server code and drop the notes of 2.3. Verify: `UT contract.test.ts`; TSC in the six packages
- [x] 8.2 Once: the full private-room E2E suites of the client and the SDK in Docker. Verify: the totals and the date in "Closing runs"
- [x] 8.3 With the server team: the client of `release/v4.1.0` against the server branch, on a portal without a key and on one with a disabled key. Verify: the result in "Closing runs"
- [x] 8.4 The acceptance on the joint stand by the acceptance section of the contract page, the backup included. Verify: the result in "Closing runs"
- [x] 8.5 The pre-push gate without the cache: `pnpm test:pre-push:no-cache`. Verify: it is green
- [x] 8.6 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Every task above is ticked or moved below with its reason
- [x] 8.7 The text about a backup says what the acceptance showed: access can be returned only for files added after the restore. Verify: locales; the screenshots of the tab in Docker

## Workflow follow-up

- Archive together with the server change of the same name.
- Stage 4b, `private-rooms-recovery-key-rotation`, is proposed after 8.4. For it, from the acceptance:
  - The dialog of disabling names a date 7 days ahead, the default of the server; a server with another delay shows its own date only afterwards.
