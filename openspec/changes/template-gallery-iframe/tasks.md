# Tasks

## 1. Message contract and store

- [x] 1.1 Add a catalog-message parser next to the gallery (origin of `formGallery.domain` and the frame's
  `contentWindow` both required; `ready`; `openTemplate` with a positive integer `id`, `ext` in
  `docx|xlsx|pptx|pdf`, a non-empty `name`, title = `name` without `.<ext>`; everything else dropped), with a unit
  test covering a foreign origin, a foreign source, a missing `id`/`ext`, an unknown type and a valid pick; verify
  with `cd packages/client && pnpm exec vitest run src/components/TemplateGallery`.
- [x] 1.2 Slim `OformsStore` to visibility, `createRoomFromTemplate`,
  `isFormsOnlyGallery`, the picked template `{id, title, ext}` and `formTemplateForNewRoom` (design decision 3);
  drop the list, filter, taxonomy, locale and submit state; rewrite `src/store/__tests__/OformsStore.test.ts` for
  what is left (forms-only flag, closing clears `createRoomFromTemplate`); verify with
  `cd packages/client && pnpm exec vitest run src/store/__tests__/OformsStore.test.ts`.

## 2. Gallery dialog with the catalog frame

- [x] 2.1 Rewrite `components/TemplateGallery/index.tsx` around an iframe of `formGallery.domain` with
  `?locale=<i18n language>` and `&type=pdf` when `isFormsOnlyGallery` (design decisions 1 and 4), keeping the
  header, close button, backdrop, mobile layout and the files-list hotkey block; Esc closes it from outside the
  frame; verify with a unit test of the built URL and of Esc in
  `packages/client/src/components/TemplateGallery/__tests__/`.
- [x] 2.2 Run `getTemplateGalleryAvailable` before mounting the frame and keep `ErrorView`: explicit `false` →
  `FormGallery:ErrorViewDescription`; no `ready` within 15 s → `FormGallery:ErrorViewDescriptionNetworkError`
  (design decision 5); verify with fake-timer unit tests for both screens and for `ready` cancelling the timeout.
- [x] 2.3 Wire the parsed `openTemplate` to the store pick and `onCreateTemplate`; in a forms-only gallery a
  non-PDF `ext` shows a toast with the new key `FormGallery:OnlyPdfFormTemplates` and keeps the gallery open;
  verify with unit tests for a folder pick, a Forms-section PDF pick and a Forms-section spreadsheet pick.
- [x] 2.4 Add `FormGallery:OnlyPdfFormTemplates` to the `en` locale only, run the `translate-comments` skill for its
  `.meta` comment (ask before translating it into other languages), and verify with
  `cd common/tests && npx vitest run test/locales.test.js`.
- [x] 2.5 Add `&host=docspace` to every catalog `src` (design decision 1, DocSpace inside Desktop) and add `host`
  handling to the local catalog patch (`index.html` sets no Desktop mode under `?host=`, `bridge.ts` opens natively
  only in Desktop mode); verify with the URL assertions of `TemplateGallery.test.tsx` and of
  `template-gallery.spec.ts` "Opening the gallery".

## 3. Create flow on the new pick

- [x] 3.1 Read `{id, title, ext}` in `onCreateTemplateImpl`, `onCreateRoomFromTemplateImpl` (`actions.helpers.tsx`),
  `CreateEvent.js` (`createFile(..., formId)` and the `/doceditor/create?formId=` URL) and
  `CreateEditRoomStore.createFormFromTemplate`; update `ContextOptionsStore.actions3/5/7.test.ts`,
  `testHarness.ts`, `CreateEvent.test.tsx` and `CreateEditRoomStore.formTemplate.test.ts`; verify with
  `cd packages/client && pnpm exec vitest run src/store/contextOptionsStore src/components/GlobalEvents src/store/__tests__/CreateEditRoomStore.formTemplate.test.ts`.
- [x] 3.2 Keep the entry points (`onShowTemplateGallery` from the main button, the create menu, `useQuickActions`
  and the Forms empty screen) and hide them when `formGallery.domain` is empty; update `useQuickActions.test.tsx`;
  verify with `cd packages/client && pnpm exec vitest run src/pages/Home/Hooks`.

## 4. Remove the old gallery UI

- [x] 4.1 Delete the TemplateGallery Filter, Tiles, TilesContainer, InfiniteGrid, InfoPanel, hooks and utils with
  their tests, the info panel Gallery view and the `isGallery` branches of its Header and Body (keep
  `NoGalleryItem` for room templates), `getFormGalleryContextOptions`, `onShowOformTemplateInfo`,
  `onSuggestOformChanges`, the `oformsFilter` injection of `Article/MainButton` and the `gallerySelected` branch of
  `pages/Home/Hooks/useFiles.ts`; verify that `pnpm exec vitest run` in `packages/client` passes and that nothing
  imports the deleted paths (`rg "TemplateGallery/(Filter|Tiles|InfoPanel)|views/Gallery" packages`).
- [x] 4.2 Delete "Submit to gallery": the `SubmitToFormGallery` dialog and its export, `submitToGalleryDialogVisible`,
  `canSubmitToFormGallery`, `onClickSubmitToFormGallery` and the `submit-to-gallery` entry of
  `filesStore/contextOptions.helpers.ts`; update `FilesStore.contextOptions.test.ts` and its snapshot with
  `cd packages/client && pnpm exec vitest run src/store/filesStore -u`, checking in `git diff` that only the
  `submit-to-gallery` entry left it.
- [x] 4.3 Delete `packages/shared/api/oforms` (with `index.test.ts`) and `packages/shared/__mocks__/handlers/oforms`,
  unregister them from `packages/shared/api/index.ts` and the handlers index; keep `getTemplateGalleryAvailable`
  and `createFile`; verify with `cd packages/shared && pnpm exec vitest run api`.
- [x] 4.4 Find the locale keys only the deleted code used (`FormGallery:*` but `ErrorViewHeader`,
  `ErrorViewDescription`, `ErrorViewDescriptionNetworkError`, `OnlyPdfFormTemplates`; `Common:SubmitToTemplateGallery`;
  others the grep finds) and delete each from every language and its `.meta`; verify with
  `cd common/tests && npx vitest run test/locales.test.js` and the lefthook suites (`npm --prefix ./common/tests run test:lefthook`).

## 5. E2E

- [x] 5.1 Add `packages/client/__tests__/template-gallery.spec.ts`: settings mock with a `formGallery.domain`, a
  `page.route` stub page at that address that posts `ready` and `openTemplate`, and cases for a folder pick (name
  dialog, `createFile` with `formId`), a Forms-section PDF pick (form space dialog, no file created), a
  Forms-section spreadsheet pick (toast), a message from another origin (ignored), an availability `false` (error
  screen), no `ready` (network error screen) and Esc outside the frame; verify with
  `cd packages/client && pnpm exec playwright test __tests__/template-gallery.spec.ts` in Docker.
- [x] 5.2 Delete `forms-template-gallery.spec.ts`, `template-gallery-filter.spec.ts` and
  `template-gallery-hotkeys.spec.ts` with their screenshots, and verify `pnpm test:e2e:docker:start` lists none of
  them.

## 6. Specs

- [x] 6.1 Rewrite the rows of `openspec/specs/template-gallery/verification.md` for every modified, added and
  removed requirement of this change, citing the tests of groups 1–5 (`Theme of the catalog` as CODE-ONLY: a
  screenshot cannot see inside a cross-origin frame's palette with certainty; `Creating from a template` server
  side as SERVER-SPEC `../server/openspec/specs/file-operations` "Creating a blank file by title",
  `FileStorageService.cs` [CreateNewFileAsync]); verify with
  `node .claude/scripts/openspec/coverage.mjs stale` reporting no stale rows for this capability.
- [x] 6.2 Drop "the template gallery panel (`template-gallery`)" from the Purpose of `openspec/specs/info-panel/spec.md`
  and the "Submitting a form to the template gallery" row of `openspec/specs/form-filling-workflow/verification.md`;
  verify with `pnpm test:openspec`.

## 7. buildtools (only if `../buildtools` is checked out)

- [x] 7.1 In the buildtools repository, on its own branch, add `"frame": ["templates.onlyoffice.com"]` to
  `csp.oform` of `config/appsettings.json` (without the locally staged secrets of that file), and verify on a local
  portal that the response's `Content-Security-Policy` lists the host under `frame-src` and the gallery frame loads.
  Done on buildtools `feature/template-gallery-iframe`; the dev nginx sends no CSP for portal pages, so the header
  check moved to the follow-up below.

## 8. Integration

- [x] 8.1 Run the pre-push gate without pushing (`pnpm test:pre-push`) and verify it is green.
- [x] 8.2 Run `npx -y @fission-ai/openspec@2.3.0 validate --all --strict` and verify it passes.

## 9. Review fixes

- [x] 9.1 Count the 15 s catalog timeout from the opening, the availability check included, and keep a late check
  answer from bringing the loader back; verify with
  `cd packages/client && pnpm exec vitest run src/components/TemplateGallery`.
- [x] 9.2 Describe the folder of a pick as the current one at the pick in design decision 3 and task 1.2.
- [x] 9.3 Drop `option_submit-to-gallery` from `encrypted-file-ui.spec.ts`, which no code builds any more.
- [x] 9.4 Delete the theme tokens only the removed gallery UI used from `packages/shared/styles/theme.scss`; verify
  that `git grep` finds no `var(--<token>` left for any of them.
- [x] 9.5 Refresh the `.meta` comments that still describe the removed gallery code with the `translate-comments`
  skill.
- [x] 9.6 Translate `FormGallery:OnlyPdfFormTemplates` into every language with the `translate-key` skill and verify
  with `cd common/tests && npx vitest run test/locales.test.js`.

## 10. The file address in place of the catalog id

- [x] 10.1 Read `openTemplate` as `url` and `name` (the format from the file name of the address, an `ext` the
  message also carries checked against it) and keep the pick as `{url, title, ext}`; verify with
  `cd packages/client && pnpm exec vitest run src/components/TemplateGallery`.
- [x] 10.2 Send `formUrl` in place of `formId`: `createFile` in `packages/shared/api/files`, `FilesStore.createFile`,
  `CreateEvent.js` (`createFile` and the `/doceditor/create?formUrl=` address), the doceditor `create` page and its
  `createFile`, `CreateEditRoomStore.createFormFromTemplate`, and the `createFile` method of the frame SDK
  (`useSDK.js`, `useDocsFrameBridge.ts`); verify with
  `cd packages/client && pnpm exec vitest run src/store/__tests__/OformsStore.test.ts src/store/__tests__/CreateEditRoomStore.formTemplate.test.ts src/store/contextOptionsStore/__tests__/ContextOptionsStore.actions5.test.ts src/components/GlobalEvents`
  and `cd packages/client && pnpm exec playwright test __tests__/template-gallery.spec.ts`.

## 11. Fixes of the review of the four branches (2026-12-21)

- [x] 11.1 Remove `separator-SubmitToGallery`, which outlived its menu item and still showed by the
  `SubmitToFormGallery` right, from the file menu model and the option lists; verify with
  `cd packages/client && pnpm exec vitest run src/store/filesStore src/store/contextOptionsStore`, the snapshot of
  `FilesStore.contextOptions` losing only that key.
- [x] 11.2 Sandbox the catalog frame (`allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox
  allow-downloads`: what the catalog uses, its storage, new tabs and downloads, without navigating the portal); verify
  with `TemplateGallery.test.tsx` "keeps the catalog from navigating the portal" and
  `cd packages/client && pnpm exec playwright test __tests__/template-gallery.spec.ts`.
- [x] 11.3 Hand the `formId` of an older Embed SDK to the server from the frame SDK's `createFile` (`useSDK.js`,
  `useDocsFrameBridge.ts`, `FilesStore.createFile`, `createFile` of `packages/shared/api/files`), which now refuses
  it with 400; verify with `useSDK.createInPrivateRoom.test.ts` "hands the gallery address and an older SDK's form id
  to the server".

## 12. The gallery in the empty view of a form room

- [x] 12.1 Offer `Common:FromTemplateGallery` with the new key `EmptyView:FormFromGalleryOptionDescription` (`en`
  only) in the empty view of a form room and of its folders, after the uploads, when a gallery address is set; it
  opens the gallery for the current folder; verify with
  `cd packages/client && pnpm exec vitest run src/components/EmptyContainer`.

## 13. PDF templates alone in the catalog

- [x] 13.1 Replace `&type=pdf` with `&only=pdf` when `isFormsOnlyGallery`, so the catalog shows no other file type;
  verify with `TemplateGallery.test.tsx` "Forms section" and
  `cd packages/client && pnpm exec playwright test __tests__/template-gallery.spec.ts`.

## Workflow follow-up

- Release the catalog's `only` parameter (oforms `develop`) to `templates.onlyoffice.com` before this change ships.
- Deliver the catalog patch (no Desktop mode under `?host=`) to the templates team; the `id` and `ext` of the first
  patch are no longer needed.
- Ship with the server change `template-gallery-file-url` and the buildtools `files:oform:trustedUrl`; rename the
  `formId` argument of `createFile` in the Embed SDK (`docspace-sdk-js`) and its documentation to `formUrl`.
- On a portal that serves the CSP header (Docker or a stand) with the buildtools branch, check that
  `templates.onlyoffice.com` is under `frame-src` and the gallery frame loads. Checked without nginx on a local
  portal (2026-12-17): `GET api/2.0/security/csp` lists the host under `frame-src`; that directive, applied to the
  page, lets the frame load and post `ready`, and without the host the frame is blocked and the network error screen
  shows. The header nginx sends is still to be seen.
- Check DocSpace opened inside ONLYOFFICE Desktop: a pick must create the file in the portal, not open a Desktop tab.
- Archive the change after review; the archive replaces the template-gallery requirements in the main spec.
