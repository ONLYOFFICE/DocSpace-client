# Tasks

## 1. Server

- [ ] 1.1 Backend: let the owner and the room managers of a private room read every working external link of the room and of its folders and files with the item each belongs to, in one request, in either form of design decision 5; refuse a member with a lower role; leave out revoked and expired links. Record the route, the DTO and the date of the answer in design.md, read through CodeGraph. Verify: server tests for each scenario of "The links of a private room are listed with their items"

## 2. Client

- [ ] 2.1 Client, after 1.1 has merged: the request in `packages/shared/api` with its MSW handler, whose doc comment names the controller action, and a contract case for each scenario of the server requirement; a function of `packages/shared/services/private-room/private-links.ts` that answers the links of a room with their items for the confirmations. Verify: `cd packages/shared && pnpm exec vitest run __mocks__/handlers services/private-room`, and `pnpm exec tsc` in the six packages
- [ ] 2.2 Client, after 2.1: the block of links in the confirmation of a removal (`RemoveUserConfirmationDialog`, kind `encryptedRoom`), of leaving (`LeaveRoomDialog`) and of a lowered role of a room manager, which opens that confirmation only while the room holds links (design decisions 1-4); revoke the chosen links before the action and let the action go on whatever happens. Add the Common keys with `/translate-comments` and `/translate-locales` in the same commit. Verify: unit tests named after the scenarios of "Links are named when a member who knew them leaves" next to `User.tsx`, `RemoveUserConfirmationDialog` and `LeaveRoomDialog`, `cd common/tests && npx vitest run test/locales.test.js`, and an E2E case in `packages/client/__tests__/private-room-external-links.spec.ts` under Docker
- [ ] 2.3 Stand, after 2.2 and the server of 1.1: the owner removes a manager of a room with a link of the room and one of a file and revokes them in the confirmation, lowers another manager's role in a room without links (no confirmation), and a manager leaves keeping the links. Verify: the run recorded in design.md with the date and the builds

## 3. Integration

- [ ] 3.1 Run the pre-push gate and the client private-room specs under Docker, and `npx -y @fission-ai/openspec@1.17.0 validate --all --strict`. Verify: green runs recorded in design.md with the date

## Workflow follow-up

- Archive when the Backend task has merged and the Client tasks are done.
