# Tasks

How the work is checked: one task is one commit with its tick; pushes happen once per group, on the developer's word. `UT <file>` is `pnpm exec vitest run <file>` in the package, `TSC` is `pnpm exec tsc` in the packages named, "locales" is `cd common/tests && npx vitest run test/locales.test.js`. E2E runs in Docker, `pnpm test:e2e:docker:dev <specs>`. The private-rooms specs have no `verification.md`: a requirement is tied to its test by the name of the scenario. A task marked WAITS needs an answer from a person outside the session; the tasks after it that do not depend on it go on.

Order: 4.1 and 1.1 first, since the outside answer takes the longest.

## 1. The base

- [x] 1.1 Read the new commits of `../server` since `f586d8a089` and of `release/v4.1.0`; merge the release into the branch if it moved; correct "Context" of design.md. Verify: `npx -y @fission-ai/openspec@2.3.0 validate private-rooms-recovery-key-release --strict`; after a merge TSC in shared, client, sdk, doceditor, login and management

## 2. Texts

- [x] 2.1 The two new texts (design.md, "Draft texts") in the block of Keys management and in the dialog of disabling, with translator comments. Verify: `UT RecoveryKeyBlock.test.tsx` with and without an active key, `UT OrganizationKeyStateDialog.test.tsx` for disabling and enabling; TSC client
- [x] 2.2 `texts.md` for the lawyers, generated from `Common.json` (design decision 2): every key ending in `WithRecoveryKey` beside its former text, then the keys of the notices, the dialogs, the recovery and the tab, each with its place on the screen and its class: a plain label, a statement checked against the specs, or a statement that needs a legal judgement. The questions to the lawyers stand at the top. Verify: the number of keys in the file equals the number the script finds in `Common.json`
- [x] 2.6 Correct the texts that are not exact about what the product does, before the lawyers get them, and the requirements that say the same; renew their translator comments. Verify: each corrected text against its requirement; `UT wordings.test.ts`
- [x] 2.7 The texts about who can open the files keep the second wording while the key is disabled and not deleted yet (design decision 10); the texts about restoring access do not. Verify: the scenario "Key disabled and not deleted yet" in `UT useGenerateKeyFlow.test.tsx`, `UT KeysManagement.test.tsx`, `UT EncryptionProviderWrapper.test.tsx` and `UT EncryptionShell.test.tsx`; TSC in the six packages
- [x] 2.8 The two texts about returned files name the users who cannot add files to the room, whose entry stays the organization's after they opened the file (design.md, "Server"). Verify: `texts.mjs` finds every key; `UT wordings.test.ts`; `UT OrganizationKeyCreatePanel.test.tsx`; locales
- [x] 2.3 WAITS for the lawyers, who get `texts.md` with the open questions first (design decision 9). Put the approved wording into `Common.json`, renew the translator comments of changed keys, record the date of the approval in design.md. A demand that changes a requirement goes to the owner first. Verify: a second run of 2.2 shows the approved texts; the unit tests of the touched components; `UT wordings.test.ts`. Approved on 2026-12-24 (design decision 12); the wording was in `Common.json` since groups 11 and 12
- [x] 2.4 Translate every key of the recovery key into all languages (`translate-comments` where a comment is missing, then `translate-locales`; `translate-stale` for the keys 2.3 reworded). Look at the tab and at Keys management in the language with the longest labels at a width of 320. Verify: locales reports no missing key of the recovery key, and `translate-stale` none of the reworded ones, those of groups 11 and 12 included, whose translations hold the former sentences until then
- [x] 2.5 E2E of the group: `keys-management.spec.ts` and the four specs `portal-settings-organization-key*.spec.ts`, screenshots renewed where the text changed, those of the dashboard included. Verify: Docker; then ask for the push. Run on 2026-12-24: 270 passed, 98 screenshots renewed
- [x] 2.9 The four texts reworded on 2026-12-23 together with their metadata, which `translate-stale` therefore does not report, say in every language what the English says: `RequestAccessAgainText`, `OrganizationKeyCoverOthers`, `OrganizationKeyCarryOverLost`, `OrganizationKeyReplaceText`. The answers of the dialog that asks for access again stand one under the other, as in the other dialogs of 2.4. Verify: the history of each English text against that of its translations; locales; `UT PrivateRoomReplacedKeyNotice.test.tsx`; `UT EncryptionShell.test.tsx`

## 3. Administrator guide

- [x] 3.1 Write `docs/private-rooms/organization-key.md` by "Contents of the guide" of design.md, in the words of the interface. Verify: every label it quotes exists in `Common.json`; every limit of the recovery key in `private-rooms/encryption-core` is in it
- [x] 3.2 Go through each section by hand on a stand and correct the guide by what happened, both kinds of backup included. Verify: a table in design.md, "Runs of the guide": section, date, result
- [x] 3.5 Layout found in 3.2: a fingerprint breaks between its groups only, in the dialogs about the organization key and about a changed key; the notices above the file list are not covered by the header of the table for a member who cannot add files. Verify: UT of the two dialogs and of the notices; the overlap measured on the stand before and after; TSC in shared and client
- [x] 3.3 The plan owner accepts the guide, which a reader who knows nothing else has gone through. Four questions to support are moved to the publication at the Help Center (design.md, "Questions to support and the owner of the plan"). Verify: the date of the approval in design.md. Accepted on 2026-12-25; the guide no longer names guests among those who use encrypted rooms
- [x] 3.4 The link of the tab: the address in the settings store without a fallback (design decision 5), entry `organizationkey`, its type, Common:LearnMore as in the neighbouring tabs. Verify: `UT organizationKeyTab.test.tsx` for the three scenarios of the requirement; TSC in shared, client, sdk, doceditor, login and management; one case in `portal-settings-organization-key.spec.ts` in Docker

## 4. Outside review

- [x] 4.1 `review-brief.md` for the cryptographer (design decision 6): the design, its limits, what the preliminary review settled and by which evidence, the questions that are left, test vectors. Verify: every vector is asserted by a unit test that passes and is named in the brief, or comes from a second implementation that arrives at the values of that test; the brief holds nothing that `openspec/config.yaml`, "Security defects", keeps out
- [x] 4.2 WAITS for the cryptographer. Settle the answers: a changed limit goes into the deltas, a change of the format becomes a change of its own before the merge. Record the date and the outcome in design.md, and link the evidence from README.md of `private-rooms-release-gate` for its 1.8. Verify: each of the four subjects of design decision 6 has an outcome. Settled on 2026-12-24 (design decision 6): the format stays, two limits added

## 5. Integration and closing

- [x] 5.1 After groups 2 to 4: merge a fresh `release/v4.1.0` into the branch. Verify: TSC in the six packages
- [x] 5.2 Measure the pass over existing files in Safari on macOS, 200 files as in `private-rooms-recovery-key-coverage`. Verify: open, wrap and the longest stall in design.md, with the version of Safari
- [x] 5.3 Once: the full private-room E2E suites of the client and the SDK in Docker, after the mocks were compared with the server: `git -C ../server log --oneline <commit named in __mocks__/handlers/privacyroom/index.ts>..origin/feature/private-rooms-organization-key -- products web common` prints nothing, or what it prints is read and mirrored. Verify: the totals and the date in design.md
- [x] 5.4 The new server commits, if 1.1 or a later reading found any that touch private rooms: the client of `release/v4.1.0` against the server branch, on a portal without a key and on one with a key. Without such commits the run of stage 4b stands. Verify: the result, or the reason for leaving it out, in design.md
- [x] 5.5 Bring `private-rooms-release-gate` up to date: 1.7 (the recovery is archived), 1.8 (the part of the cryptographer), 3.1 (the guide is its recovery procedure), 3.2 (the limits of the recovery key belong to the release notes). Verify: the validation of 5.7
- [x] 5.6 The pre-push gate without the cache, `pnpm test:pre-push:no-cache`, and the manual CI on the pushed branch, which also checks the completeness of the locales. Verify: both are green, or a red check that was red on `release/v4.1.0` before is named in design.md. Done on 2026-12-25: the gate is green; the E2E suites of the CI were run here in Docker instead, 26 client tests with an outdated screenshot corrected, 12 red on the release as well
- [x] 5.7 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. Every task above is ticked or moved below with its reason. Done on 2026-12-25: 66 passed

## 6. Corrections before the merge

- [x] 6.1 An issued entry is checked only after the page read its files settings, in the client and in the SDK as in the editor. Verify: the scenarios "Files settings not read yet" and "Files settings not read" in `UT room-file-access-tofu.test.ts`, `UT FilesSettingsStore.recoveryKey.test.ts` and `UT EncryptionShell.test.tsx`; the suites of issued entries in shared and doceditor; TSC in shared, client, sdk and doceditor
- [x] 6.2 An open tab of the organization key stays open when the key is changed, created or deleted elsewhere, and its panels say what happened. Verify: UT of the route and its panel with the real `FilesSettingsStore`; one case in `portal-settings-organization-key.spec.ts`
- [x] 6.3 The panel that creates the key reads the settings before it makes the words. Verify: `UT OrganizationKeyCreatePanel.test.tsx`, no words are made on a portal that has a key
- [x] 6.4 The list of recovery administrators is saved as it is at the moment of saving, with the one addition or removal the caller asked for. Verify: UT of the list, with a change announced while the password is asked
- [x] 6.5 The dialog of returning access names the user whose key set cannot be read, and the return goes on when single files are refused. Verify: UT of the dialog and of the return; `contract.test.ts`; TSC in the packages the mocks reach
- [x] 6.6 The dialog that asks for access again asks to check the other devices first, says what the removal of the own entry means, and names the refusal of the server. Verify: `UT PrivateRoomReplacedKeyNotice.test.tsx`; `UT EncryptionShell.test.tsx`; locales; `texts.mjs`
- [x] 6.7 The deletion of damaged entries names the recovery key the check was made for. Verify: `UT recovery-key-verify.test.ts`, `UT OrganizationKeyWrapsCheck.test.tsx`
- [x] 6.8 The mocks and the contract tests follow the server for the removal of the own entry, the deletion of 6.7 and what else its corrections change; then 5.4 once more. Verify: `UT contract.test.ts`, `UT encrypted-files-contract.test.ts`; TSC in the packages the mocks reach
- [x] 6.9 A recovery the administrator stops is told as interrupted, with the files returned so far. Verify: `UT RestoreAccessDialog.test.tsx`
- [x] 6.10 A pass over existing files that did not reach every file does not end as done, and one whose key was replaced stops at that batch. Verify: `UT recovery-key-coverage.test.ts`, `UT RecoveryKeyTrust.test.tsx`
- [x] 6.11 `review-brief.md` also names the key pair as the sender of the entries a recovery issues, the construction of the trust record and what the library keeps of a private half; the refusal of public keys of low order has a unit test. Verify: `UT hpke.test.ts`
- [x] 6.12 The E2E specs of the recovery key once in Docker, then ask for the push. Run on 2026-12-23: client 51 cases, 19 of them red, 17 on a screenshot older than the texts (2.5 renews them) and 2 corrected; the five specs with a red case again without the comparison of screenshots, 33 passed; SDK 5 passed
- [x] 6.13 A key that changes in the settings while the page records an answer about the one before it is decided on its own. Verify: `UT recovery-key-trust.test.ts`, `UT RecoveryKeyTrust.test.tsx`

## 7. Decisions of the plan owner after the review

- [x] 7.1 A former key whose words may be known is not accepted again, and the user reads what to do. Verify: `UT recovery-key-trust.test.ts` (proven red), `UT PrivateRoomRecoveryKeyBlock.test.tsx`, `UT RecoveryKeyBlock.test.tsx`, `UT OrganizationKeyCoverage.test.tsx`; `texts.mjs`; TSC in shared, client, sdk and doceditor
- [x] 7.2 The change dialog says that a key that comes back was replaced before, and when this device saw it. Verify: `UT recovery-key-trust.test.ts`, `UT RecoveryKeyTrust.test.tsx`; `texts.mjs`
- [x] 7.3 The dialog that deletes the former entries names the number of files not checked and advises the check first. Verify: `UT OrganizationKeyFormerDelete.test.tsx`, `UT OrganizationKeyCoverage.test.tsx`; `texts.mjs`
- [x] 7.4 The guide says when the audit trail is written and how to check that it is. Verify: the setting read in `../server`, the labels against `en/Common.json`
- [x] 7.5 The E2E specs of the recovery key once in Docker, then ask for the push. Run on 2026-12-23: client 51 passed without the comparison of screenshots (2.5 renews them), SDK 5 passed
- [x] 7.6 A pass with a file the server refused does not end as done, a refusal is not carried to the next file in the dialog that asks for access again, and the requirement about the open tab names who keeps it. Verify: `UT recovery-key-coverage.test.ts`, `UT PrivateRoomReplacedKeyNotice.test.tsx`, `UT OrganizationKeyRoute.test.tsx`

## 8. Findings of the review of the whole branch

- [x] 8.1 A registration or a change of the key answered with a status of 5xx is settled like a lost answer, and a repeated press recognizes the key the caller created. Verify: `UT recovery-key.test.ts`, `UT OrganizationKeyCreatePanel.test.tsx`
- [x] 8.2 The toast about the user's own keys is not shown for an entry of an organization key that is not trusted. Verify: `UT ghost-state-notifier.test.ts`
- [x] 8.3 The hand-out to a member counts the files that member still lacks. Verify: `UT OrganizationKeyAddMember.test.tsx`, `UT OrganizationKeyAssignOwner.test.tsx`, `UT RestoreAccessDialog.test.tsx`
- [x] 8.4 The dialogs of the tab stay until the server has answered, tie their errors to the fields, and say that a run was stopped; one unreadable profile does not hide the other names. Verify: UT of the folder `organization-key`
- [x] 8.5 The coverage dialog is raised once per page and key, and closes when the decision was made elsewhere. Verify: `UT RecoveryKeyTrust.test.tsx`
- [x] 8.6 Creating a file, and an upload in the SDK, take the id of the pair that is unlocked. Verify: `UT select-user-key.test.ts`, `UT encryptedFileCreation.test.ts`, `UT useEncryptedFileCreation.test.tsx`, `UT encrypted-upload-orchestrator.test.ts`
- [x] 8.7 The entry that returns access follows the switch of the private rooms app. Verify: `UT UsersStore.contextOptions.test.ts`
- [x] 8.8 Texts with a number read well for one file; the metadata of the new texts is renewed. Verify: `texts.mjs`; locales
- [x] 8.9 Unit tests for a stop just before a write and for a pin that cannot be read or stored. Verify: `UT recovery-key-restore.test.ts`, `UT recovery-key-carry.test.ts`, `UT recovery-key-trust.test.ts`, `UT recovery-key-pin.test.ts`, `UT room-file-access-tofu.test.ts` (proven red)
- [x] 8.10 The E2E specs of the recovery key once in Docker, then ask for the push. Done on 2026-12-23: client 51 passed without the comparison of screenshots (they are renewed in 2.5), SDK 5 passed

## 9. Remaining findings of the first review

- [x] 9.1 The SDK reads the files settings again when the server skipped an entry for the key, and starts its pass anew after the key was disabled and enabled. Verify: `UT EncryptionShell.test.tsx`, `UT RecoveryKeyCoverageEffect.test.tsx`
- [x] 9.2 The check of the prepared files keeps its position in one tab at a time, and the deletion leaves an entry that was stored again since it was found bad. Verify: `UT recovery-key-verify.test.ts` (proven red)
- [x] 9.3 The words of the key are taken once per press, and the buttons that close a dialog of the key ask like Escape does. Verify: `UT RecoveryPhraseInputModal.test.tsx`, UT of the folder `organization-key`
- [x] 9.4 A dialog of the key says what failed: the words that could not be made or checked, a person whose profile cannot be read. Verify: `UT OrganizationKeyCreatePanel.test.tsx`, `UT organizationKeyCheck.test.tsx`, `UT organizationKeyAdmins.test.tsx`
- [x] 9.5 Dialogs, menus, the role and the progress of the tab have names for a screen reader. Verify: UT of the folder `organization-key`, `UT RestoreAccessDialog.test.tsx`
- [x] 9.6 The editor says what to do with an issued file whose key this device did not confirm. Verify: `UT useFileEncryptionKeys.test.tsx`, `UT Editor.test.tsx`; `texts.mjs`; locales
- [x] 9.7 The tab reads its lists again at most every five seconds while entries are stored; the pass and the registration compare public keys by their bytes; the test that names who removes an own entry looks at every package. Verify: `UT OrganizationKeyRooms.test.tsx`, `UT recovery-key-coverage.test.ts`, `UT recovery-key.test.ts`, `UT room-file-access-tofu.test.ts`
- [x] 9.8 The mocks name the server commit they were last compared with, and the closing runs compare it with the server branch. Verify: the command of 5.3 prints nothing
- [x] 9.9 The E2E specs of the recovery key once in Docker, then ask for the push. Done on 2026-12-23: client 51 passed without the comparison of screenshots (they are renewed in 2.5), SDK 5 passed

## 10. Outcomes of the preparation of files

- [x] 10.1 The tab says why a run of "Prepare all files" ended and what to do, with a text for each outcome; a lock of the personal key is not told as a change of the organization key. Verify: `UT recovery-key-coverage.test.ts`, `UT OrganizationKeyCoverage.test.tsx`; `texts.mjs`; locales
- [x] 10.2 The E2E specs of the recovery key once in Docker, then ask for the push. Done on 2026-12-23: client 51 passed without the comparison of screenshots (they are renewed in 2.5), SDK 5 passed

## 11. Texts after a preliminary legal review

- [x] 11.1 The texts shown on a portal with a recovery key name link holders among the readers, copies of the database, the switch of the audit trail and the limits of the check, and the administrator confirms only what they can know. The guide and the E2E specs quote the new wording. Verify: `UT wordings.test.ts`, UT of the folder `organization-key`; `texts.mjs`; locales
- [x] 11.2 The E2E specs of the recovery key once in Docker, then ask for the push. Done on 2026-12-24: client 51 passed without the comparison of screenshots (they are renewed in 2.5), SDK 5 passed

## 12. What the legal review left to the plan owner

- [x] 12.1 The seven texts that say who can read the files on a portal without a recovery key name the people who have a link (design decision 11), and the wordings with a key follow the same order; translator comments renewed. The `content` and the hash in the metadata of the seven translated keys stay, as `.claude/rules/i18n.md` asks. Verify: `UT wordings.test.ts`; the unit tests of the places that show them; `texts.mjs`; locales
- [x] 12.2 The texts about the check and about returned files after a deletion or an exposed key read more simply; the metadata of the translated keys of group 11 keeps the former content and hash until 2.4. Verify: `UT wordings.test.ts`; UT of the folder `organization-key`; `texts.mjs`; locales
- [x] 12.3 The guide: the section on what to settle before the key is created, the users of embedded rooms, what the check compares. Verify: every label it quotes exists in `Common.json`
- [x] 12.4 `texts.md`: the questions say what was decided, and `texts.mjs` also renews the last column of the corrected texts. Verify: `texts.mjs`; the number of texts under the questions
- [x] 12.5 The E2E specs that quote or show a text of 12.1 or 12.2 once in Docker, without the comparison of screenshots, then ask for the push: `private-rooms-section`, the specs of the recovery key and `private/private-recovery-key` of the SDK. The screenshots, those of the Private section, the dashboard, the apps settings and the room dialogs included, are renewed in 2.5. Done on 2026-12-24: client 243 passed, the specs of Keys management and the dashboard among them, SDK 5 passed

## 13. Before the merge: the check, the preparation and what the texts say

- [x] 13.1 A full check records its time only when no entry it found damaged is left, and says when the time could not be saved; the next run then asks for the time again without reading the rooms again. Verify: `UT recovery-key-verify.test.ts`, proven red for a damaged entry; `UT OrganizationKeyWrapsCheck.test.tsx`; TSC shared and client
- [x] 13.2 The entry for the recovery key of an uploaded, created or copied file is sent again after a failure that may pass. Verify: `UT encrypted-upload-orchestrator.test.ts`; TSC shared
- [x] 13.3 The pass reads the keys of the members of a room only when the room has files to prepare. Verify: `UT recovery-key-coverage.test.ts`; TSC shared
- [x] 13.4 The texts: the tab and the guide say that the actions with the key need a password of the workspace, which accounts of SSO and LDAP do not have (design decision 13); the dialog that disables a user names the keys to files in encrypted rooms; the texts of the key say "workspace" as the rest of the product does. The new texts go to the lawyer. Verify: the unit tests of the touched components; `UT wordings.test.ts`; `texts.mjs`
- [x] 13.5 The new and reworded texts in every language, with the corrections of the translation review: the word "stored" in `OrganizationKeyFormerDelete`, `OrganizationKeyRoomHandOutFailed` after the present English, the closing full stop of the four texts of the recovery dialog, `cs` and `sk` of the permission to recover, one term in `ko-KR`. Labels measured at a width of 320. Verify: locales; the history of each English text against that of its translations
- [x] 13.6 The error a full run of the client tests once reported from `organizationKeyTab.test.tsx` and `Members.listSelection.test.tsx` after they had ended was looked into; its cause was not found and nothing was changed. On 2026-12-24 it did not come back in 24 repeated runs under load, which printed nothing to the console, nor in the full uncached run of all packages, and neither file loads a module late. If it returns, keep the whole output of the run: it names the call that was pending
- [x] 13.7 The time of a check is the time the server gave when the check began, kept over an interruption, and a check whose damaged entries were all deleted records it too. Mocks and contract tests after the server code at `3406977ff9`; the note about damaged keys no longer asks for a second check; the guide says who gets the letters and how attempts are limited. Verify: `UT recovery-key-verify.test.ts`; `UT contract.test.ts`; `UT OrganizationKeyWrapsCheck.test.tsx`; E2E of the tab
- [x] 13.8 E2E of the group: the specs of the recovery key and `keys-management.spec.ts` in Docker, screenshots renewed where a text changed; then ask for the push. Done on 2026-12-24: client 80 passed, two of them after they were brought in line with 13.1; 26 screenshots renewed, and the 27 cases of the tab compared with them once more

- [x] 13.9 The check names the key of its session in every read, and a recovery that meets an entry it cannot open asks the settings whether the key was changed. Verify: `UT recovery-key-verify.test.ts`; `UT recovery-key-restore.test.ts`, proven red; TSC shared and client; the case "Check interrupted" of the tab runs with the closing E2E
- [x] 13.10 The requirements about the pass and about entries issued by the organization say the same thing: the pass opens such an entry under the check of every reader and prepares the file (design decision 13). Verify: `UT recovery-key-coverage.test.ts`; OpenSpec

## Workflow follow-up

- Archive this change before `private-rooms-beta-release`: both hold "Apps catalog titles the E2E rooms app Private" in the same words, and the main spec gets them from here.
- Archive this change, together with the server's part if it opens one.
- Before the Help Center publishes the guide: the answers of support to the four questions of design.md, "Questions to support and the owner of the plan".
- The entry of the address in `../buildtools`, `config/externalresources.json`, committed there on its own branch, once the Help Center has named the address, before or after the merge: on a stand with this configuration the link opens the guide.
- Merge the server branch into its `release/v4.1.0`, then the client branch, once, on the developer's word.
- On `release/v4.1.0` after the merge: `.claude/rules/private-rooms.md` and `openspec/config.yaml` no longer name a feature branch for this work.
