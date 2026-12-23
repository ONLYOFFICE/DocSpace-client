# Tasks

The backend work is done in `../server` under the change of the same name; nothing of it is committed from here. Groups 1 and 2 need nothing new from the server and come first, apart from 2.3. A task marked BLOCKED starts after the server team has named the commit of the shapes or of the logic it needs; mocks and contract tests mirror the server's code, never the contract page. The private-rooms specs have no `verification.md`: each requirement is tied to its test by the name of the scenario. Every task on a path that a portal without a recovery key runs through keeps the check that such a portal sends no new request and shows nothing new.

How the work is checked in this stage:

- One task is one commit with its tick (the "Commits" paragraph of `openspec/config.yaml`). **Pushes happen once per task group**, on the developer's word.
- "Verify" names the narrowest command: `UT <file>` is `pnpm exec vitest run <file>` in the package, `TSC` is `pnpm exec tsc` in the packages named. Nothing wider runs per task.
- E2E runs in Docker, `pnpm test:e2e:docker:dev <specs>`, once per group that has an interface, over the spec files the group names. The full private-room suites run once, in group 8.
- "Red" asks for a proof that the test fails without the behaviour: one mutation per requirement.
- Texts: new keys go into `Common.json` with their comment and all languages in the commit of the task (`translate-comments`, then `translate-locales`); a changed English value also passes `translate-stale`. Verify: `cd common/tests && npx vitest run test/locales.test.js`, named "locales" below.

## 1. The base and the conveniences

- [x] 1.1 By the developer, before the first session: merge a fresh `release/v4.1.0` into the branch. By the session: `codegraph sync`, read "Client as it is" of design.md again and correct it. Verify: TSC in shared, client, sdk, doceditor, login and management; `npx -y @fission-ai/openspec@2.3.0 validate private-rooms-recovery-key-rotation --strict`
- [x] 1.2 Reproduce first: the import of the private key per entry in `recovery-session.ts` (time of a check of 1000 entries, the import once against each time) and the width of the button that deletes bad entries, on a wide and a narrow screen. Write the results into design.md, decision 11; fix only what was reproduced. Verify: the result in design.md; for a fix `UT recovery-session.test.ts` or `UT OrganizationKeyWrapsCheck.test.tsx`
- [x] 1.3 The kept position of a check carries its time and is dropped after 24 hours. Verify: `UT recovery-key-verify.test.ts` at 24 hours and a minute later, and for a position without a time
- [x] 1.4 The dialogs of the tab ask before they close with something to lose, through `useKeyDialogCloseGuard`: the words of a new key, a run, bad entries. Verify: `UT OrganizationKeyCreatePanel.test.tsx`, `UT OrganizationKeyWrapsCheck.test.tsx` with Escape and the cross
- [x] 1.5 E2E of the group: `portal-settings-organization-key.spec.ts`, `portal-settings-organization-key-check.spec.ts`. Verify: Docker; then ask for the push

## 2. Server contract

- [x] 2.1 Settle "Server as asked" with the server team: the route of the change, the shapes, the limit of a page, how issued entries are found. Write the answers into design.md and the deltas. Verify: the validation of 1.1
- [x] 2.2 The method `carry` of the recovery session (decision 5), tested with made-up entries. Verify: `UT recovery-session.test.ts`, the composition test `UT bundle-contract.test.ts`. Red: an entry with the key of another file; a closed session
- [x] 2.3 BLOCKED until the server shapes land. Read them at the commit the server team named, replace "Server as asked" with action and DTO, correct the server-contract delta where the code differs; types and functions of `packages/shared/api`, mocks and contract tests. Verify: `UT contract.test.ts`, `UT files-settings-contract.test.ts`; TSC in shared, client, sdk, doceditor, login and management
- [x] 2.4 The names of the confirmed phrase as the server has them since `08c65a2106`: `PUT privacyroom/recoveryKey/phraseConfirmed`, `phraseConfirmedOn`. Verify: `UT contract.test.ts`, `UT organizationKeyCheck.test.tsx`, `UT organizationKeyTab.test.tsx`; TSC in shared, client, sdk, doceditor, login and management

## 3. Former keys and issued files

- [x] 3.1 The former keys, their marks and the date of the key in `FilesSettingsStore` and in the settings the SDK and the editor read. Verify: `UT FilesSettingsStore.recoveryKey.test.ts`, `UT EncryptionShell.test.tsx`, `UT EncryptionProviderWrapper.recoveryKey.test.tsx`; TSC
- [x] 3.2 A former id is an id of the organization, never a peer (decision 7). Verify: `UT room-file-access-tofu.test.ts`. Red: a key the server lists under a former id
- [x] 3.3 A marked former key opens nothing, and the device keeps the mark. Verify: `UT room-file-access-tofu.test.ts`, `UT tofu-store.test.ts`. Red: a confirmed pin of a marked key; settings that lost the mark
- [x] 3.4 Common:RequestAccessAgain for an entry issued with a former key that cannot be opened, in the client and in the SDK. Verify: `UT PrivateRoomReplacedKeyNotice.test.tsx`, `UT EncryptionShell.test.tsx`
- [x] 3.5 The date next to the fingerprint in the tab, Keys management, the change dialog and the dialog about an issued file. Verify: `UT RecoveryKeyBlock.test.tsx`, `UT RecoveryKeyTrust.test.tsx`, `UT organizationKeyTab.test.tsx`; locales
- [x] 3.6 E2E of the group: `private-room-recovery-key.spec.ts`, `private-room-organization-files.spec.ts` with a file of a marked former key, and the recovery spec of the SDK. Verify: Docker; then ask for the push

## 4. The change of the key

- [x] 4.1 The change of a key with entries and its mark in `recovery-key.ts`; a refusal because a change has not ended. Verify: `UT recovery-key.test.ts`, the lost answer included
- [x] 4.2 The first step with the reason; `isAnyFilePrepared` and `OrganizationKeyReplaceRefused` go. Verify: `UT OrganizationKeyCreatePanel.test.tsx`; locales; `translate-stale`. Red: the mark in the request for each answer
- [x] 4.3 The block of an unfinished change and the numbers of the portal and of the rooms; no action to disable or change meanwhile. Verify: a new test of the block for the owner, a recovery administrator and another administrator, `UT OrganizationKeyCoverage.test.tsx`, `UT OrganizationKeyRooms.test.tsx`; locales
- [x] 4.4 The dialog of disabling takes the delay from the settings. Verify: `UT OrganizationKeyStateDialog.test.tsx` with 7 days and with another delay
- [x] 4.5 E2E: `portal-settings-organization-key.spec.ts` with a change of each reason and screenshots of the block per role. Verify: Docker; then ask for the push

## 5. Carrying files over

- [x] 5.1 The run as a module of `packages/shared/services/private-room`: the new words compared and dropped, rooms, pages, the comparison, batches, the outcomes. Verify: a new test with one case per scenario of the four requirements. Red: a bad entry; new words of another key; no request that deletes or names a user
- [x] 5.2 An interrupted run, an entry written meanwhile, two runs at once, another current key. Verify: the same test; browser storage is empty after a broken run
- [x] 5.3 The dialog with both phrases, the progress, the stop and the result. Verify: a new test of the dialog; locales
- [x] 5.4 The pass of the members after a change without the former words. Verify: `UT recovery-key-coverage.test.ts`, `UT recovery-key-trust.test.ts`: allowed, declined, not answered
- [x] 5.5 Measure a run over a room of 1000 files in Node with an answer delay of 20 and 100 ms, as in stage 4a; into design.md. Verify: the table
- [x] 5.6 E2E: a new spec for a run in the tab, with a stop and a second run. Verify: Docker; then ask for the push

## 6. The end of a change and returned files

- [x] 6.1 The deletion of the former entries by the owner, with the number of files left and the note about the check. Verify: a new test of the dialog, one case per scenario; locales. Red: the action for a recovery administrator who is not the owner
- [x] 6.2 The people whose returned files rest on a former key, with the recovery of each; no request while the settings name no former key. Verify: a new test of the section; locales
- [x] 6.3 A recovery returns files issued with a former key, and says when files may rest on the former key. Verify: `UT recovery-key-restore.test.ts`, the test of `RestoreAccessDialog`; locales
- [x] 6.4 E2E: the deletion and the list in the spec of 5.6, `private-room-recovery-restore.spec.ts`. Verify: Docker; then ask for the push

## 7. Texts

- [x] 7.1 Read every text of the tab again for a portal with an unfinished change: the rights of recovery administrators, the help of the change, the coverage. Look at the button that deletes bad entries at a width of 320 in the language with the longest label. Verify: locales; `translate-stale` finds none of the changed keys

## 8. Integration and closing

- [x] 8.1 Bring every mock and contract test to the final server code. Verify: `UT contract.test.ts`; TSC in the six packages
- [x] 8.7 (before 8.2) The two refusals of `5f0d70af0b`: a recovery during which the key was changed ends as interrupted and counts no file of the refused batch; the refusal of a new owner says to carry the files over first. Mocks and contract tests follow the server. Verify: `UT recovery-key-restore.test.ts`, `UT OrganizationKeyAssignOwner.test.tsx`, `UT contract.test.ts`; locales; TSC
- [x] 8.2 Once: the full private-room E2E suites of the client and the SDK in Docker. Verify: the totals and the date in "Closing runs" of design.md
- [x] 8.3 With the server team: the client of `release/v4.1.0` against the server branch, on a portal without a key and on one with an unfinished change. Verify: the result in "Closing runs"
- [x] 8.4 The acceptance on the joint stand. Verify: the result of each step in "Closing runs":
  - a run broken off half-way and continued;
  - a member and an administrator prepare one file at the same time, and no entry is lost;
  - a bad entry is not carried over and is named;
  - files in an archived room are carried over;
  - a change without the former words, prepared by members;
  - a user on a new device opens a file returned after the change;
  - a user who trusted the new key, one who refused it and one who never came;
  - a change with known words: an issued file is closed in the client, the editor and the SDK, and opens after it was returned again;
  - the owner ends the change, and the key can be disabled again
- [x] 8.8 (before 8.5) The findings of the acceptance: the editor names a file closed because of a former key and sends the user to an administrator; the list of returned files says that some may be closed; the step of the former words has a text of its own for words of another key. Verify: `UT useFileEncryptionKeys.test.tsx`, `UT Editor.test.tsx`, `UT organization-key`; `portal-settings-organization-key-carry.spec.ts` and the specs of the tab in Docker; locales; TSC client and doceditor
- [x] 8.5 The pre-push gate without the cache: `pnpm test:pre-push:no-cache`. Verify: it is green
- [x] 8.6 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Every task above is ticked or moved below with its reason

## Workflow follow-up

- Archive together with the server change of the same name.
- Stage 5 takes over: the legal texts, the administrator guide, the outside review (the limit of a new device and the period with two keys among its questions), the merge into `release/v4.1.0`.
