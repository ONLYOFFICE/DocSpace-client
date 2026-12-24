# Design

## Context

See proposal.md for why. What shapes the approach:

- **The catalog page.** `oforms.onlyoffice.com` (branch `master`, released) builds one static app for
  templates.onlyoffice.com and for ONLYOFFICE Desktop's start page. Framed by a host other than Desktop it shows
  the catalog alone, with no site header, footer, analytics or cookie banner (`index.html` sets neither
  `data-desktop` nor `data-standalone`). It reads `?locale=` (normalised: `pt-BR` → `pt`, an unknown language →
  `en`, `src/locale.ts`) and `?type=docx|xlsx|pptx|pdf`, which opens that tab without hiding the others. It posts
  `{type:"ready"}` once mounted and, for a picked template, `{type:"openTemplate", url, name}` with
  `targetOrigin "*"` (`src/bridge.ts`). Inbound `theme`/`locale` messages are accepted only from `HOST_ORIGINS`
  (`null,file://,onlyoffice://plugin`), so a portal cannot drive them.
- **The file address.** The `url` of `openTemplate` is the template file on the catalog's file host,
  `https://static-oforms.onlyoffice.com/files/<locale>/<ext>/<id>.<ext>?v=<n>.<ext>`; the templates team asked
  DocSpace to download the file from there instead of calling the catalog's API by an id.
- **The server takes the address** (server change `template-gallery-file-url`). `createFile`
  (`POST api/2.0/files/{folderId}/file`, `products/ASC.Files/Server/ApiModels/RequestDto/CreateFileRequestDto.cs`)
  with a `formUrl` reaches `FileStorageService.CreateNewFileAsync`
  (`products/ASC.Files/Core/Core/FileStorageService.cs`), which calls `OFormRequestManager.Get(formUrl, ext)`
  (`products/ASC.Files/Core/Services/OFormService/OFormRequestManager.cs`): it downloads the file only when the
  address lies under `files:oform:trustedUrl` and its path ends with the title's extension, and answers 400
  otherwise; a `formId` other than 0 is refused with 400, and the frame SDK (`useSDK.js`, `useDocsFrameBridge.ts`)
  hands it on, so an older Embed SDK gets that error. The same method refuses the Forms section root as a parent, which is why a pick
  there goes through a form space.
- **The address is already in the client.** `GET api/2.0/settings` fills `formGallery` from `files:oform`
  (`web/ASC.Web.Api/Api/Settings/SettingsController.cs`, mapped by `FormGalleryDto`
  `web/ASC.Web.Api/ApiModels/ResponseDto/FormGalleryDto.cs` from `OFormSettings`), and every field is empty on an
  installation without a gallery; the client already hides the gallery then (`templateGalleryAvailable`). The
  release configuration (`../buildtools/config/appsettings.json`) has `domain` `https://templates.onlyoffice.com`
  (the catalog page) and `trustedUrl` `https://static-oforms.onlyoffice.com/files/` (its files).
- **Availability.** `GET api/2.0/files/templateGallery/available`
  (`products/ASC.Files/Server/Api/TemplateGalleryController.cs`, `GetTemplateGalleryAvailable` →
  `OFormRequestManager.IsAvailableAsync`) answers whether the catalog page answers the server; `false` without a
  configured gallery or trusted address.
- **CSP.** `CspSettingsHelper.CreateHeaderAsync` (`products/ASC.Files/Core/Helpers/CspSettingsHelper.cs`) adds
  the `csp:oform` section of the configuration whenever `files:oform:domain` is set; `CspOptions` has a `Frame`
  list. Today `csp.oform` has `img` and `connect` only, so a frame of the gallery address is blocked.
- **The create flow already exists** and keys on a selected template: `onCreateTemplateImpl` dispatches the
  `CREATE` event whose `CreateEvent` calls `createFile(parentId, title, undefined, formUrl)` (or opens
  `/doceditor/create?…&formUrl=`), and `onCreateRoomFromTemplateImpl` hands `{url, title, extension}` to
  `CreateEditRoomStore.createFormFromTemplate`, which creates the form after the room exists.

Server facts above were read at `../server` `feature/template-gallery-iframe` commit `f46b6d058f` (2026-12-17).

No stashed design document covers this. Two client stashes of 2026-08-20 (`embed 1`, `embed tgz`) mounted an
earlier catalog build as a script into a shadow root (`window.OformsEmbed.render`, a vendored tgz); the catalog no
longer ships that library build, so this design does not follow them.

## Goals / Non-Goals

**Goals:**
- The gallery dialog hosts the catalog frame and turns its pick into the existing file or form space flow.
- Everything the old gallery UI alone needed is deleted, not left dormant.

**Non-Goals:**
- A dark catalog or Esc from inside the frame: each needs the catalog page to change.
- Any server or Document Server change.

## Decisions

### 1. An iframe of `formGallery.domain`, not a new setting and not a script embed

The frame's `src` is `formGallery.domain` with `?locale=<i18n language>` and, where the gallery serves forms,
`&only=pdf`. The same host already answers the server's template downloads, test stands configure their own, and
an empty value already switches the gallery off. A hard-coded address (what Desktop does: it has no server
configuration) would break test stands and installations without a gallery; a new `files:oform:embed` setting
would need a server change for no gain. The script embed of the stashes is gone from the catalog's build.

The language is the client's i18n language (the user's interface language), passed as is; the frame normalises it.

Every `src` also carries `&host=docspace`. Desktop's CEF injects `AscDesktopEditor` into every frame, the catalog
inside a portal tab included, and its `openTemplate` is open to any frame (`desktop-sdk` `ae6cf2a`:
`client_renderer_wrapper.cpp` `OnContextCreated`, `plugin_permissions.h`, `cefview.cpp` `open_template`). The
catalog would then open the template as a Desktop tab and post nothing. With the patch to the catalog, a named host
turns its Desktop mode off, so the pick comes as a message in Desktop as in a browser.

### 2. A small message contract, checked twice

The listener accepts a message only when `event.origin` equals the origin of `formGallery.domain` **and**
`event.source` is the frame's `contentWindow`. Of the accepted ones it handles:
- `ready` — the catalog is up; clears the load timeout.
- `openTemplate` with a `url` that is an absolute http or https address whose path ends with `.docx`, `.xlsx`,
  `.pptx` or `.pdf`, and a non-empty `name`; the format is that extension, and the title is `name` without its
  trailing `.<ext>`. An `ext` the message also carries must equal it.

Anything else is dropped. The format is read from the file name of the address, not from the folders of its path
(`files/<locale>/<ext>/…`), which are the bucket layout, not a contract; the server checks the same extension
against the title. Whether the address is one it may download is the server's decision (400 outside the trusted
address), so the client does not repeat that host.

### 3. The pick reuses the existing flow through a slimmed store

`OformsStore` keeps only the state the flow and the dialog need: visibility, `createRoomFromTemplate`, the picked
template as `{url, title, ext}` (replacing `TOformFile`), and `formTemplateForNewRoom`. The folder is the current
one at the pick (`selectedFolderStore.id`), as the base already did: it stored `oformFromFolderId` but never read
it, and the modal gallery leaves no way to change the folder while it is open. `onCreateTemplateImpl`, `onCreateRoomFromTemplateImpl`, `CreateEvent` and
`CreateEditRoomStore.createFormFromTemplate` keep their logic and read the new shape. As today, the form space flow
closes the gallery and the name dialog opens over it; while a pick is pending, Esc belongs to that dialog.

Alternative: create the file directly from the frame message. Rejected: it would skip the name dialog, the editor
opening rules (form rooms, new tab) and the analytics the `CREATE` path already handles.

### 4. PDF-only where the gallery serves forms

`isFormsOnlyGallery` (Forms section root or a form room) adds `&only=pdf`, which fixes the catalog's file
type and removes its type tabs (oforms `develop` `5c28eb11`, checked on `templates.teamlab.info` 2026-12-23). An
`openTemplate` with another format, which that catalog does not send, is still refused: a toast with the new key
`FormGallery:OnlyPdfFormTemplates`, and the gallery stays open.

### 5. Availability check first, then a ready timeout

Each opening calls `getTemplateGalleryAvailable` (an explicit `false` → `ErrorView` with
`FormGallery:ErrorViewDescription`; no answer or a failed call → go on, as today) and only then mounts the frame.
A gallery whose frame has posted no `ready` 15 seconds after the opening — the availability check included, so a
check that never answers ends there too — is replaced by `ErrorView` with
`FormGallery:ErrorViewDescriptionNetworkError`: a cross-origin frame fires `load` even for an error page, so `load`
proves nothing. 15 s leaves room for a slow first load of the catalog (one locale JSON plus the bundle).

### 6. Keys and theme

The dialog keeps blocking the files-list hotkeys while it is open, and its own `keydown` handler closes it on Esc —
which only sees keys pressed outside the frame. The dialog chrome (header, close button, backdrop, error screen)
follows the portal theme; the frame stays light. Both are stated as requirements so they are visible limits.

### 7. What is deleted

`TemplateGallery` Filter, Tiles, TilesContainer, InfiniteGrid, InfoPanel, hooks and utils; the info panel's
Gallery view and its header/body branches (`NoGalleryItem` stays — room templates use it); `SubmitToFormGallery`
with its dialog state, access check and context-menu entry; `packages/shared/api/oforms` and its MSW handlers;
`getFormGalleryContextOptions`, `onShowOformTemplateInfo`, `onSuggestOformChanges`, the unused `oformsFilter`
injection of the main button and the `gallerySelected` branch of `useFiles` (the frame never sets a selection
before a navigation). `getTemplateGalleryAvailable` and `createFile` stay in `packages/shared/api/files`.

## Risks / Trade-offs

- [The server change is not merged] → a pick reaches `createFile` with a `formUrl` an older server ignores, and the
  user gets a blank file named like the template. Mitigation: the client ships with the server change
  `template-gallery-file-url` and the buildtools `trustedUrl`.
- [DocSpace inside ONLYOFFICE Desktop] → Desktop injects `AscDesktopEditor` into the nested frame (read in its
  source, not run). Mitigation: `&host=docspace` and the catalog patch that honours it; check on a Desktop build
  before release.
- [CSP not updated on an installation] → the frame is blocked, no `ready` arrives and the network error screen
  shows after 15 s. Mitigation: the buildtools change ships with the release; the error screen at least names the
  failure.
- [Catalog languages] → nine languages; other users see the English catalog with the frame's language button.
- [Loss of in-portal filtering by purpose/category for the Forms section] → the frame's own filters cover it.

## Migration Plan

1. Merge the catalog patch (no Desktop mode under `?host=`) on the templates site and deploy it.
2. buildtools: add `"frame": ["templates.onlyoffice.com"]` to `csp.oform` (and the test stand host where it
   differs), and replace `files:oform:path` with `files:oform:trustedUrl`.
3. Ship the client with the server change `template-gallery-file-url`. Rollback: revert the client, server and
   buildtools changes together; the old gallery needs the catalog's API, which answers as long as the templates
   team keeps it.
