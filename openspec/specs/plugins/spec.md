# plugins Specification

## Purpose

Defines how the web client manages web plugins on the Plugin SDK page of Developer Tools: the workspace plugins, the
plugins a member adds for themselves (personal plugins) and, for an administrator, the members' ones; what the
Plugins tab of Integration offers; and how a running plugin extends the client: the entries it adds to context menus,
the main button, the sidebar, the rooms in the list, the profile, the portal settings, the info panel and the Home
page, the files and events it handles, the dialogs and selectors it opens, the sections it adds to the Copy window,
and who sees each of its entries.

Server counterpart: `../server/openspec/specs/plugins` (installation-wide switches, listing, upload, package rules,
switching, stored settings, deletion, change events) and, for personal plugins, the open server change
`personal-web-plugins` (`../server/openspec/changes/personal-web-plugins/specs/plugins`). Operations called:
`getWebPlugins`, `getWebPlugin`, `addWebPluginFromFile`, `updateWebPlugin`, `deleteWebPlugin` (all but `getWebPlugin`
with `personal=true` for one's own plugins), `getMembersWebPlugins`, `setMemberWebPlugin`, `deleteMemberWebPlugin`.

Out of scope: the plugin SDK package itself; the profile menu's placement of plugin entries (`app-shell`); who reaches
the settings and Developer Tools (`user-type-permissions`, `access-settings`).

Implementation: the Plugin SDK page of `categories/developer-tools`, the Plugins tab of `categories/integration`, the
plugin store and `packages/client/src/helpers/plugins` of the client.

## Requirements

### Requirement: The plugins page

The Plugin SDK page SHALL list in one table an administrator's workspace plugins, their own and the members' ones with
their authors, and a member who is not an administrator only their own. The table SHALL be sorted by name by default
and re-sorted by its Name, Author, Access and Modified columns, Access putting workspace plugins before personal ones;
it SHALL keep the columns chosen in its settings after a reload and show a plugin's description while its name is
focused or hovered.

#### Scenario: A member's own list

- **WHEN** a member who is not an administrator opens the Plugin SDK page
- **THEN** only the plugins they added for themselves are listed, with no workspace plugin

#### Scenario: A window too narrow for the columns

- **WHEN** the table has no room for its columns and keeps only the names and the switches
- **THEN** each plugin's author, access and version stand under its name, their whole line told on hover, and an
  incompatible plugin is marked next to its name

#### Scenario: The version column hidden

- **WHEN** a user hides the version column of the table
- **THEN** an incompatible plugin is marked next to its name instead

### Requirement: Uploading a plugin

Where uploads are allowed, an administrator and, while personal plugins are on, any member but a guest SHALL upload a
`.zip` by button or drop; other files SHALL be refused (`Common:NotSupportedFormat`). An administrator SHALL choose
the workspace or Personal, with no choice while personal plugins are off or the archive has no readable manifest; a
member's upload SHALL be for them alone. Where the AI chat makes plugins, Create with AI SHALL take the upload
button's place, upload left as a link.

#### Scenario: Personal upload by an administrator

- **WHEN** an administrator uploads a plugin package and chooses Personal
- **THEN** the plugin is installed for the administrator alone and listed among their own plugins

### Requirement: Upload results

An upload SHALL report success (`PluginLoadedSuccessfully`), a failed load (`PluginLoadFailed`), a failed
initialization (`PluginInitFailed`) or an incompatible SDK version (`PluginIsNotCompatible`). Before an
administrator's choice of who uses a plugin, the dialog SHALL warn that the choice cannot be changed later
(`UploadPluginAccessWarning`).

#### Scenario: Upload

- **WHEN** an administrator uploads a plugin package where uploads are allowed
- **THEN** the plugin appears in the list

### Requirement: Switching, configuring and deleting a plugin

Only an administrator SHALL switch, set up and delete workspace plugins, deleting where the installation allows it
and a system plugin only on a server installation; a member SHALL manage their own. Switching a workspace or a member's
plugin SHALL be confirmed, one's own not. Settings SHALL be offered for a plugin that declares them and is on, saved
and shown again on reopening; deletion SHALL be confirmed (`DeletePluginDescription`). A switch in another session
SHALL apply here.

#### Scenario: Saved settings

- **WHEN** an administrator changes a plugin's settings, saves and reopens the dialog
- **THEN** the dialog shows the saved values

### Requirement: Personal plugins

A member's own plugins SHALL load for them alone while personal plugins are on; like every plugin, none SHALL load once
the paid period is over. A workspace plugin with the same name or global SHALL shadow one: shown off with a note
naming the workspace plugin's version or that it is off, not switchable or set up, but deletable; deleting that
workspace plugin SHALL bring it back. A change made in another tab SHALL apply here, new domains asking for a reload.

#### Scenario: Shadowed by a workspace plugin

- **WHEN** a workspace plugin takes the name of a plugin a member added for themselves
- **THEN** the member's plugin is shown off, cannot be switched on, and can still be deleted

### Requirement: Members' plugins for an administrator

While personal plugins are on, an administrator SHALL see the members' plugins with their authors, switch one that no
workspace plugin shadows off or on for that member alone and delete it after a confirmation naming the plugin and the
member, with no settings offered. The list SHALL be read again when a member's plugin changes elsewhere or the connection returns, and a
refused change SHALL leave what the server has.

#### Scenario: Switching a member's plugin

- **WHEN** an administrator switches off a member's plugin and confirms
- **THEN** the plugin is off for that member, and the same plugin name of another member is left as it is

### Requirement: Code of a plugin that is off

The client SHALL load a plugin's code only while the plugin is on. A plugin that is off SHALL be listed from the
portal's record and run none of its code, whether it is listed when the portal loads or uploaded switched off;
switching it on SHALL load its code then, and a load failure found at that moment SHALL mark it as a broken plugin.
A plugin switched off again while its code loads SHALL stay off once the load ends.

#### Scenario: Plugin listed off

- **WHEN** the portal loads with a plugin that is off
- **THEN** the plugin is listed, and none of its code is loaded until it is switched on

#### Scenario: Switched off while its code loads

- **WHEN** a plugin that is off is switched on and switched off again before its code has loaded
- **THEN** the plugin stays off once its code has loaded, and adds nothing to the client

### Requirement: Broken plugins

A plugin that fails to load SHALL stay in the list marked with an icon whose tooltip names the cause; it SHALL be
switched off but not back on; its information SHALL report the failure, and its menu SHALL offer deletion but not
its settings. A plugin whose initialization fails SHALL be marked but stay switchable, and the mark SHALL survive
switching it off and on until a start succeeds. A broken plugin SHALL add nothing to the client.

#### Scenario: Missing package

- **WHEN** a plugin's bundle imports a package the portal does not provide
- **THEN** the plugin is listed with a load-error icon naming that package

### Requirement: Language of a plugin

A plugin's name and description SHALL follow the user's language where the plugin translates them, taking another
region of that language before falling back to the texts of its manifest.

#### Scenario: Unsupported language

- **WHEN** a user whose language the plugin does not translate opens the plugins page
- **THEN** the plugin's name and description are shown in English

#### Scenario: Another region of the language

- **WHEN** the interface language is a region the plugin does not translate and it translates another region of it
- **THEN** the plugin's name and description are shown in that other region's texts

### Requirement: Who sees a plugin's entries

An entry of a plugin SHALL be shown only to the user types it lists and, when it lists users or groups, only to those
users and members of those groups; an empty list SHALL show it to nobody, and an entry SHALL be withheld while no user
is loaded. Entries of several plugins SHALL be ordered by plugin name, numbers compared as numbers.

#### Scenario: Outside the lists

- **WHEN** a user who is neither listed nor in a listed group opens the client
- **THEN** none of that plugin's restricted entries are shown

### Requirement: Context menu and main button entries

A plugin SHALL add entries to the context menu of the file types it names, nested under More options when it gives
children, and group actions SHALL appear only when several items are selected. It SHALL add entries, also nested, to
a More submenu of the main button.

#### Scenario: Group action

- **WHEN** a user selects several files and opens the context menu
- **THEN** the plugin's group action is offered, and it is not offered for a single file

### Requirement: Entries in the menus of Accounts

A plugin SHALL add entries to the menu of the members, guests and groups its entry names: in the lists of Accounts, in
the info panel and on a group's own page. Its group actions SHALL be offered only when several are selected and the
entry is meant for each of them. An entry that names none of these types SHALL stay out of Accounts, and one that names
only them SHALL stay out of files and rooms. A submenu entry that names no types at all SHALL follow its parent.

#### Scenario: Entry for members

- **WHEN** a user opens the menu of a member and then of a guest
- **THEN** an entry meant for members is offered for the member and not for the guest

#### Scenario: Several accounts

- **WHEN** a user selects two members and opens the context menu
- **THEN** the plugin's group action is offered and gets both of them, and its entries for one account are not offered

#### Scenario: Group without other actions

- **WHEN** a Room admin selects a group and opens its menu in the info panel
- **THEN** the menu has the plugin's entry alone, and there is no menu when no plugin adds one

#### Scenario: Submenu on a phone

- **WHEN** a user opens a plugin's submenu in the info panel's menu of a member on a phone and presses Back
- **THEN** the other entries of the menu are shown again

### Requirement: Sidebar entries and plugin pages

A plugin SHALL add buttons and navigation items to the sidebars of the sections it names, open its page from an item
or by its address, mark the open item, and SHALL NOT be reachable from a section it does not appear in or by an
unknown item. Its widget SHALL sit above the navigation, one per sidebar by plugin name, and in a collapsed sidebar
open from its icon. An item or widget that names no section SHALL appear in Files, Accounts and Settings, not in
Developer Tools.

#### Scenario: Unknown item

- **WHEN** a user opens a plugin page address with an item key no plugin owns
- **THEN** the client navigates away from the plugin route

### Requirement: Navigation sub-items

A plugin's navigation item SHALL show its sub-items one level deep in its sub-menu, in the plugin's order, like the
portal's own sections; each SHALL open its own page and be marked while open, get the Home page and Developer Tools
cards an item gets, and exist only while the item itself is shown and only in the item's sections, its own `appears`
narrowing them. A sub-item that repeats the key of an item or of an earlier sub-item of its plugin SHALL be left out.

#### Scenario: Sub-item of a hidden item

- **WHEN** a plugin's navigation item is hidden from the user or from the section and has sub-items
- **THEN** none of its sub-items is shown there, and their page addresses do not open

#### Scenario: Sub-item with its item's key

- **WHEN** one of a navigation item's sub-items has the key of the item itself
- **THEN** the item and its other sub-items are shown, and that sub-item is not

### Requirement: Plugin counters and notifications

A plugin's sidebar entry or sub-item SHALL show the counter its plugin sets, and none for `0` or an empty one. When it
has notifications, its counter SHALL open a panel of the plugin's messages as plain text, by day, the newest first; a
click on a message SHALL close the panel and run its action, and Mark read SHALL be left to the plugin. When a plugin
fails or does not answer, its panel SHALL close with an error toast.

#### Scenario: Messages of a sub-item

- **WHEN** a user opens the counter of a navigation sub-item and marks its messages read
- **THEN** the panel lists the sub-item's own messages, and only its own counter is cleared by its plugin

#### Scenario: Attachment of a message

- **WHEN** a user clicks the attachment of a message, or the location icon next to it, and the plugin gave it an action
- **THEN** the panel closes and that action runs instead of the message's own

#### Scenario: Plugin that fails to load its messages

- **WHEN** a user opens the counter of an entry whose plugin fails to load its messages
- **THEN** the panel closes, a toast titled with the entry's label says `Common:SomethingWentWrong`, and the other
  entries' panels still open

#### Scenario: Messages that cannot be drawn

- **WHEN** a plugin returns an empty entry, or a title that is not text
- **THEN** the plugin counts as failed, and the page around the panel keeps working

### Requirement: Plugin messages in the portal's sections

A plugin SHALL add its messages to the badge of Files, Rooms, Forms or AI Chat, not Private, for the people its
filters name. The badge SHALL show the messages and the new files as one number, and appear without new files too. Its
panel SHALL list each plugin's messages under the plugin's label, by plugin name, above the new files: the three
newest and the rest behind `Common:AndMore`. A plugin that fails SHALL be left out with an error toast.

#### Scenario: Section without new files

- **WHEN** a plugin counts 4 messages for Rooms and no room has new files
- **THEN** the Rooms badge shows 4 and its panel lists the plugin's messages only

#### Scenario: Messages still loading

- **WHEN** a user opens the panel while a plugin that counts 5 messages is still loading them
- **THEN** the plugin's group shows three placeholder rows and a line for the rest

#### Scenario: Only plugin of a section without new files fails

- **WHEN** a user opens the badge of a section that has no new files and its only plugin fails to load its messages
- **THEN** the panel closes, with the plugin's error toast

#### Scenario: New files that fail to load

- **WHEN** a user opens the badge of a section whose new files fail to load while a plugin's messages do load
- **THEN** an error toast is shown, the messages stay, and Mark read marks only them

### Requirement: Plugin messages on the rooms in the list

A plugin SHALL add a number of its own to a room in the list, shown as one with the room's new files and without them
too, but not on a private room, a template, an archived room, an item of AI Chat or a public room opened by link. The
panel that opens from it SHALL list the plugin's messages about that room only, above its new files, and Mark read
there SHALL leave them as they are.

#### Scenario: Unread messages of a room's chat

- **WHEN** a plugin counts 3 for one room and 1 for another, and neither has new files
- **THEN** the rows show 3 and 1, and the panel of the first room lists its messages and not those of the second

### Requirement: Marking a section's plugin messages read

Mark read in a section's panel SHALL mark its new files and every loaded plugin's messages, and SHALL be absent when
the section has neither new files nor a plugin that marks its messages. A plugin that fails to mark its messages SHALL
get an error toast and SHALL NOT keep the files unread. In a panel that lists files by room Mark read SHALL wait until
they are listed.

#### Scenario: Plugin that fails to mark its messages

- **WHEN** a user marks a section read and the plugin's own marking fails
- **THEN** the new files are marked read, the panel closes and a toast says `Common:SomethingWentWrong`

### Requirement: Plugin badges on the rooms

A plugin SHALL put a badge on the rooms it names, for the people its filters name: an icon, a short label and a
tooltip, beside the room's own badges. Tiles SHALL leave out a label that is a text, phones every label. A click SHALL
run the plugin's action and leave the room closed. Private rooms, room templates, archived rooms and AI Chat's items
SHALL have none. When a room has several, the first by plugin name SHALL be shown and the rest open from a counter.

#### Scenario: Badge that changes

- **WHEN** a user clicks the badge of a room and its plugin sets another label
- **THEN** the badge shows the new label, and the user stays in the list of rooms

#### Scenario: Badges of two plugins

- **WHEN** two plugins put a badge on the same room
- **THEN** the room shows one badge and `+1`, and a click on `+1` lists the other one by its tooltip with its action

#### Scenario: Badge without an action

- **WHEN** a user clicks or double-clicks a badge its plugin gave no action
- **THEN** the click shows the badge's tooltip, and the room is neither selected nor opened

#### Scenario: Counter from the keyboard

- **WHEN** a user presses Enter on the counter
- **THEN** the other badges open and none of their actions runs until Enter is pressed on one of them

#### Scenario: Action that fails

- **WHEN** the action of a badge fails
- **THEN** a toast titled with the plugin's name says `Common:SomethingWentWrong`

### Requirement: Profile entries

A plugin SHALL add entries to the profile menu, a tab to the profile after the portal's own that opens by its address
once plugins load, and rows to the profile card after the portal's own; an address of a tab no plugin owns SHALL open
the Login tab.

#### Scenario: Plugin tab by address

- **WHEN** a user opens the address of a plugin's profile tab
- **THEN** the tab opens once the plugins have loaded

### Requirement: Portal settings tabs

A plugin SHALL add tabs to the Customization, Security, Backup, Integration and AI sections of the portal settings,
after the section's own tabs, each opening at its own address once plugins load; an address of a tab no plugin owns
SHALL open the section's first tab. A tab's key SHALL NOT change the section's header, tab or access rules, and a
personal plugin SHALL add no settings tab.

#### Scenario: Key named like a portal tab

- **WHEN** a user opens the address of a plugin's Security tab whose key holds the name of a portal tab
- **THEN** the plugin's tab opens under the Security header

#### Scenario: Unknown settings tab

- **WHEN** a user opens a plugin tab address of Backup that no plugin owns
- **THEN** the client opens the first tab of Backup

#### Scenario: Member without settings access

- **WHEN** a user who is neither the owner nor an administrator opens a plugin tab address of a settings section
- **THEN** the client shows the 401 page

### Requirement: Info panel tabs and widgets

A plugin SHALL add info panel tabs for the items and file types it names, showing its content when the tab is chosen,
and widgets under the title of such an item that scroll with its content, one under another by plugin name, on every
tab of the portal or only on the portal tabs a widget names, and on no plugin tab. A widget SHALL NOT be shown where
plugin tabs are not: for several items, in the Trash, for a room template, an agent or a private item.

#### Scenario: Image tab

- **WHEN** a user opens the info panel of a document
- **THEN** a plugin tab meant for images is not shown

#### Scenario: Widget for rooms

- **WHEN** a user opens the info panel of a room and then of a file
- **THEN** a plugin widget meant for rooms is shown under the room's title and not for the file

#### Scenario: Widget for some tabs

- **WHEN** a user switches from the Details tab to the History tab of an item whose plugin widget names only Details
- **THEN** the widget is shown on Details and not on History

#### Scenario: Widget on a plugin tab

- **WHEN** a user switches from the Details tab to a plugin tab of an item a plugin widget is meant for
- **THEN** the widget is shown on Details and not on the plugin tab, whichever plugin the tab and the widget come from

#### Scenario: Widget that grows later

- **WHEN** a plugin widget above the members of a room grows after they are shown, and the user scrolls them
- **THEN** every member in view is shown, with no empty place in the list

### Requirement: Info panel widgets of accounts and groups

A plugin SHALL show widgets under the name of a selected member, guest or group in the info panel, above its data, for
the types a widget names, one under another by plugin name. A widget, and a dialog it opens, SHALL know whom it is
shown for. A widget that names none of these types SHALL NOT be shown for them.

#### Scenario: Widget for members

- **WHEN** a user selects a member and then a guest with the info panel open
- **THEN** a widget meant for members is shown under the member's name and not for the guest

#### Scenario: Widget above the members of a group

- **WHEN** a widget of a group grows after the group's members are shown, and the user scrolls them
- **THEN** every member in view is shown, with no empty place in the list

### Requirement: Files and events a plugin handles

A plugin SHALL handle a click on the file types it registers instead of the client, take part in the media viewer for
the media it registers, and receive the portal events it listens to, such as file and room creation.

#### Scenario: Click on a registered file type

- **WHEN** a user clicks a PDF file that a plugin registered
- **THEN** the plugin's action runs instead of the client's

### Requirement: What a plugin can show

A plugin SHALL be able to open dialogs, a create dialog, base, file, room, group and user selectors, an embedded page
exchanging messages with the client, a floating progress of its operations in Files, Settings and Developer Tools, and
toasts; to call the portal API; and to navigate and open the info panel on a portal tab (Metadata included) or one of
its own. Its file selector SHALL NOT offer the AI chat section unless the plugin asks for it.

#### Scenario: Room selector

- **WHEN** a plugin opens the room selector and the user picks a room and submits
- **THEN** the plugin receives the room and the selector closes

#### Scenario: AI chat in the file selector

- **WHEN** a plugin opens the file selector without asking for the AI chat
- **THEN** the AI chat section is not offered

### Requirement: Notification cards of plugins

A plugin SHALL be able to ask the user for an answer on any page of the client with a card in the top corner: a picture,
a title, a text and up to two buttons. The card SHALL NOT block the page or take the focus. A plugin has one card at a
time, and the cards of at most three plugins are shown, with the toasts under them. A button or the plugin itself closes
the card; the cross, Escape and the end of its time also report that it got no answer.

#### Scenario: Answer to a card

- **WHEN** the user presses a button of the card
- **THEN** the card closes and the plugin's action for that button runs, or an error names the plugin if it fails

#### Scenario: Double click on an answer

- **WHEN** the user double-clicks a button of a card and the next card takes its place
- **THEN** only the first card is answered

#### Scenario: Enter on an answer

- **WHEN** the user answers a card with Enter, even if the key is held down
- **THEN** a dialog that is open or that the answer opens is not confirmed, and the selected item is not opened

#### Scenario: Card shown again

- **WHEN** a plugin shows a card with the same id, and then one with another id
- **THEN** the first updates the card on the screen and starts its time over, the second replaces it

#### Scenario: Time of a waiting card

- **WHEN** the time of a card runs out while the card waits for a free place
- **THEN** the card is reported as unanswered and never appears

#### Scenario: Answered in another tab

- **WHEN** the plugin closes its card by its id
- **THEN** the card disappears and is not reported as unanswered

#### Scenario: Card over an open dialog

- **WHEN** a plugin shows a card while a dialog is open
- **THEN** the card stands above the dialog, and an answer to it leaves the dialog open

#### Scenario: Cards on a low screen

- **WHEN** the cards do not fit the height of the window
- **THEN** they scroll, and a toast under them stays in the window

#### Scenario: Card that cannot be drawn

- **WHEN** a plugin passes a card the client fails to draw
- **THEN** that card is left out, and the page and the other cards stay

#### Scenario: Plugin switched off

- **WHEN** the plugin is switched off or hides itself
- **THEN** its card disappears, and it can show no more of them

#### Scenario: Plugins loaded anew

- **WHEN** the plugin list is loaded anew, as after a change of the profile language
- **THEN** the cards on the screen disappear, and the plugins can show new ones

### Requirement: Plugin sections in the Copy window

A plugin SHALL add its sections to the root of the Copy window after the portal's own, for the people its filters
name. The portal SHALL list the folders and files the plugin returns, ask it again for a folder, a search and the next
page, and offer Copy here where the plugin allows it. The plugin SHALL copy the selection itself. No other window
SHALL list these sections, nor SHALL the copying of anything private.

#### Scenario: Copy to a folder of the plugin

- **WHEN** a user opens a folder of the plugin's section and presses Copy here
- **THEN** the plugin gets the selected files and folders with that folder, and the window closes when it finishes

#### Scenario: Plugin that fails to copy

- **WHEN** the plugin's copying ends in an error
- **THEN** the plugin's error is shown and the window stays open on the folder

#### Scenario: Section that does not load

- **WHEN** a user opens a section and the plugin fails to return its folders
- **THEN** the plugin's error is shown and the window goes back to the list of sections

#### Scenario: Search that fails

- **WHEN** the plugin fails to answer a search in an open folder
- **THEN** the plugin's error is shown and the folder keeps its list

### Requirement: Entries of a plugin's section

A disabled entry of a plugin's section, and in the Copy window every file, SHALL be shown greyed out and SHALL NOT
open. `Common:NewFolder` SHALL be offered only in a section whose plugin can create folders, and not in a folder
where the plugin refuses it.

#### Scenario: Folder created

- **WHEN** a user names a new folder in a plugin's section and the plugin creates it
- **THEN** the folder joins the list and can be opened and copied to

#### Scenario: Folder refused

- **WHEN** the plugin does not create the folder
- **THEN** the plugin's error is shown and nothing joins the list

### Requirement: Plugin's own sections in the selector it opens

The file selector a plugin opens SHALL list after the portal's sections those the plugin passes to it, and no others
of any plugin. Where the selector picks files, a file of such a section can be selected too, and several of them where
the selector takes several. The choice made in the section SHALL be given to the section, and the choice made in the
portal's sections to the selector's own callback; the two SHALL NOT be mixed.

#### Scenario: File of the plugin's section

- **WHEN** a user selects a file in the plugin's section of its selector and confirms
- **THEN** the plugin gets that file and the folder it is in

#### Scenario: Several files of the plugin's section

- **WHEN** a user ticks files in several folders of the section and confirms
- **THEN** the button tells how many files of the section are ticked, and the plugin gets all of them

#### Scenario: File of the portal after a visit to the section

- **WHEN** the user goes back to the list of sections and selects a file of the portal instead
- **THEN** the plugin gets the portal's file, and nothing of its section

### Requirement: Entries on the Home page

A plugin's navigation item with a card SHALL join the apps block of the Home page and open its page or run its own
action, and its widget SHALL be a Home page block; both SHALL follow the plugin's access lists, and a disabled plugin
SHALL add nothing.

#### Scenario: Disabled plugin

- **WHEN** an administrator switches a plugin off
- **THEN** its card and widget leave the Home page

### Requirement: Entries in Developer Tools

A plugin's navigation item that names Developer Tools SHALL appear in its sidebar after the portal's own tools, and
with a Developer Tools card SHALL join the overview after the portal's own cards and open its page or run its own
action; an item that does not name Developer Tools SHALL get no card there.

#### Scenario: Card of an item outside Developer Tools

- **WHEN** a plugin's navigation item has a Developer Tools card but names only Files
- **THEN** the Developer Tools overview shows no card for it

### Requirement: Plugin samples on the Integration tab

The Plugins tab of Integration SHALL link to the Plugin SDK page and to the SDK documentation, offer no upload, and
list the sample plugins the installation ships, each with its icon, version and description; Go to repo SHALL be
offered only for a sample whose homepage is an http or https address and open it in a new tab.

#### Scenario: Sample repository

- **WHEN** a user presses Go to repo on a sample plugin
- **THEN** the sample's repository opens in a new tab

### Requirement: Plugin themes

A plugin with the `Theme` scope SHALL add interface themes, each drawn over the light or the dark theme with a
palette of colours by role: while the plugin is offered to the user, the portal SHALL paint everything its base
paints with the colour of a role with the palette's colour for it, except in a frame of the Embed SDK. Roles with no
colour value SHALL keep the base; the accent SHALL stay with the colour scheme of Appearance.

#### Scenario: Chosen plugin theme

- **WHEN** a user whose account has the plugin theme `sepia-theme:sepia` opens the portal and the plugin offers it
- **THEN** the portal shows the base theme with the theme's colours

#### Scenario: Component colours

- **WHEN** a ui-kit component declares its own colour variable with a palette colour of the base, such as the
  sidebar of the dark theme
- **THEN** the component shows the palette's colour for that role

#### Scenario: Palette from the plugin settings

- **WHEN** a plugin builds its theme palette from its settings and the portal gives it new settings through
  `setAdminPluginSettingsValue`
- **THEN** the portal reads the plugin's themes again and draws the chosen theme with the new palette, without a new
  upload of the plugin

#### Scenario: Status update

- **WHEN** a plugin with the `Theme` scope returns `Actions.updateStatus`
- **THEN** the portal reads its themes again

#### Scenario: Colours of the theme object

- **WHEN** a component takes a colour from the portal's theme object, such as the date column of the room list
- **THEN** it shows the palette's colour for the role of that colour in the base

#### Scenario: Embed SDK frame

- **WHEN** a user whose account has a plugin theme opens the portal in a frame of the Embed SDK
- **THEN** the frame shows the theme its host asks for, without the plugin theme

#### Scenario: Accent

- **WHEN** a plugin theme is drawn
- **THEN** the accent stays the one of the portal's colour scheme

#### Scenario: Invalid theme

- **WHEN** a plugin theme has no key, no label or a base other than light and dark
- **THEN** the portal does not offer it

### Requirement: Plugin theme while plugins load

While the account, the settings or the plugin list load, the portal SHALL draw the last applied colours of the chosen
plugin theme; once the list has loaded without the theme, it SHALL draw the base theme.

#### Scenario: Reload

- **WHEN** a user with a plugin theme reloads the portal
- **THEN** the theme's colours are drawn before the plugins have loaded

#### Scenario: Sign out

- **WHEN** a user with a plugin theme signs out
- **THEN** the cached colours are deleted, so the next account on the browser does not get them while it loads

#### Scenario: Plugin gone

- **WHEN** the plugin of the chosen theme is turned off or removed
- **THEN** the portal shows the base theme once the plugin list has loaded
