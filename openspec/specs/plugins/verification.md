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
| Empty state with the upload and no list, list, upload of a `.zip`, information shown | `plugins.spec.ts:66, 83, 112, 214` | E2E-CONFIRMED |
| An administrator's table: workspace, own and members' plugins with their authors; a member's: only their own | `personal-plugins.spec.ts:103`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:258, 272`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:104, 157, 267` | E2E-CONFIRMED |
| Sorted by name by default, reversed and back by clicks; the chosen columns kept after a reload; the description on keyboard focus or hover, gone from the page when either ends | `personal-plugins.spec.ts:145, 180, 244`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/pluginsColumns.test.tsx:131, 147` | E2E-CONFIRMED |
| Sorting by name, author, modification and access (workspace before personal); hideable columns and their defaults | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/utils.test.ts:100, 106, 112, 118, 129, 223, 234` | UNIT-CONFIRMED |
| A window too narrow for the columns: the author, the access and the version under the name with their whole line on hover, the incompatible mark next to it, neither while the columns fit; the switch kept | `personal-plugins.spec.ts:215`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/pluginsColumns.test.tsx:123, 175, 188, 196`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/utils.test.ts:195, 211` | E2E-CONFIRMED |
| The incompatible mark next to the name while the version column is hidden, in the version column while it is shown | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/pluginsColumns.test.tsx:188, 196` | UNIT-CONFIRMED |
| Loader kept until the members' plugins are read | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:364` | UNIT-CONFIRMED |
| **Uploading a plugin** | | |
| An administrator chooses the workspace or Personal; nothing on cancel; no choice while personal plugins are off or without a readable manifest | `personal-plugins.spec.ts:353, 454`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:395, 425, 522, 536` | E2E-CONFIRMED |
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
| Toggle and delete | `plugins.spec.ts:145, 178` | E2E-CONFIRMED |
| A workspace plugin switched once confirmed and left as it is on cancel; one's own with no confirmation | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:653, 677, 691` | UNIT-CONFIRMED |
| Workspace plugins for administrators only, a system plugin kept off a server installation, one's own managed, settings only when declared and on | `packages/client/src/helpers/plugins/__tests__/rows.test.ts:225, 234, 241, 247, 252`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:676` | UNIT-CONFIRMED |
| Settings dialog: opens, renders, saves, reopens with values, cancel | `settings.spec.ts:75, 95, 116, 136, 199, 219` | E2E-CONFIRMED |
| Deleting a workspace plugin only where the installation allows it; no test turns the switch off | `packages/client/src/helpers/plugins/rows.ts:222-230`; `page/index.tsx:370-371` | CODE-ONLY |
| Stored settings read and written; switch in another session | `store/PluginStore.reactRuntime.test.ts:172-271`; `store/PluginStore.initSettings.test.ts:150-264` | UNIT-CONFIRMED |
| Switching and deleting on the server | `server`, "Switching a plugin on or off and storing its settings"; "Deleting a plugin"; "Clients are told when a plugin changes" | SERVER-SPEC |
| **Personal plugins** | | |
| A shadowed own plugin: off, not switchable or set up, deletable for oneself alone; same name in any case or same global | `personal-plugins.spec.ts:406`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:165, 289`; `packages/client/src/helpers/plugins/__tests__/personal.test.ts:55, 64` | E2E-CONFIRMED |
| The note names the workspace plugin's version or says it is off | `packages/client/src/helpers/plugins/__tests__/personal.test.ts:216, 224` | UNIT-CONFIRMED |
| A workspace plugin unloads the personal one it shadows; deleting it brings the personal one back | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:375, 386, 560` | UNIT-CONFIRMED |
| None read while personal plugins are off | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:290` | UNIT-CONFIRMED |
| A change in another tab applies here, new domains ask for a reload, nothing loads after the paid period | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:908, 926, 948, 1012`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:177` | UNIT-CONFIRMED |
| Personal plugins, their switch and name clashes on the server | `server change`, "Switch for personal plugins"; "Personal plugins"; "A plugin name belongs to the higher level" | SERVER-SPEC |
| **Members' plugins for an administrator** | | |
| A member's plugin switched for that member alone; deleted after a confirmation naming the plugin and the member; no settings | `personal-plugins.spec.ts:270, 304`; `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:614, 711`; `packages/client/src/helpers/plugins/__tests__/rows.test.ts:258, 305`; `packages/client/src/store/__tests__/PluginStore.personal.test.ts:1769` | E2E-CONFIRMED |
| Read again for a member's change elsewhere and after a reconnect, not for its own; no listening for a member | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/__tests__/PluginSDK.test.tsx:298, 324, 355` | UNIT-CONFIRMED |
| A refused switch or deletion leaves the server's state; a row another administrator deleted leaves | `packages/client/src/store/__tests__/PluginStore.personal.test.ts:1791, 1808, 1823` | UNIT-CONFIRMED |
| The members' plugins on the server | `server change`, "Personal plugins of members for an administrator"; "Freshness of the plugins of members" | SERVER-SPEC |
| **Code of a plugin that is off** | | |
| Listed without its script or bundle, at load and after an upload switched off; loaded once switched on, a failure then marked; a loaded plugin not loaded again on switching off and on | `store/PluginStore.disabledLoad.test.ts:152, 168, 187, 200, 219, 268` | UNIT-CONFIRMED |
| Switched off while its code loads: stays off and adds nothing; switched back on meanwhile: on | `store/PluginStore.disabledLoad.test.ts:233, 250` | UNIT-CONFIRMED |
| **Broken plugins** | | |
| Load error: listed, tooltip, off not back on, information reports it, menu offers deletion without settings, deletable | `load-error.spec.ts:83, 103, 117, 138, 168` | E2E-CONFIRMED |
| Initialization error: marked, tooltip, information, mark kept after toggling | `init-error.spec.ts:87, 103, 113, 131` | E2E-CONFIRMED |
| Nothing published by a broken plugin; mark cleared on a successful retry; error texts | `store/PluginStore.loadError.test.ts:128-559`; `helpers/errors.test.ts:56-251` | UNIT-CONFIRMED |
| **Language of a plugin** | | |
| Name and description: English by default, translated, fallback for an unsupported language | `locale-sample.spec.ts:130, 141, 154, 174, 198, 219` | E2E-CONFIRMED |
| Another region of the language before the manifest texts, in any letter case | `packages/client/src/helpers/plugins/__tests__/locale.test.ts:51, 66, 76`; `packages/client/src/store/__tests__/PluginStore.locale.test.ts:75, 92` | UNIT-CONFIRMED |
| **Who sees a plugin's entries** | | |
| User types, users and groups, empty list, no user loaded | `helpers/roles.test.ts:45-116`; `store/PluginStore.userRole.test.ts:72, 82` | UNIT-CONFIRMED |
| Order by plugin name, numbers as numbers | `store/PluginStore.navigationOrder.test.ts:100-128` | UNIT-CONFIRMED |
| Group lists and roles on the Home page | `workspace-app.spec.ts:161, 181, 425, 465` | E2E-CONFIRMED |
| **Context menu and main button entries** | | |
| Context menu by file type, nested under More options, group actions | `context-menu.spec.ts:82, 100, 118, 151, 182, 220, 235` | E2E-CONFIRMED |
| Main button More submenu and nested items | `main-button.spec.ts:87, 108, 128, 148, 177, 196` | E2E-CONFIRMED |
| **Entries in the menus of Accounts** | | |
| The entry of a member, given the member's id, and none for a guest or from a file entry (scenario) | `contacts.spec.ts:198` | E2E-CONFIRMED |
| Several accounts: the group action alone, given each id and type (scenario), only when it is meant for each | `contacts.spec.ts:218`; `store/PluginStore.contextMenuContactType.test.ts:284` | E2E-CONFIRMED |
| A Room admin's menu of a group in the info panel, with the plugin's entries alone (scenario) and a nested one working; the menu on the group's own page | `contacts.spec.ts:278, 323`; `packages/client/src/store/contacts/__tests__/pluginMenuItems.test.ts:201, 230` | E2E-CONFIRMED |
| On a phone, the way back from a submenu in the info panel of a member (scenario) and of a group | `contacts.spec.ts:303` | E2E-CONFIRMED |
| The named types decide in Accounts and the file and room filters in files and rooms; a submenu entry by its own types, or else its parent's | `store/PluginStore.contextMenuContactType.test.ts:119, 130, 140, 151, 181, 196, 224, 247`; `helpers/contextMenu.test.ts:56, 75, 103` | UNIT-CONFIRMED |
| After the menu's first block, or first when the entry asks for it; after Info for several | `packages/client/src/store/contacts/__tests__/pluginMenuItems.test.ts:131, 163, 185, 218` | UNIT-CONFIRMED |
| **Sidebar entries and plugin pages** | | |
| Buttons, also collapsed and in settings | `article-button.spec.ts:66, 90, 109, 122, 148, 188` | E2E-CONFIRMED |
| Navigation items per section and role, page by click and by URL, active item, unknown key, other section | `article-navigation.spec.ts:99-314` | E2E-CONFIRMED |
| Widget placement, first by name, filters, sections, collapsed sidebar, phone | `article-widget.spec.ts:181-421` | E2E-CONFIRMED |
| An item or widget that names no section: Files, Accounts and Settings, not Developer Tools | `article-navigation.spec.ts:403`; `article-widget.spec.ts:299`; `helpers/navigation.test.ts:50, 57` | E2E-CONFIRMED |
| **Navigation sub-items** | | |
| One level deep in the item's sub-menu in the plugin's order, after an update too, own page, marked when open, only in the item's sections, hidden with their item (scenario); an entry that is not an item or has no key skipped | `article-navigation.spec.ts:581, 603, 616, 632`; `packages/client/src/components/AppsSidebar/PluginArticleNavigation/__tests__/pluginNavItems.test.ts:83, 103, 115, 126, 194, 208`; `packages/client/src/store/__tests__/PluginStore.navigationSubItems.test.ts:109, 131, 153, 163, 175, 188, 199, 214, 267` | E2E-CONFIRMED |
| A sub-item that repeats the key of its item (scenario), of another item or of an earlier sub-item left out | `packages/client/src/store/__tests__/PluginStore.navigationSubItems.test.ts:227, 240, 254` | UNIT-CONFIRMED |
| A sub-item's card on the Developer Tools overview opens its page | `article-navigation.spec.ts:647` | E2E-CONFIRMED |
| A sub-item's card on the Home page: the cards are built from every listed item, sub-items included | `packages/client/src/pages/Dashboard/hooks/usePluginModuleItems.tsx:53` | CODE-ONLY |
| **Plugin counters and notifications** | | |
| Counter with a panel, without one, none for `0` or an empty one | `article-notifications.spec.ts:209, 309`; `packages/client/src/components/AppsSidebar/PluginArticleNavigation/__tests__/pluginNavItems.test.ts:139, 156, 187` | E2E-CONFIRMED |
| A sub-item's own messages and counter (scenario) | `article-notifications.spec.ts:284`; `packages/client/src/components/AppsSidebar/PluginArticleNavigation/__tests__/pluginNavItems.test.ts:163` | E2E-CONFIRMED |
| Messages by day, the newest first, one with an unreadable date last | `article-notifications.spec.ts:209`; `packages/client/src/components/NewFilesBadge/sub-components/PluginNotifications/__tests__/notifications.helpers.test.ts:46, 56` | E2E-CONFIRMED |
| A click closes the panel and runs the action of the message, its attachment or the location icon, the icon from the keyboard too | `article-notifications.spec.ts:231, 242`; `article-badge.spec.ts:323`; `packages/client/src/components/NewFilesBadge/sub-components/PluginNotifications/__tests__/NotificationPanel.test.tsx:147, 163, 270` | E2E-CONFIRMED |
| Mark read runs the plugin's own, absent without one, closed with an error toast when it fails or never finishes, a panel opened later left open | `article-notifications.spec.ts:209`; `packages/client/src/components/NewFilesBadge/sub-components/PluginNotifications/__tests__/NotificationPanel.test.tsx:109, 202, 221, 240, 332` | E2E-CONFIRMED |
| A plugin that fails, returns no list or an entry that cannot be drawn, or never answers: the panel closes with an error toast | `article-notifications.spec.ts:270`; `packages/client/src/components/NewFilesBadge/sub-components/PluginNotifications/__tests__/NotificationPanel.test.tsx:255, 321` | E2E-CONFIRMED |
| **Plugin messages in the portal's sections** | | |
| Each section's badge, folded too, none on Private and none for a plugin that counts nothing | `article-badge.spec.ts:235`; `packages/client/src/components/ClientArticleSidebar/__tests__/ClientArticleSidebar.test.tsx:598, 621, 634, 651` | E2E-CONFIRMED |
| One number for messages and new files; plugins by name above the files, with the default logo for one without an image; a failed one left out, the panel closed when nothing is left | `article-badge.spec.ts:265`; `packages/client/src/components/NewFilesBadge/__tests__/NewFilesPanel.plugins.test.tsx:149, 220, 239, 257, 332, 420` | E2E-CONFIRMED |
| New files that fail to load: the messages stay and are the only ones marked; the panel closed without them, or with ones added after it opened | `packages/client/src/components/NewFilesBadge/__tests__/NewFilesPanel.plugins.test.tsx:299, 318, 404` | UNIT-CONFIRMED |
| Three newest, the rest behind the link | `article-badge.spec.ts:235`; `packages/client/src/components/NewFilesBadge/__tests__/NewFilesPanel.plugins.test.tsx:200` | E2E-CONFIRMED |
| A placeholder row per counted message while they load, three at most and a line for the rest (scenario) | `packages/client/src/components/NewFilesBadge/__tests__/NewFilesPanel.plugins.test.tsx:172` | UNIT-CONFIRMED |
| A click runs the message's action and closes the panel | `article-badge.spec.ts:309` | E2E-CONFIRMED |
| Role, device and people filters; order by plugin; a new count and a removed item | `packages/client/src/store/__tests__/PluginStore.articleBadge.test.ts:105, 120, 137` | UNIT-CONFIRMED |
| **Plugin messages on the rooms in the list** | | |
| The number on the row, without new files too; the panel with the messages of that room only, without Mark read | `article-badge.spec.ts:349`; `packages/client/src/helpers/plugins/__tests__/articleBadges.test.ts:66, 77, 85` | E2E-CONFIRMED |
| None on a private room, a template, an archived room, an item of AI Chat or a public room opened by link | `packages/client/src/HOCs/__tests__/withBadges.pluginMessages.test.tsx:122, 131, 144`; `packages/client/src/helpers/plugins/__tests__/itemBadges.test.ts:117, 124` | UNIT-CONFIRMED |
| **Marking a section's plugin messages read** | | |
| Messages marked and the badge cleared | `article-badge.spec.ts:235` | E2E-CONFIRMED |
| Files and loaded plugins together, not before the rooms' files are listed; no button with nothing to mark; a failed plugin | `packages/client/src/components/NewFilesBadge/__tests__/NewFilesPanel.plugins.test.tsx:273, 349, 358, 382` | UNIT-CONFIRMED |
| **Plugin badges on the rooms** | | |
| A click runs the action once, redraws the badge and leaves the room closed (scenario) | `item-badge.spec.ts:187`; `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:133` | E2E-CONFIRMED |
| Several plugins: the first by plugin name and a counter that opens and closes the rest (scenario) | `item-badge.spec.ts:275`; `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:183`; `packages/client/src/helpers/plugins/__tests__/itemBadges.test.ts:57` | E2E-CONFIRMED |
| A badge without an action shows its tooltip and leaves the room alone (scenario) | `item-badge.spec.ts:205`; `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:156` | E2E-CONFIRMED |
| No label on phones and no text label in tiles, a number kept there, beside the room's own badges | `item-badge.spec.ts:232, 252`; `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:118` | E2E-CONFIRMED |
| Enter on the counter opens the rest and runs nothing (scenario); a failed action (scenario) | `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:165, 205` | UNIT-CONFIRMED |
| Nothing for a room without badges, a badge without an icon or a tooltip, or a label that is not a text or a number | `packages/client/src/components/PluginItemBadges/__tests__/PluginItemBadges.test.tsx:106`; `packages/client/src/helpers/plugins/__tests__/itemBadges.test.ts:71, 108` | UNIT-CONFIRMED |
| None on private rooms, room templates, archived rooms and AI Chat's items | `packages/client/src/helpers/plugins/__tests__/itemBadges.test.ts:117, 124` | UNIT-CONFIRMED |
| Role, device and people filters; order by plugin; new rooms and a removed item; a plugin switched off | `packages/client/src/store/__tests__/PluginStore.itemBadge.test.ts:104, 119, 136, 156` | UNIT-CONFIRMED |
| **Profile entries** | | |
| Menu entries | `profile-menu.spec.ts:101, 147, 165, 194, 282` | E2E-CONFIRMED |
| Tab after the portal's own, by address, unknown tab to Login, filters | `profile-tab.spec.ts:106, 143, 157, 171` | E2E-CONFIRMED |
| Card rows, filters, phone | `profile-field.spec.ts:116, 155, 171` | E2E-CONFIRMED |
| **Portal settings tabs** | | |
| Tab after the section's own, by address, filling the section; a key named like a portal tab; unknown tab to the first tab; own section and filters | `settings-tab.spec.ts:94, 138, 157, 170` | E2E-CONFIRMED |
| Section kept, filtered tabs left out, none for a personal plugin | `store/PluginStore.profileItems.test.ts:220, 253` | UNIT-CONFIRMED |
| The key changes no access rule; a member gets the 401 page; addresses matched without the key | `packages/shared/routes/Route.private.pluginTab.test.tsx:78, 85, 91, 95, 99`; `packages/shared/utils/plugin-path.test.ts:41, 51` | UNIT-CONFIRMED |
| **Info panel tabs and widgets** | | |
| Tabs by item and file type, content and its loading | `info-panel.spec.ts:92-268` | E2E-CONFIRMED |
| Widgets by item and file type, none where plugin tabs are not (several items, Trash, room template, agent, private item) | `packages/client/src/helpers/info-panel/__tests__/tabs.test.ts:459, 467, 473, 482` | UNIT-CONFIRMED |
| Widgets that name tabs shown only on those; none on a plugin tab, even one a widget names by its key | `packages/client/src/helpers/info-panel/__tests__/tabs.test.ts:488` | UNIT-CONFIRMED |
| Widgets read from the plugin, filtered by role, device and people, redrawn on its message | `store/PluginStore.infoPanelWidget.test.ts:91, 109, 139` | UNIT-CONFIRMED |
| Each widget rendered with the selection as its current file; no slot when none is meant for it | `packages/client/src/pages/Home/InfoPanel/Body/sub-components/__tests__/PluginWidgets.test.tsx:89, 105` | UNIT-CONFIRMED |
| Under the item's title on every portal tab with the selection as its current file, none for an item it does not name; one that names tabs only on those; none on a plugin tab | `info-panel-widget.spec.ts:160, 206, 225` | E2E-CONFIRMED |
| Scrolling with the content; the members of a room in place under a widget that grows later (scenario) | `info-panel-widget.spec.ts:247` | E2E-CONFIRMED |
| One under another by plugin name | `packages/client/src/store/PluginStore.ts:3409-3411` | CODE-ONLY |
| **Info panel widgets of accounts and groups** | | |
| Between the name and the data of a member, none for a guest it does not name (scenario); the dialog it opens knows the member; a group's widget | `contacts.spec.ts:239, 278` | E2E-CONFIRMED |
| The members of a group in place under a widget that grows later (scenario) | `contacts.spec.ts:338` | E2E-CONFIRMED |
| By the named types and ids; a widget for Accounts left out of files and rooms unless it names them too | `packages/client/src/helpers/info-panel/__tests__/tabs.test.ts:530, 564, 570` | UNIT-CONFIRMED |
| The account given to the widget and to its dialog, a guest told from a member | `store/PluginStore.reactRuntime.test.ts:149`; `packages/client/src/helpers/plugins/react/__tests__/utils.test.ts:112, 121, 125, 133, 141` | UNIT-CONFIRMED |
| **Files and events a plugin handles** | | |
| File clicks | `file-item.spec.ts:71, 92, 114` | E2E-CONFIRMED |
| Media viewer callbacks | `media-viewer.spec.ts:67-210` | E2E-CONFIRMED |
| Portal events | `event-listener.spec.ts:72, 92` | E2E-CONFIRMED |
| **What a plugin can show** | | |
| Create dialog and modal dialog | `create-dialog-sample.spec.ts:91-212`; `modal-dialog-sample.spec.ts:85-197` | E2E-CONFIRMED |
| Selectors | `selector.spec.ts:131-444` | E2E-CONFIRMED |
| AI chat section in the file selector only on request | `packages/client/src/components/PluginSelector/PluginFilesSelector/__tests__/PluginFilesSelector.test.tsx:109, 117` | UNIT-CONFIRMED |
| Embedded page and messages; frame hand-over | `post-message.spec.ts:83, 104, 134`; `helpers/htmlFrame.test.ts:65-106` | E2E-CONFIRMED |
| Floating operations; API calls; navigation and info panel | `floating-operations.spec.ts:94-170`; `api-sample.spec.ts:119-200`; `navigation-sample.spec.ts:91, 121` | E2E-CONFIRMED |
| Floating progress in Settings and Developer Tools too | `floating-operations.spec.ts:264`; `packages/client/src/pages/Home/Hooks/__tests__/usePluginOperations.onLoad.test.ts:84, 93`; `packages/client/src/store/__tests__/PluginStore.floatingOperations.test.ts:59, 67` | E2E-CONFIRMED |
| Info panel opened on a portal tab by its name, Metadata included, or on a plugin tab by its key | `packages/client/src/helpers/plugins/__tests__/utils.test.ts:130` | UNIT-CONFIRMED |
| **Notification cards of plugins** | | |
| Picture, title, text and up to two buttons over the page, without taking the focus | `notification-card.spec.ts:207, 262, 357, 400`; `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:129, 139, 171` | E2E-CONFIRMED |
| Three cards at most, the next one waits for a free place | `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:157` | UNIT-CONFIRMED |
| Toasts under the cards | `notification-card.spec.ts:207, 371`; `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:293` | E2E-CONFIRMED |
| The cross, Escape and the end of the time close the card and report it unanswered; no time set means it waits | `notification-card.spec.ts:262`; `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:229, 250, 285` | E2E-CONFIRMED |
| Answer runs the plugin's action, an error names the plugin (scenario) | `notification-card.spec.ts:207`; `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:171, 209` | E2E-CONFIRMED |
| Double click answers one card, not the next one in its place (scenario) | `notification-card.spec.ts:282` | E2E-CONFIRMED |
| Enter on an answer, held or not, confirms no dialog and opens no selected item (scenario) | `notification-card.spec.ts:299, 313, 329` | E2E-CONFIRMED |
| Same id updates and restarts the time, another id replaces (scenario) | `packages/client/src/store/__tests__/PluginStore.notificationCards.test.ts:81`; `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:250` | UNIT-CONFIRMED |
| Time runs out while the card waits for a place (scenario) | `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:269` | UNIT-CONFIRMED |
| Closed by the plugin by its id, not reported (scenario) | `notification-card.spec.ts:230`; `packages/client/src/store/__tests__/PluginStore.notificationCards.test.ts:101`; `packages/client/src/helpers/plugins/__tests__/utils.test.ts:146, 174` | E2E-CONFIRMED |
| Card above an open dialog, answered without closing it (scenario) | `notification-card.spec.ts:245` | E2E-CONFIRMED |
| Cards scroll on a low screen and leave room for a toast (scenario) | `notification-card.spec.ts:371` | E2E-CONFIRMED |
| Card that cannot be drawn is left out, the others stay (scenario) | `packages/client/src/components/PluginNotificationCards/__tests__/PluginNotificationCards.test.tsx:198` | UNIT-CONFIRMED |
| Card gone with the plugin that is switched off or hides itself (scenario) | `packages/client/src/store/__tests__/PluginStore.notificationCards.test.ts:114, 125` | UNIT-CONFIRMED |
| Cards gone when the plugin list is loaded anew (scenario) | `packages/client/src/store/__tests__/PluginStore.notificationCards.test.ts:139` | UNIT-CONFIRMED |
| **Plugin sections in the Copy window** | | |
| Section after the portal's own; a file copied to its folder; the plugin's message and the closed window; Copy here off where the plugin refuses it | `files-selector.spec.ts:274` | E2E-CONFIRMED |
| Files and folders given to the plugin with the chosen folder; the window closed only when it finishes, not when the user left it; the plugin's methods called on its own item | `packages/client/src/components/FilesSelector/__tests__/usePluginSections.test.tsx:159, 181, 218` | UNIT-CONFIRMED |
| Failed copy: the plugin's error, the window kept | `files-selector.spec.ts:331`; `packages/client/src/components/FilesSelector/__tests__/usePluginSections.test.tsx:206` | E2E-CONFIRMED |
| Search by the plugin, a failed one keeps the folder; folder, search and next page asked with their request | `files-selector.spec.ts:386`; `packages/client/src/components/FilesSelector/__tests__/usePluginSections.test.tsx:109` | E2E-CONFIRMED |
| Section that fails to load goes back to the list of sections | `files-selector.spec.ts:408` | E2E-CONFIRMED |
| Role, device and people filters; order by plugin; a changed and a removed section; a plugin that is switched off | `packages/client/src/store/__tests__/PluginStore.filesSelector.test.ts:108, 123, 142, 165` | UNIT-CONFIRMED |
| No section in the Move window | `files-selector.spec.ts:422` | E2E-CONFIRMED |
| No section when copying from a private room, or with a private room or its file selected | `packages/client/src/components/FilesSelector/__tests__/utils.test.ts:160, 166` | UNIT-CONFIRMED |
| None of these sections in a selector a plugin opens | `packages/client/src/components/PluginSelector/PluginFilesSelector/__tests__/PluginFilesSelector.test.tsx:123` | UNIT-CONFIRMED |
| Section icon in the portal's colour where the SVG asks for it | `files-selector.spec.ts:311`; `packages/client/src/components/FilesSelector/__tests__/usePluginSections.test.tsx:96` | E2E-CONFIRMED |
| **Entries of a plugin's section** | | |
| Files and disabled folders greyed out, not opened | `files-selector.spec.ts:274` | E2E-CONFIRMED |
| New folder where the plugin offers it, created in the open folder, listed and opened; a refused one with the plugin's error | `files-selector.spec.ts:346`; `packages/client/src/components/FilesSelector/__tests__/usePluginSections.test.tsx:141` | E2E-CONFIRMED |
| **Plugin's own sections in the selector it opens** | | |
| A file of the section given to the section with its folder; a disabled folder greyed out; submit off until a file is selected where the plugin refuses the folder | `files-selector.spec.ts:448`; `packages/client/src/components/PluginSelector/PluginFilesSelector/__tests__/PluginFilesSelector.test.tsx:129` | E2E-CONFIRMED |
| Several files ticked in folders of the section given together, their number on the button; those ticked in the portal not mixed with them | `files-selector.spec.ts:472, 504` | E2E-CONFIRMED |
| A portal file chosen after a visit to the section given to the selector's own callback | `files-selector.spec.ts:527` | E2E-CONFIRMED |
| **Entries on the Home page** | | |
| Cards, page or own action, widgets, captioned block, disabled plugin | `workspace-app.spec.ts:104, 129, 143, 495, 528, 545, 578, 609, 671` | E2E-CONFIRMED |
| A card opens the first named section the reader can enter, Developer Tools only for those who can open it | `packages/client/src/pages/Dashboard/__tests__/utils.test.ts:48-85` | UNIT-CONFIRMED |
| **Entries in Developer Tools** | | |
| Sidebar entries after the portal's own tools, for an item that names the section | `article-navigation.spec.ts:403, 431` | E2E-CONFIRMED |
| Overview card after the portal's own, page or own action, none for an item outside the section (scenario) | `article-navigation.spec.ts:447, 472` | E2E-CONFIRMED |
| **Plugin samples on the Integration tab** | | |
| Link to the Plugin SDK page, no upload, the samples listed | `plugins.spec.ts:247` | E2E-CONFIRMED |
| Go to repo only for an http or https homepage | `packages/client/src/pages/PortalSettings/categories/developer-tools/PluginSDK/sub-components/PluginsList/__tests__/utils.test.ts:85` | UNIT-CONFIRMED |
| Documentation link; the repository opens in a new tab | `packages/client/src/pages/PortalSettings/categories/integration/Plugins/index.tsx:121, 167` | CODE-ONLY |
| **Plugin themes** | | |
| Chosen plugin theme drawn over its base in the theme's colours | `theme.spec.ts:160, 194` | E2E-CONFIRMED |
| Palette by role: unknown roles and values that are not colours dropped; invalid theme not offered | `helpers/theme.test.ts:68, 74, 88, 95` | UNIT-CONFIRMED |
| Every colour of a role the base paints repainted, component variables included; roles without a colour keep the base | `helpers/theme.test.ts:172, 183, 189, 196, 237, 265, 282`; `packages/client/src/components/ThemeProviderWrapper/__tests__/usePluginTheme.test.ts:74, 85, 94, 106, 121` | UNIT-CONFIRMED |
| Colours of the theme object | `helpers/theme.test.ts:202, 309, 316`; `packages/shared/store/SettingsStore.themePaint.test.ts:59, 74` | UNIT-CONFIRMED |
| Accent kept | `helpers/theme.test.ts:237, 336` | UNIT-CONFIRMED |
| Palette from the plugin settings; status update reads the themes again | `store/PluginStore.initSettings.test.ts:235, 245, 259` | UNIT-CONFIRMED |
| No plugin theme in an Embed SDK frame | `helpers/theme.test.ts:436` | UNIT-CONFIRMED |
| **Plugin theme while plugins load** | | |
| Cached colours while the account or the plugins load; the base once the list has loaded without the theme | `helpers/theme.test.ts:354, 365, 378, 391, 400, 408, 419, 427` | UNIT-CONFIRMED |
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
