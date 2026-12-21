# Proposal

## Why

The Template gallery of the web client is its own UI (tabs, search, filter panel, tiles, details panel) over the
Strapi contract of the old templates CMS. That CMS is gone: the templates site (`templates.onlyoffice.com`, repository
`oforms.onlyoffice.com`) is now one static build, released, whose catalog is synced from a DocSpace room into a
bucket, and whose Lambda only emulates the Strapi v5 routes for installed clients. ONLYOFFICE Desktop already shows
that same catalog page in an iframe. Keeping a second catalog UI in DocSpace means keeping a filter and a taxonomy
over an emulated API that no longer has an owner, and every catalog feature has to be built twice.

## What Changes

- **BREAKING** The Template gallery dialog SHALL show the catalog page of the templates site in an iframe instead of
  the client's own tabs, search, filter panel and tiles. Its address is the gallery address the portal settings
  already give (`formGallery.domain`); the page language is the portal culture (`?locale=`), and opened from the
  Forms section it opens on the PDF tab (`?type=pdf`). The client names itself as the frame's host
  (`?host=docspace`), so a portal opened inside ONLYOFFICE Desktop gets the pick as a message, not as a Desktop tab.
- Picking a template in the frame (`openTemplate` message with the template file's `url` and `name`) SHALL go
  through the existing create flow: the name dialog and `createFile` with `formUrl` in a folder, or the form space
  dialog from the Forms section, which creates the form only after the room exists.
- **BREAKING** The client's own search and filter by language, purpose and category are removed; the frame has its
  own search, type tabs, purpose and category filters and catalog language switch.
- **BREAKING** The template details panel (info panel Gallery view, `FormGallery:TemplateInfo`,
  `FormGallery:SuggestChanges`) is removed; the frame shows its own template card.
- **BREAKING** "Submit to gallery" is removed: the button in the gallery header, the `SubmitToFormGallery` dialog and
  the `submit-to-gallery` entry of a file's context menu. The templates site no longer accepts submissions (its
  `/api/upload` answers a constant reply).
- The gallery keeps the server availability check (`GET api/2.0/files/templateGallery/available`) and its error
  screens; a frame that never reports `ready` is shown as the network error screen.
- Removed with the UI: most of `OformsStore`, `packages/shared/api/oforms`, the `oforms` MSW handlers, the gallery
  E2E specs and unit tests, and the locale keys only the removed UI used.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `template-gallery`: found by the UI area (TemplateGallery component, `Common:TemplateGallery`,
  `Common:SubmitToTemplateGallery`, `FormGallery:*`) and the operations `createFile` (`formUrl`) and
  `GET templateGallery/available`. Opening and creating from a template change; filtering, template details,
  submitting, the keyboard and the loading requirements are removed; the keys around the catalog, its
  availability, its messages, its theme and the PDF-only rule for forms get requirements of their own.

Touched by name only, no requirement change: `info-panel` names "the template gallery panel" in its Purpose, which
goes with the Gallery view (its "Nothing selected" text `InfoPanel:GalleryEmptyScreenText` stays: room templates
show it too); `keyboard-and-hotkeys` and `form-filling-workflow` name `template-gallery` as the owner of the gallery
in their Out of scope lines, which stays true.
`private-rooms/file-operations` lists `submit-to-gallery` among the entries an encrypted file SHALL NOT show; with
the entry gone the requirement still holds and is left to the private-rooms workflow.

## Breaks current behaviour

- **Opening the gallery** (modified): every user who can open the gallery sees the templates site's catalog page
  instead of DocSpace tiles. The look follows the site, not the portal theme: the frame is always light, and the
  portal's accent colour does not reach it.
- **Filtering templates** (removed): the chips, the Clear all button and the filter panel are gone; filtering is the
  frame's own. Users relying on a portal-side language filter now use the frame's language button, which offers the
  nine catalog languages only.
- **Template details** (removed): no details panel and no "Suggest changes" link; the frame's template card replaces
  them.
- **Keyboard in the gallery** (removed, replaced by "Keys around the catalog"): arrows, Home, End, Enter and `i` are
  the frame's own keys. Esc pressed while focus is inside the frame does not close the gallery; the close button and
  a click on the backdrop do.
- **Loading and errors** (removed, replaced by "Catalog availability"): the availability check and both error
  screens stay; a catalog that does not report it is ready within 15 seconds now shows the network error screen.
- **Creating from a template** (modified) with the new "PDF templates only for forms": in the Forms section and in a
  form room a non-PDF template picked in the frame is refused with a message, where the old gallery never offered
  one.
- **Submitting to the gallery** (removed): every user but a guest loses the gallery button and the context-menu entry
  of a file. No other host of the client is affected: the SDK frame and plugins never offered it.
- No row of `openspec/deviations.md` concerns the gallery.

## Decisions that need a human

- A template of another type picked in the frame opened from the Forms section, where only PDF forms can be used
  (the frame keeps all type tabs; `?type=pdf` only opens on the PDF tab). The design proposes a toast with a new key;
  the wording is the owner's call.
- The frame's own theme parameter is out of this change; asking the templates team for it is the owner's call. The
  host flag is in: Desktop's source (`desktop-sdk` `ae6cf2a`) gives every frame `AscDesktopEditor.openTemplate`
  without checking the frame, so without it a portal inside Desktop would open a Desktop tab and create nothing.

## Out of scope

- The templates site (`oforms.onlyoffice.com`). Its `openTemplate` message already carries `url` and `name`; the
  only patch it needs, prepared outside this repository, keeps Desktop mode off under `?host=`.
- The server, changed by the server change `template-gallery-file-url`, which must ship with this one: `createFile`
  takes `formUrl` in place of `formId` and downloads it only under the trusted template address of the
  configuration (`files:oform:trustedUrl`), and refuses a `formId` other than 0 with 400. The frame SDK hands the
  `formId` of an older Embed SDK to the server, so its caller gets that error, not a blank file.
- The Document Server.

## Impact

- Client: `packages/client/src/components/TemplateGallery` (rewritten around the frame), `OformsStore`,
  `ContextOptionsStore` and its `contextOptionsStore` helpers, `CreateEvent`, `CreateEditRoomStore`
  (`createFormFromTemplate`, kept), `FilesPanels`, the info panel (Header, Body, Gallery view; `NoGalleryItem`
  stays for room templates),
  `pages/Home/Hooks/useFiles.ts`, `Article/MainButton`, `DialogsStore`, `AccessRightsStore`,
  `filesStore/contextOptions.helpers.ts`, `components/dialogs/SubmitToFormGallery`.
- Shared: `packages/shared/api/oforms` removed; `getTemplateGalleryAvailable` and `createFile` kept;
  `packages/shared/__mocks__/handlers/oforms` removed.
- Tests: `forms-template-gallery.spec.ts`, `template-gallery-filter.spec.ts`, `template-gallery-hotkeys.spec.ts`,
  `OformsStore.test.ts`, `oforms/index.test.ts`, `useTemplateGalleryHotkeys.test.tsx` replaced or removed; the
  context-menu snapshot of `FilesStore.contextOptions.test.ts` loses `submit-to-gallery`.
- Locales: keys only the removed UI used are deleted from every language.
- buildtools (separate repository, optional checkout): the portal CSP must allow the gallery address as a frame
  source (`csp.oform.frame` in `config/appsettings.json`).
