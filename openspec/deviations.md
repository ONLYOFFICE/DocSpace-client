# Known deviations of the web client

The specifications in `specs/` describe the web client as it behaves today. This file keeps what was
deliberately left out of them: behaviour that looks like a client defect rather than a design decision,
places where the client and the server disagree, and places where the client and the product matrix
(`.claude/rules/access-matrix.md`, `.claude/rules/dashboard-matrix.md`) disagree. Each row names the
specification it would belong to; the evidence stays in that specification's `verification.md`.

The server keeps its own register in `../server/openspec/deviations.md`; its section "Web client vs server"
is not repeated here, only referenced from the rows below that it already covers.

Status: **OPEN**, **OPEN (product decision)** when which side is wrong is not settled, **FIXED** with the
commit, **REFUTED**, **NOT A DEFECT** for behaviour recorded so nobody files it.

Defects that bypass access, leak data or secrets, or let a caller act for another account or portal are not
listed here: they are tracked privately until a released version fixes them.

## Suspected client defects (not written into the specs)

| # | Where | What the client does | Evidence | Status |
|---|-------|----------------------|----------|--------|
| C1 | shared-links | The copy-link quick button of a file, folder or room copies its primary link without checking whether it expired; the link row and the context menu item refuse an expired link with an error. | `packages/client/src/HOCs/withQuickButtons.js:105-134` against `actions.helpers.tsx:751-754` | OPEN |
| C3 | file-operations | After an upload finishes, the progress counters are reset on a timer; an upload started inside that window loses its percent, size and uploaded count, while its files stay queued. | `packages/client/src/store/uploadDataStore/__tests__/UploadDataStore.finish.test.ts:229` (pinned as a known race) | OPEN |
| C4 | quotas | Once any bar has been closed in the browser, the two combined bars (rooms and storage near or at the limit) are shown only if they were themselves closed before, and stay hidden otherwise: their check is the opposite of every other bar's. | `packages/client/src/components/MainBar/Bar.js:292-297` against `:285-291` | OPEN |
| C5 | quotas | A type change or a status change that fails for any reason is reported as the paid users limit (`Common:QuotaPaidUserLimitError`), whatever the server answered. | `packages/client/src/components/GlobalEvents/ChangeUserTypeEvent.tsx:112-120`; `packages/client/src/components/dialogs/ChangeUserStatusDialog/index.tsx:108-120` | OPEN |

## Client vs server

| # | Where | Client | Server | Status |
|---|-------|--------|--------|--------|
| V1 | file-sharing | Shared with me offers `Common:RemoveFromList` to the owner and DocSpace admins as to anyone (`packages/client/src/store/contextOptionsStore/filesContextOptions.helpers.ts:1083-1087`; the same item for a room is closed to them at `:939-942`). | For a DocSpace admin outside a private room `removeSecurityInfo` revokes the access of every account and group on the entry, keeping only its owner's record (`../server/products/ASC.Files/Core/Core/FileStorageService.cs`, `RemoveSharesAsync`; `../server/openspec/specs/file-sharing/spec.md`, "Removing a share and removing an entry from Shared with me"). | OPEN |
| V2 | profile | A DocSpace admin whose account comes from LDAP is offered deleting their profile (`packages/client/src/pages/Profile/Section/Header/index.js:103-104`). | `sendInstructionsToDelete` answers 403 to an LDAP account (`../server/openspec/specs/people-and-groups/spec.md`, "Asking to delete one's own profile"). | OPEN |
| V3 | shared-links | The link settings panel of a Form filling room always selects Form filling, so saving a Read link with only a new password rewrites its access (`packages/shared/dialogs/EditLinkPanel/index.tsx:210-217`). | Keeps the access it is sent; server register CL3. | OPEN |
| V4 | room-types | The context menu of a Form filling room offers no Move to Archive, to its owner either (`packages/client/src/store/filesStore/contextOptions.helpers.ts:964-975`). | `PUT rooms/{id}/archive` by the owner answers 200 and archives the room; server register CL4. | OPEN |
| V5 | shared-links | The link settings panel of a Form filling room offers no download restriction (`packages/shared/dialogs/EditLinkPanel/index.tsx:728`). | Accepts `denyDownload=true` on that link and stores it; server register CL5. | OPEN |
| V6 | people-and-groups | A disabled guest is offered no Reassign data (`packages/client/src/store/contacts/UsersStore.ts:804-806`). | `POST people/reassign/start` for a disabled guest answers 200 and the job completes; server register CL6. | OPEN |

## Client vs product matrix (specs follow the client)

| # | Where | Matrix | Client | Status |
|---|-------|--------|--------|--------|

## Closed

| # | Where | What | Status |
|---|-------|------|--------|
| C2 | shared-links | A link for anyone keeps the "Blocked by admin" label and the reduced actions menu while the administrator allows existing links; only copying is unaffected (`external-sharing-share-panel.spec.ts:297-333`). | NOT A DEFECT (design decision) |
| C6 | access-settings | Brute force protection marked an empty or zero blocking time but still saved it, and the server refused it (`bruteForceProtection.js`). | FIXED (`4fcc1589394`) |
| C7 | access-settings | A brute force protection save the server refused left the fields disabled until the page was reopened (`bruteForceProtection.js`). | FIXED (`4fcc1589394`) |
| C8 | access-settings | With group membership on, LDAP marked the empty group fields but still saved, and the server's check failed on the group DN (`LdapFormStore.ts`). | FIXED (`deebcade699`) |
| C9 | access-settings | Invitation settings and the administrator message reported a save as successful before the server answered, whatever it answered (`invitationSettings.tsx`, `adminMessage.js`). | FIXED (`deebcade699`) |
| C10 | access-settings | On the desktop Access portal page six sections shared one radio group name, so only one choice across them showed marked (`tfa.js`, `trustedMail.js`, `devToolsAccess.tsx`, `ipSecurity.js`, `adminMessage.js`, `sessionLifetime.js`). | FIXED (`deebcade699`) |
