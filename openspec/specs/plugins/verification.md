# plugins — verification
>
> Revision 2026-12-03 (`f588b7668dd..13a4276b480`, release !823 Personal web plugins): the plugin table moved to the
> Plugin SDK page with personal plugins and the members' plugins; the samples moved to the Plugins tab of Integration.
> `getMembersWebPlugins`, `setMemberWebPlugin` and `deleteMemberWebPlugin` were read from
> `../server/web/ASC.Web.Api/Api/Settings/PersonalWebPluginsController.cs` (`cdcbd8dad9`): the API submodule `ce37da4`
> predates them.

> Written 2026-11-26 on `feature/openspec-client-specs` (base `release/v4.1.0` at `f588b7668dd`). No test was run
> for this file: an E2E or unit citation means the cited test asserts the claim, not that it passed on this commit.
> The operationIds of Purpose were checked against `../server/sdk/docspace-api-spec/docspace-backend.yaml`
> (submodule `ce37da4`) by the route each client call of `packages/shared/api/plugins` uses.

Every requirement and scenario of `spec.md`, with where it is shown. Paths are relative to the repository root;
plugin E2E paths omit `packages/client/__tests__/plugins/`. Shorthands: `store/` = `packages/client/src/store/__tests__/`,
`helpers/` = `packages/client/src/helpers/plugins/__tests__/`, `page/` =
`packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/`, `server` =
`../server/openspec/specs/plugins/spec.md`, `server change` =
`../server/openspec/changes/personal-web-plugins/specs/plugins/spec.md` (open, not archived).

Status: **E2E-CONFIRMED** (a Playwright test asserts it, partly by screenshot), **UNIT-CONFIRMED** (a Vitest test
asserts it), **CODE-ONLY** (read from the code, no test), **SERVER-SPEC** (the server decides it; cited from
`../server/openspec/specs`).

## Requirement rows

| Claim | Source | Status |
|---|---|---|
| **The plugins page** | | |
| Empty state with the upload and no list, list, upload of a `.zip`, information shown | `plugins.spec.ts:62, 79, 108, 210` | E2E-CONFIRMED |
| An administrator's table: workspace, own and members' plugins with their authors; a member's: only their own | `personal-plugins.spec.ts:99`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:258, 272`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:104, 157, 267` | E2E-CONFIRMED |
| Sorted by name by default, reversed and back by clicks; the chosen columns kept after a reload; the description on keyboard focus or hover, gone from the page when either ends | `personal-plugins.spec.ts:141, 176, 208`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/TableRow.test.tsx:100, 116` | E2E-CONFIRMED |
| Sorting by name, author, modification and access (workspace before personal); hideable columns and their defaults | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/utils.test.ts:97, 103, 109, 115, 126, 190, 201` | UNIT-CONFIRMED |
| Loader kept until the members' plugins are read | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:364` | UNIT-CONFIRMED |
| **Uploading a plugin** | | |
| An administrator chooses the workspace or Personal; nothing on cancel; no choice while personal plugins are off or without a readable manifest | `personal-plugins.spec.ts:317, 418`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:395, 425, 522, 536` | E2E-CONFIRMED |
| A member uploads for themselves alone and is told so; no drop and no upload text for one who cannot upload | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:602, 494, 481, 515` | UNIT-CONFIRMED |
| No personal upload for a guest | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/index.tsx:130-132` | CODE-ONLY |
| A drop on the page, the archive among other files, other files refused | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:435, 449, 461, 472` | UNIT-CONFIRMED |
| Create with AI instead of the upload button where the chat can build a plugin | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:548, 592` | UNIT-CONFIRMED |
| Upload left as a link next to Create with AI | `page/index.tsx:425-454` | CODE-ONLY |
| Upload switch, personal uploads and package rules on the server | `server`, "Installation-wide plugin switches"; "Uploading a plugin package"; "Re-uploading a plugin under the same name"; `server change`, "Switch for personal plugins"; "Personal plugins" | SERVER-SPEC |
| **Upload results** | | |
| Load and initialization results of an upload | `packages/client/src/store/__tests__/PluginStore.loadError.test.ts:214, 582` | UNIT-CONFIRMED |
| The toast for each result (success, load, initialization, compatibility); no test asserts them | `page/hooks/usePluginUpload.ts:58-77` | CODE-ONLY |
| The access warning of the upload dialog | `page/sub-components/PluginUploadDialog.tsx:139` | CODE-ONLY |
| **Switching, configuring and deleting a plugin** | | |
| Toggle and delete | `plugins.spec.ts:141, 174` | E2E-CONFIRMED |
| A workspace plugin switched once confirmed and left as it is on cancel; one's own with no confirmation | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:653, 677, 691` | UNIT-CONFIRMED |
| Workspace plugins for administrators only, a system plugin kept off a server installation, one's own managed, settings only when declared and on | `packages/client/src/helpers/plugins/__tests__/rows.test.ts:225, 234, 241, 247, 252`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:676` | UNIT-CONFIRMED |
| Settings dialog: opens, renders, saves, reopens with values, cancel | `settings.spec.ts:71, 91, 112, 132, 195, 215` | E2E-CONFIRMED |
| Deleting a workspace plugin only where the installation allows it; no test turns the switch off | `packages/client/src/helpers/plugins/rows.ts:222-230`; `page/index.tsx:370-371` | CODE-ONLY |
| Stored settings read and written; switch in another session | `store/PluginStore.reactRuntime.test.ts:137-236`; `store/PluginStore.initSettings.test.ts:150-264` | UNIT-CONFIRMED |
| Switching and deleting on the server | `server`, "Switching a plugin on or off and storing its settings"; "Deleting a plugin"; "Clients are told when a plugin changes" | SERVER-SPEC |
| **Personal plugins** | | |
| A shadowed own plugin: off, not switchable or set up, deletable for oneself alone; same name in any case or same global | `personal-plugins.spec.ts:370`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:165, 289`; `packages/client/src/helpers/plugins/__tests__/personal.test.ts:55, 64` | E2E-CONFIRMED |
| The note names the workspace plugin's version or says it is off | `packages/client/src/helpers/plugins/__tests__/personal.test.ts:216, 224` | UNIT-CONFIRMED |
| A workspace plugin unloads the personal one it shadows; deleting it brings the personal one back | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:375, 386, 560` | UNIT-CONFIRMED |
| None read while personal plugins are off | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:290` | UNIT-CONFIRMED |
| A change in another tab applies here, new domains ask for a reload, nothing loads after the paid period | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:908, 926, 948, 1012`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:177` | UNIT-CONFIRMED |
| Personal plugins, their switch and name clashes on the server | `server change`, "Switch for personal plugins"; "Personal plugins"; "A plugin name belongs to the higher level" | SERVER-SPEC |
| **Members' plugins for an administrator** | | |
| A member's plugin switched for that member alone; deleted after a confirmation naming the plugin and the member; no settings | `personal-plugins.spec.ts:234, 268`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:614, 711`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:258, 305`; `packages/client/src/store/__tests__/PluginStore.personal.test.ts:1769` | E2E-CONFIRMED |
| Read again for a member's change elsewhere and after a reconnect, not for its own; no listening for a member | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:298, 324, 355` | UNIT-CONFIRMED |
| A refused switch or deletion leaves the server's state; a row another administrator deleted leaves | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:1791, 1808, 1823` | UNIT-CONFIRMED |
| The members' plugins on the server | `server change`, "Personal plugins of members for an administrator"; "Freshness of the plugins of members" | SERVER-SPEC |
| **Broken plugins** | | |
| Load error: listed, tooltip, off not back on, information reports it, menu offers deletion without settings, deletable | `load-error.spec.ts:79, 99, 113, 134, 164` | E2E-CONFIRMED |
| Initialization error: marked, tooltip, information, mark kept after toggling | `init-error.spec.ts:83, 99, 109, 127` | E2E-CONFIRMED |
| Nothing published by a broken plugin; mark cleared on a successful retry; error texts | `store/PluginStore.loadError.test.ts:128-559`; `helpers/errors.test.ts:55-165` | UNIT-CONFIRMED |
| **Language of a plugin** | | |
| Name and description: English by default, translated, fallback for an unsupported language | `locale-sample.spec.ts:126, 137, 150, 170, 194, 215` | E2E-CONFIRMED |
| Another region of the language before the manifest texts, in any letter case | `packages/client/src/helpers/plugins/__tests__/locale.test.ts:51, 66, 76`; `packages/client/src/store/__tests__/PluginStore.locale.test.ts:75, 92` | UNIT-CONFIRMED |
| **Who sees a plugin's entries** | | |
| User types, users and groups, empty list, no user loaded | `helpers/roles.test.ts:45-116`; `store/PluginStore.userRole.test.ts:72, 82` | UNIT-CONFIRMED |
| Order by plugin name, numbers as numbers | `store/PluginStore.navigationOrder.test.ts:100-128` | UNIT-CONFIRMED |
| Group lists and roles on the Home page | `workspace-app.spec.ts:157, 177, 421, 461` | E2E-CONFIRMED |
| **Context menu and main button entries** | | |
| Context menu by file type, nested under More options, group actions | `context-menu.spec.ts:78, 96, 114, 147, 178, 216, 231` | E2E-CONFIRMED |
| Main button More submenu and nested items | `main-button.spec.ts:83, 104, 124, 144, 173, 192` | E2E-CONFIRMED |
| **Sidebar entries and plugin pages** | | |
| Buttons, also collapsed and in settings | `article-button.spec.ts:62, 86, 105, 118, 144, 184` | E2E-CONFIRMED |
| Navigation items per section and role, page by click and by URL, active item, unknown key, other section | `article-navigation.spec.ts:94-309` | E2E-CONFIRMED |
| Widget placement, first by name, filters, sections, collapsed sidebar, phone | `article-widget.spec.ts:176-387` | E2E-CONFIRMED |
| **Profile entries** | | |
| Menu entries | `profile-menu.spec.ts:97, 143, 161, 190, 278` | E2E-CONFIRMED |
| Tab after the portal's own, by address, unknown tab to Login, filters | `profile-tab.spec.ts:102, 139, 153, 167` | E2E-CONFIRMED |
| Card rows, filters, phone | `profile-field.spec.ts:112, 151, 167` | E2E-CONFIRMED |
| **Info panel tabs** | | |
| Tabs by item and file type, content and its loading | `info-panel.spec.ts:88-264` | E2E-CONFIRMED |
| **Files and events a plugin handles** | | |
| File clicks | `file-item.spec.ts:67, 88, 110` | E2E-CONFIRMED |
| Media viewer callbacks | `media-viewer.spec.ts:63-206` | E2E-CONFIRMED |
| Portal events | `event-listener.spec.ts:68, 88` | E2E-CONFIRMED |
| **What a plugin can show** | | |
| Create dialog and modal dialog | `create-dialog-sample.spec.ts:87-208`; `modal-dialog-sample.spec.ts:81-193` | E2E-CONFIRMED |
| Selectors | `selector.spec.ts:127-439` | E2E-CONFIRMED |
| Embedded page and messages; frame hand-over | `post-message.spec.ts:79, 100, 130`; `helpers/htmlFrame.test.ts:65-106` | E2E-CONFIRMED |
| Floating operations; API calls; navigation and info panel | `floating-operations.spec.ts:89-165`; `api-sample.spec.ts:115-196`; `navigation-sample.spec.ts:87, 117` | E2E-CONFIRMED |
| **Entries on the Home page** | | |
| Cards, page or own action, widgets, captioned block, disabled plugin | `workspace-app.spec.ts:100, 125, 139, 491, 524, 541, 574, 605, 667` | E2E-CONFIRMED |
| **Plugin samples on the Integration tab** | | |
| Link to the Plugin SDK page, no upload, the samples listed | `plugins.spec.ts:243` | E2E-CONFIRMED |
| Go to repo only for an http or https homepage | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/utils.test.ts:82` | UNIT-CONFIRMED |
| Documentation link; the repository opens in a new tab | `packages/client/src/pages/PortalSettings/categories/integration/Plugins/index.tsx:121, 167` | CODE-ONLY |
| **Plugin themes** | | |
| Chosen plugin theme drawn over its base in the theme's colours | `theme.spec.ts:160, 194` | E2E-CONFIRMED |
| Palette by role: unknown roles and values that are not colours dropped; invalid theme not offered | `helpers/theme.test.ts:68, 74, 88, 95` | UNIT-CONFIRMED |
| Every colour of a role the base paints repainted, component variables included; roles without a colour keep the base | `helpers/theme.test.ts:145, 156, 162, 169, 210, 238, 255`; `packages/client/src/components/ThemeProviderWrapper/__tests__/usePluginTheme.test.ts:74, 85, 94, 106, 121` | UNIT-CONFIRMED |
| Colours of the theme object | `helpers/theme.test.ts:175, 282, 289`; `packages/shared/store/SettingsStore.themePaint.test.ts:59, 74` | UNIT-CONFIRMED |
| Accent kept | `helpers/theme.test.ts:210, 309` | UNIT-CONFIRMED |
| Palette from the plugin settings; status update reads the themes again | `store/PluginStore.initSettings.test.ts:235, 245, 259` | UNIT-CONFIRMED |
| No plugin theme in an Embed SDK frame | `helpers/theme.test.ts:409` | UNIT-CONFIRMED |
| **Plugin theme while plugins load** | | |
| Cached colours while the account or the plugins load; the base once the list has loaded without the theme | `helpers/theme.test.ts:327, 338, 351, 364, 373, 381, 392, 400` | UNIT-CONFIRMED |
| Plugin gone | `theme.spec.ts:271` | E2E-CONFIRMED |
| Sign out deletes the cached colours | `packages/shared/store/AuthStore.oauth.test.ts:196` | UNIT-CONFIRMED |

## Left out of the spec

| What | Why | Where |
|---|---|---|
| The system Markdown plugin keeps only its preview for `.md` files | A rule for one system plugin, not for plugins in general | `helpers/markdown.test.ts:44-65` |
| Placement of plugin entries in the profile menu | Owned by `app-shell` | `packages/client/src/store/utils/__tests__/profileMenu.test.ts` |
| Plugin entries in the media viewer data | Covered by the media viewer row above; store detail | `store/MediaViewerDataStore.plugin*.test.ts` |
| The page text follows the reader's role and rights (administrator, member, list only, no upload, Create with AI) | Wording of one page, not a rule | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:459, 466, 487`; `page/index.tsx` |
| The switch confirmation of a member's plugin names the member (`DisableUserPluginDescription`); a not yet loaded own plugin says to reload the page (`PersonalPluginNotLoaded`) | Texts of rules the spec states | `page/sub-components/PluginToggleDialog.tsx`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:159` |
| The samples are the loaded system plugins; the samples block is hidden when there are none | Detail of the Integration tab | `packages/client/src/pages/PortalSettings/categories/integration/Plugins/index.tsx` |
