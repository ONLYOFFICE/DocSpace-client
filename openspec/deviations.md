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
| C11 | room-role-permissions | Removing a member, or changing their role, in the room's Members panel shows `Common:AccessRightsChanged` before it looks at the answer, so a change the server holds back because it would remove the member's forms is announced as done while the confirmation asks about it. | `packages/client/src/pages/Home/InfoPanel/Body/views/Members/sub-components/User.tsx:144-151` | OPEN |

## Client vs server

| # | Where | Client | Server | Status |
|---|-------|--------|--------|--------|
| V1 | file-sharing | Shared with me offers `Common:RemoveFromList` to the owner and DocSpace admins as to anyone (`packages/client/src/store/contextOptionsStore/filesContextOptions.helpers.ts:1083-1087`; the same item for a room is closed to them at `:939-942`). | For a DocSpace admin outside a private room `removeSecurityInfo` revokes the access of every account and group on the entry, keeping only its owner's record (`../server/products/ASC.Files/Core/Core/FileStorageService.cs`, `RemoveSharesAsync`; `../server/openspec/specs/file-sharing/spec.md`, "Removing a share and removing an entry from Shared with me"). | OPEN |
| V2 | profile | A DocSpace admin whose account comes from LDAP is offered deleting their profile (`packages/client/src/pages/Profile/Section/Header/index.js:103-104`). | `sendInstructionsToDelete` answers 403 to an LDAP account (`../server/openspec/specs/people-and-groups/spec.md`, "Asking to delete one's own profile"). | OPEN |
| V3 | shared-links | The link settings panel of a Form filling room always selects Form filling, so saving a Read link with only a new password rewrites its access (`packages/shared/dialogs/EditLinkPanel/index.tsx:210-217`). | Keeps the access it is sent; server register CL3. | OPEN |
| V4 | room-types | The context menu of a Form filling room offers no Move to Archive, to its owner either (`packages/client/src/store/filesStore/contextOptions.helpers.ts:964-975`). | `PUT rooms/{id}/archive` by the owner answers 200 and archives the room; server register CL4. | OPEN |
| V5 | shared-links | The link settings panel of a Form filling room offers no download restriction (`packages/shared/dialogs/EditLinkPanel/index.tsx:728`). | Accepts `denyDownload=true` on that link and stores it; server register CL5. | OPEN |
| V6 | people-and-groups | A disabled guest is offered no Reassign data (`packages/client/src/store/contacts/UsersStore.ts:804-806`). | `POST people/reassign/start` for a disabled guest answers 200 and the job completes; server register CL6. | OPEN |
| V7 | webhooks-and-api-keys | Select all in the webhook history takes every loaded record and sends one retry request for them all (`packages/client/src/store/WebhooksStore.ts:596-598`). | `retryWebhooks` takes at most 100 identifiers; 101 answer 400 (`../server/openspec/specs/webhooks-and-api-keys/spec.md`). | OPEN |
| V8 | history-and-audit | The info panel offers the History tab for files and folders inside an AI project (`packages/client/src/helpers/info-panel/tabs.ts:201`). | Keeps no history for an AI project and the entries inside it (`../server/openspec/specs/history-and-audit/spec.md`, "An AI project has no history"). | OPEN |
| V9 | notifications | The SMTP settings offer an NTLM checkbox (`packages/client/src/pages/PortalSettings/categories/integration/SMTPSettings/sub-components/CustomSettings.js:173-180`). | Accepts and drops `useNtlm`; server register N6. | OPEN |
| V10 | oauth2-applications | The reset secret dialog says all consents and authorizations are revoked (`packages/client/public/locales/en/OAuth.json:68`). | `regenerateSecret` changes only the secret; tokens already issued keep working (`../server/openspec/specs/oauth2-applications/spec.md`, "Regenerating a client secret"). | OPEN |
| V11 | branding-and-licensing | Adding a theme stops at nine themes, a number fixed in the client (`packages/client/src/pages/PortalSettings/categories/common/appearance.js:231-235`). | The cap is the installation's `limit`, 0 meaning unlimited (`../server/openspec/specs/branding-and-licensing/spec.md`). | OPEN |
| V12 | file-operations | The delete dialog promises restoring from Trash for 30 days (`packages/client/public/locales/en/DeleteDialog.json:21-24`). | Trash clearing is each account's own setting, on or off with its own interval (`../server/openspec/specs/files-settings/spec.md`, "Trash auto-clearing"). | OPEN |
| V13 | file-operations | Restoring from Trash offers a Form filling room as the destination for any file: only copying and moving check for PDF forms (`packages/client/src/components/FilesSelector/index.tsx:259-261`). | A Form filling room accepts only PDF forms (`../server/openspec/specs/file-operations/spec.md`). | OPEN |
| V14 | plugins | With Developer Tools limited for users, the plugins page is closed to a User and a Room admin while their personal plugins keep loading (`packages/shared/routes/Route.private.tsx:395-397`). | The open server change `personal-web-plugins` lets them switch off and delete their own plugins. | OPEN (product decision) |
| V15 | billing | A DocSpace admin who is not the payer cannot change the plan once a card is linked (`packages/client/__tests__/tariff-plan-states.spec.ts:962`; the guard lives in the `@onlyoffice/apps-ui-kit` billing module). | `updateWalletPayment` is open to any DocSpace admin (`../server/openspec/specs/billing/spec.md`, "Buying wallet services"). | OPEN (product decision) |
| V16 | metadata | Metadata and the metadata filter are hidden in Trash (`packages/shared/utils/metadata.ts:52-56`). | An entry in Trash keeps its metadata and the filter finds it there (`../server/openspec/specs/metadata/spec.md`, "Metadata through deletion, Trash and restore"). | OPEN (product decision) |
| V17 | data-import | Only the Nextcloud wizard has the step that adds e-mail addresses (`packages/client/src/pages/PortalSettings/categories/data-import/NextcloudWorkspace/Stepper/index.tsx:80`). | A Google Takeout also yields users without an e-mail (`../server/openspec/specs/data-import/spec.md`, scenario "User without e-mail"). | OPEN |
| V18 | access-settings | Two-factor authentication does not offer By SMS (`packages/client/src/pages/PortalSettings/categories/security/access-portal/tfa.js:278`). | Takes `type` Sms where an SMS provider is configured (`../server/openspec/specs/access-settings/spec.md`, "Changing the two-factor policy"). | NOT A DEFECT |
| V19 | data-import | The import step says the Common room of imported common files will be open to Full admins only (`packages/client/public/locales/en/Settings.json:71`, `Settings:CommonFilesDescription`). | `importCommonFiles` copies them into a new Public room owned by the caller (`../server/openspec/specs/data-import/spec.md`, "Importing common and project files of a Workspace portal"). | OPEN |
| V20 | branding-and-licensing | Restore stays enabled while any logo slot is reported as not default (`packages/client/src/store/portal-settings/BrandingStore.tsx:138-141`). | Restoring the built-in logos marks only the seven original slots as default; the spreadsheet, presentation, PDF and diagram editor slots, once saved, keep `default: false` after it (`../server/web/ASC.Web.Core/WhiteLabel/TenantWhiteLabelSettings.cs`, `RestoreDefaultLogos`; server register L3). | OPEN |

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
