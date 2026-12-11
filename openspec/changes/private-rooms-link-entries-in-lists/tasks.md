# Tasks

The Backend task is done in `../server` by the backend team, on its own branch; nothing of it is committed from this repository. The server was read at `5dc47a7d78` of `release/v4.1.0` (2026-12-09).

## 1. Backend: no Shared with me entry for an item of a private room

- [ ] 1.1 Backend: when a signed-in user opens an external link of an item of a private room, do not mark the item for the user (no `RecentByLink` tag, no shared or room announcement), and leave the items of private rooms marked before out of Shared with me, or remove their tags once. Verify: server tests in `products/ASC.Files/Tests/Tests/08_Private` for a signed-in non-member who opens the link of a file and of a room of a private room and does not find it in Shared with me; and for the same with an item of an ordinary room, which is still listed. Also record under 1.1 why a user of type Guest who opened such a link does not find the file in Shared with me although the validation answered `shared: true` (design.md, Context).

## 2. Client: no copy for such entries

- [x] 2.1 In `packages/client/src/store/filesStore/contextOptions.helpers.ts`, withhold `copy-to` and `duplicate` for an encrypted file while the section is Shared with me. Verify: cases named after the scenarios of the delta in `packages/client/src/store/filesStore/__tests__/FilesStore.contextOptions.branches.test.ts` (`cd packages/client && pnpm exec vitest run src/store/filesStore`), and `pnpm exec tsc --noEmit -p tsconfig.json` in `packages/client`.

## 3. Client, after the backend

- [ ] 3.1 Client, after 1.1 has merged: read the merged change through CodeGraph and record it under 1.1. On the stand, a signed-in non-member opens the link of a file of a private room and does not find it in Shared with me.

## 4. Integration

- [x] 4.1 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` (with `OPENSPEC_TELEMETRY=0`). Verify: the command exits with 0.
