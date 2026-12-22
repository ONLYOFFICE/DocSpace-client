# Tasks

Every task is one commit. Before it: `pnpm exec tsc --noEmit -p tsconfig.json` in `packages/sdk` (and in `packages/shared` if it is touched) and `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`. The pre-push gate stays green: tsc, Biome, locale tests, unit tests of shared, client, sdk and doceditor. The private-rooms specs have no verification.md, so each task names the tests of its requirement instead.

Server state: `../server` `release/v4.1.0` at `db8acd3731`. Read on 2026-12-04 before the apply: three commits after `a720cac6b7` (`4be3b882e0`, `4b177a4874`, `db8acd3731`), about a subscription list of the site, the paid session of a backup and the room of an AI project; none touches a file of private rooms, of sharing or of external links, so nothing changes for this change.

## 1. Members list

- [x] 1.1 SDK: mark a member without a key. `PrivateMembersView` reads the room's key list (`getRoomEncryptionKeys`) once per load of the list, leaves the entries of links out, and passes the mark to `PrivateMemberUser`, which shows `Common:NoKey` described by `Common:NoEncryptionKeyMarkHint` next to the type and the address, and not on a row that shows pending access. Requirement "SDK marks a member without a key in the members list". Verify: cases named after its four scenarios in a new `PrivateMembersView.noKey.test.tsx` and a row case next to the tests of `PrivateMemberUser`; `cd packages/sdk && pnpm exec vitest run "src/app/(private)/_components/members"`

## 2. Report of a copy

- [x] 2.1 SDK: report a copy as a copy. `useEncryptedCopyMove` shows `Common:FileCopiedCount` with the number of files stored after a duplicate and after a copy that stays in a private room; the plain upload of `useDocsActions` takes a flag from the copy that leaves a private room and shows the same text instead of `Common:ItemsSuccessfullyUploaded`, also when the upload continues after the name-clash dialog. Requirement "SDK reports a copy of encrypted files as a copy". Verify: cases named after its five scenarios in `useEncryptedCopyMove.test.tsx` and in the unit test of `useDocsActions`; `cd packages/sdk && pnpm exec vitest run "src/app/(private)/_hooks" "src/app/(personal-files)/_hooks"`
  - 2026-12-04: the cases of the plain upload are in a new `useDocsActions.copyReport.test.tsx`: "Copy out of a private room", the same after the name-clash dialog, "Nothing stored" and "Upload from the device"; the cases of the hook are in `useEncryptedCopyMove.test.tsx`

## 3. Close

- [x] 3.1 Run `pnpm test:pre-push`, and the E2E specs of private rooms of the SDK in Docker (`cd packages/sdk && docker-compose run --rm -T -e WORKERS=3 tests-local npx playwright test __tests__/e2e/private`, on an image built from this tree). Verify: both green, with the counts recorded here and the date
  - 2026-12-04: `pnpm test:pre-push` green (common, openspec, tsc-lint-unit-tests). SDK in Docker: 54 passed. A local run before it found two cases of `private-rooms.spec.ts` red, "Open from the SDK" and "Open from the SDK with capability": they opened a text file, which the SDK no longer opens in the editor since `private-rooms-stand-review-fixes` 1.4, whose E2E suite was not run then. They open the text document of the suite now, and a new case "Format outside the list opened" keeps the text file (commit `36905c78894`). For the same reason the whole E2E suite of the doceditor ran in Docker: 117 passed and one failed, "Report failed, then the editor closed" of `form-field-changes.spec.ts`, which reports form fields and passed 9 of 9 in a repeated run of that spec (171 of 171), a race under three workers
- [x] 3.2 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict`
  - 2026-12-04: 63 passed, 0 failed

## Workflow follow-up

- Archive the change once the owner has reviewed it; the archive adds the two requirements to `private-rooms/sdk-surface`.
- No push unless asked.
