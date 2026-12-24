# Store typing tech-debt

Extracted from the `.js → .ts` MobX store migration (formerly inline
`// FABLE5-REVIEW:` comments). Two kinds of follow-up:

- **Redundant cast** — the endpoint has a real return type since `shared/api`
  moved to `@onlyoffice/docspace-api-sdk`, the store still casts. Drop the cast.
- **Untyped `shared/api`** — the store casts the response because the shared API
  function returns `Promise<unknown>`. Fix at the source: pass a real type to
  `call<T>()` in `packages/shared/api/...`, then drop the cast in the store.
- **Dead code** — a field/method with no consumers in the repo, or that would
  throw if ever called (dependency never assigned). Candidate for removal.

Line numbers are approximate (as of extraction) — grep the symbol to relocate.

## Redundant casts (the endpoint is typed)

### `filesActionsStore/`
- `enableCustomFilter` — returns `TFile`. (helpers.ts ~108)
- `api.rooms.pinRoom` / `unpinRoom` — return `TRoom`. (helpers.ts ~163)
- `startEmptyPersonal` / `getEmptyPersonalProgress` — return a single `TTaskProgress`, still force-cast. (delete.helpers.ts ~376 and ~398)
- `finalizeVersion` — returns `TFile[]`. (selection.helpers.ts ~607)
- `deleteFile` / `deleteFolder` — called with the id only through a cast; `deleteAfter` and `immediately` are required arguments. (delete.helpers.ts ~577 and ~653)

### `uploadDataStore/`
- `checkIsFileExist` — returns `string[]`. (start.helpers.ts ~469)

### `DialogsStore.ts`
- `saveThirdParty` — returns `TFolder`, the response is still held as `unknown`.

### `SettingsSetupStore.ts`
- `api.people.getListAdmins` — returns `TGetUserList`. (~521, ~539)

### Smaller stores
- `BackupStore.ts` — `getBackupProgress` returns `TBackupProgress`. (~707)
- `VersionHistoryStore.ts` — `api.files.markAsVersion` returns `TFile[]`. (~241)
- `SsoFormStore.ts` — `resetSsoForm` returns `TGetSsoSettings`. (~529)
- `StorageManagement.ts` — `checkRecalculateQuota` returns `boolean`. (~169, ~318)
- `CommonStore.ts` — `getGreetingSettingsIsDefault` returns `boolean` (~157), `getDeepLinkSettings` returns `{ handlingMode }` (~296).

## Untyped `shared/api` (cast at call site)

### `filesActionsStore/`
- `muteRoomNotification`. (rooms.helpers.ts ~179)

### `uploadDataStore/`
- `getFileConversationProgress` — `TConversionProgress` reverse-engineered from usage. (helpers.ts ~154)
- `uploadChunkParallel` / `uploadChunkSequential` / `finalizeUploadSession` — `TChunkUploadResponse` guessed from usage. (chunkUpload.helpers.ts ~409, ~519, ~570)

### `DialogsStore.ts`
- `getRoomCovers` / `getRoomGroups` / `api.rooms.getGroupById`. (~1428, ~1527)

### `SettingsSetupStore.ts`
- `getSMTPSettings` / `resetSMTPSettings`. (~359, ~383)
- `getLoginHistory` / `getAuditTrail`. (~609, ~624)
- `getLifetimeAuditSettings` / `setLifetimeAuditSettings` — payload mismatches `TCookieSettings`. (~574, ~586)
- `getAllActiveSessions` / `removeAllActiveSessions`. (~801, ~805)
- `getConsumersList`. (~704, ~723)

### Smaller stores
- `PublicRoomStore.ts` — `api.rooms.getExternalLinks`, cast to `Promise<TFileLink[]>`. (~208)
- `FilesSettingsStore.ts` — `api.rooms.hideConfirmRoomLifetime`, cast to `Promise<boolean>`. (~879)
- `SsoFormStore.ts` — `loadXmlMetadata` / `uploadXmlMetadata` / `validateCerts` / `generateCerts` are raw axios calls to `/sso/*`, outside the SDK. (~392, ~413, ~430, ~442)
- `StorageManagement.ts` — `getQuotaSettings` (local `TQuotaSettings` covers only `lastRecalculateDate`). (~183)
- `LdapFormStore.ts` — LDAP endpoints (`getLdapSettings`, `getLdapDefaultSettings`, `getLdapStatus`, `syncLdap`, `saveLdapSettings`, `getCronLdap`, `saveCronLdap`), missing from the SDK; move local types to `shared/api/settings/types.ts` once typed.
- `WebhooksStore.ts` — webhook API; `TWebhook` shapes inferred from server responses. (~211, ~407)
- `AvatarEditorDialogStore.ts` — `api.rooms.uploadRoomLogo`. (~118)

## Dead code (removal candidates)

- `FilesStore.ts` — `currentQuotaStore` field never assigned (quota goes through `this.authStore.currentQuotaStore`). (~228)
- `FilesStore.ts` — `declare fileActionStore` never assigned; `onCreateAddTempItem` would throw if called. (~371)
- `SelectionStore.ts` — `peopleStore` never assigned; `selectAll` / `selectByStatus` would throw and have no callers. (~49)
- `AccessRightsStore.ts` — `treeFoldersStore` never assigned or read (stays `null`). (~85)
- `TreeFoldersStore.ts` — `expandedPanelKeys` has no consumers outside this store. (~75)
- `FilesSettingsStore.ts` — `setStoreForceSave` / `setForceSave` call `api.files.storeForceSave` / `forceSave`, which do not exist in `shared/api`; no consumers, would throw. (~78)
- `FilesSettingsStore.ts` — `expandedSetting` / `setExpandSettingsTree` have no consumers outside this store. (~104)
- `SettingsSetupStore.ts` — `setOptions` has no callers; option shape unknowable. (~155)
- `SettingsSetupStore.ts` — `setAddUsers` / `setRemoveAdmins` have no callers. (~193)
- `BackupStore.ts` — `backupStorage` never read or written. (~114)
- `BackupStore.ts` — `timerId` never assigned; stays `null` forever. (~174)
- `BackupStore.ts` — `connectedAccount` never read or written. (~204)
