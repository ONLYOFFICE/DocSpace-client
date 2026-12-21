# template-gallery — verification

> Rewritten 2026-12-15 on `feature/template-gallery-iframe` (base `release/v4.1.0` at `59e1e5491e9`) for the change
> `template-gallery-iframe`, whose requirements reach `spec.md` when it is archived. The E2E rows were run locally
> (functional, no screenshots); the unit rows ran green on that branch.
> The catalog is an external page in a frame; its address and the availability check come from the portal server.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
client E2E paths omit `packages/client/__tests__/`. Shorthands: `tg` = `template-gallery.spec.ts`,
`tgu` = `packages/client/src/components/TemplateGallery/__tests__/TemplateGallery.test.tsx`,
`cf` = `packages/client/src/components/TemplateGallery/hooks/__tests__/useCatalogFrame.test.tsx`,
`cm` = `packages/client/src/components/TemplateGallery/utils/__tests__/catalogMessage.test.ts`,
`cos` = `packages/client/src/store/contextOptionsStore/__tests__/`.

Status: **E2E-CONFIRMED** (a Playwright test asserts it), **UNIT-CONFIRMED** (a Vitest test asserts it),
**CODE-ONLY** (read from the code, no test), **SERVER-SPEC** (a server fact read in the server source).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **Opening the gallery** | | |
| The catalog of the gallery address in the user's language | `tg:125`; `tgu:121` | E2E-CONFIRMED |
| Opened from the main button and the create menu; the Forms section and form room flags | `cos/ContextOptionsStore.actions3.test.ts:190, 208`; `packages/client/src/store/__tests__/OformsStore.test.ts:24, 28` | UNIT-CONFIRMED |
| Scenario: Forms section | `tg:202`; `tgu:147` | E2E-CONFIRMED |
| Scenario: No gallery configured | `packages/client/src/pages/Home/Hooks/__tests__/useQuickActions.test.tsx:150` | UNIT-CONFIRMED |
| **Creating from a template** | | |
| Scenario: Template in a folder — name dialog, then the editor with the file address of the pick | `tg:139`; `tgu:156`; `cos/ContextOptionsStore.actions5.test.ts:61` | E2E-CONFIRMED |
| Scenario: Template in the Forms section — the form space dialog, nothing created | `tg:210`; `tgu:169`; `cos/ContextOptionsStore.actions5.test.ts:77` | E2E-CONFIRMED |
| Scenario: Portal inside ONLYOFFICE Desktop — the client names itself the catalog's host (`host=docspace`) | `tg:125`; `tgu:121` | E2E-CONFIRMED |
| Desktop gives every frame `AscDesktopEditor.openTemplate`; under `?host=` the catalog sets no Desktop mode and posts the pick | `desktop-sdk` `ae6cf2a` `ChromiumBasedEditors/lib/src/cefwrapper/client_renderer_wrapper.cpp` [OnContextCreated], `ChromiumBasedEditors/lib/src/cefview.cpp` [open_template]; the catalog patch (`index.html`, `src/bridge.ts`) | CODE-ONLY |
| The form is created in the new room from the file address of the pick | `packages/client/src/store/__tests__/CreateEditRoomStore.formTemplate.test.ts:77` | UNIT-CONFIRMED |
| The server copies the template file at `formUrl`, under its trusted template address | `../server/openspec/specs/file-operations/spec.md`, "Creating a blank file by title"; `products/ASC.Files/Core/Core/FileStorageService.cs` [CreateNewFileAsync] | SERVER-SPEC |
| **Gallery in an empty form room** | | |
| Scenario: Empty form room — after the uploads in the room and in its folders, opening the gallery for that folder | `packages/client/src/components/EmptyContainer/sub-components/EmptyViewContainer/__tests__/EmptyViewContainer.helpers.test.tsx:185`; `cos/ContextOptionsStore.actions3.test.ts:190`; `packages/client/src/store/__tests__/OformsStore.test.ts:24` | UNIT-CONFIRMED |
| Scenario: No gallery configured in a form room | `packages/client/src/components/EmptyContainer/sub-components/EmptyViewContainer/__tests__/EmptyViewContainer.helpers.test.tsx:204` | UNIT-CONFIRMED |
| **PDF templates only for forms** | | |
| Scenario: Spreadsheet in the Forms section | `tg:221`; `tgu:178` | E2E-CONFIRMED |
| **Keys around the catalog** | | |
| Scenario: Esc outside the catalog | `tg:180`; `tgu:189` | E2E-CONFIRMED |
| Scenario: Esc inside the catalog — keys pressed in a cross-origin frame never reach the client's listener; a pending pick keeps Esc for its dialog | `tgu:199`; `packages/client/src/components/TemplateGallery/index.tsx` | CODE-ONLY |
| The files list hotkeys stay blocked behind the gallery by its backdrop | `packages/shared/utils/checkDialogsOpen.ts` | CODE-ONLY |
| **Catalog availability** | | |
| Scenario: Gallery the server cannot reach | `tg:236`; `cf:98` | E2E-CONFIRMED |
| Scenario: Catalog that does not load — counted from the opening, a check that never answers included | `tg:257`; `cf:124, 135` | E2E-CONFIRMED |
| A failed check loads the catalog; ready cancels the timeout | `cf:107, 157` | UNIT-CONFIRMED |
| The check answers whether the gallery's list answers the server | `products/ASC.Files/Server/Api/TemplateGalleryController.cs` [GetTemplateGalleryAvailable] | SERVER-SPEC |
| **Messages of the catalog** | | |
| Scenario: Message from another origin | `tg:164`; `cf:190`; `cm:122, 132` | E2E-CONFIRMED |
| Unknown types and incomplete picks are dropped | `cm:142` and the table of `cm` after it | UNIT-CONFIRMED |
| Scenario: Catalog sandbox — scripts, its own origin, tabs out of the sandbox and downloads allowed, no navigation of the portal page | `tgu:130`; `packages/client/src/components/TemplateGallery/index.tsx` | UNIT-CONFIRMED (the attribute) / CODE-ONLY (what the browser blocks with it) |
| **Theme of the catalog** | | |
| Scenario: Dark theme — the catalog page draws itself and gets no theme from the client; a screenshot of the test's stub frame would not show the real catalog | `packages/client/src/components/TemplateGallery/index.tsx` | CODE-ONLY |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| The catalog's own search, tabs, filters and template card | Belong to the templates site, not the client | `oforms.onlyoffice.com` |
| A pick in a running ONLYOFFICE Desktop build | Read in Desktop's source only; checked on a build before release | `openspec/changes/template-gallery-iframe/design.md`, Risks |
