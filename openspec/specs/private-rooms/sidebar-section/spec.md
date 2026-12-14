# Private Rooms Sidebar Section Specification

## Purpose

Defines the Private section of the client sidebar. It covers:
- when the section exists and which lists it shows;
- how private rooms are kept out of the Rooms section while it exists;
- how private rooms are opened, left and created inside it;
- the rule that encryption never depends on the section;
- what a section built on the client alone cannot offer.

Implementation: packages/client/src/components/ClientArticleSidebar, packages/client/src/routes/client.js, packages/client/src/store/filesStore (fetch, mutations and socket helpers), packages/client/src/store/filesActionsStore (navigation and rooms helpers), packages/client/src/pages/Home (header, filter, body, useFiles, useQuickActions), packages/client/src/components/EmptyContainer, packages/client/src/helpers/{utils.js,articleNavigation.ts,quickActions.ts}, packages/shared/utils/{common.tsx,rooms.tsx}.

## Requirements

### Requirement: Sidebar item
The system SHALL show a top-level sidebar item labelled Common:Private while the section is available, to every user whose sidebar shows the Rooms tree. The item SHALL be placed after Forms (after Rooms when Forms is absent) and before AI Chat (Common:AIChat) when that item is shown. It SHALL have exactly one sub-item, Archive (Common:Archive).

#### Scenario: Section available
- **WHEN** the sidebar renders while the section is available and AI services are on
- **THEN** a Private item follows Forms and precedes AI Chat, and expanding it shows only the Archive sub-item

#### Scenario: Item clicked
- **WHEN** the user clicks the Private item
- **THEN** the private rooms list opens at `/encrypted/filter`

#### Scenario: Section not available
- **WHEN** the sidebar renders while the section is not available
- **THEN** no Private item is shown

### Requirement: Section addresses
The system SHALL serve these addresses:
- the list at `/encrypted/filter`;
- a private room or a folder inside one at `/encrypted/{id}/filter`, with or without `?folder={id}`;
- the archive at `/encrypted/archived/filter`;
- an archived private room or a folder inside one at `/encrypted/archived/filter?folder={id}`, the same form Rooms → Archive uses.

The sidebar SHALL highlight Private on the list and room addresses, and its Archive sub-item on the archive addresses.

#### Scenario: Archive address
- **WHEN** the user opens `/encrypted/archived/filter`
- **THEN** the archived private rooms are listed and the Archive sub-item under Private is highlighted

#### Scenario: Room address
- **WHEN** the user opens `/encrypted/{roomId}/filter` for a private room they belong to
- **THEN** the room contents are shown and the Private item is highlighted

#### Scenario: Room address without the folder parameter
- **WHEN** the user opens `/encrypted/{roomId}/filter` with no query for a private room they belong to
- **THEN** the address becomes `/encrypted/{roomId}/filter?folder={roomId}`, the room contents are shown, and no address names an undefined room

#### Scenario: Archived room address
- **WHEN** the user opens `/encrypted/archived/filter?folder={roomId}` for an archived private room they belong to
- **THEN** the room contents are shown and the Archive sub-item under Private is highlighted

### Requirement: Section lists only private rooms
The system SHALL request the section list with the section's search area (`PrivateRooms`), and its Archive as the shared Archive with the private filter. Both SHALL come from the address category, whatever search area or privacy filter the address query carries. A room without the private setting MUST NOT appear in either list.

#### Scenario: List opened
- **WHEN** the user opens the Private list
- **THEN** the rooms request names the section's search area and no privacy filter

#### Scenario: Address carries another privacy value
- **WHEN** the section list is opened with `searchArea=Active` or `privacyFilter=NotPrivate` in its address
- **THEN** the request still names the section's search area and no non-private room is listed

#### Scenario: Archive address carries the active search area
- **WHEN** `/encrypted/archived/filter?searchArea=Active` is opened
- **THEN** the request names the Archive area with the private filter, and only archived private rooms are listed

#### Scenario: Connected third-party room
- **WHEN** the user has a room on connected third-party storage
- **THEN** that room is never listed in the Private section

### Requirement: Rooms section never lists private rooms
The system SHALL request the Rooms list without a privacy filter, the server leaving private rooms out of the Rooms area, and Rooms → Archive with the non-private filter, since the shared Archive holds both, whether the Private section is available or not. A Rooms address whose search area is Any or one the client does not know SHALL be requested with the non-private filter as well. While the section is not available, private rooms SHALL NOT be listed anywhere in the client.

#### Scenario: Section available
- **WHEN** the user opens Rooms or Rooms → Archive while the section is available
- **THEN** the Rooms request carries no privacy filter, the Rooms → Archive request carries the non-private filter, and no private room is listed

#### Scenario: Section not available
- **WHEN** the user opens Rooms or Rooms → Archive while the section is not available
- **THEN** no private room is listed, and the requests carry the same filters as while the section is available

#### Scenario: Address asks Rooms for private rooms
- **WHEN** a Rooms address carrying `privacyFilter=Private` is opened while the section is available
- **THEN** the request carries no privacy filter and lists the Rooms root only

#### Scenario: Address with another search area
- **WHEN** a Rooms address carrying `searchArea=Any` is opened by a member of a private room
- **THEN** the request carries the non-private filter and no private room is listed

#### Scenario: Templates search under Rooms
- **WHEN** the Templates submenu of Rooms is opened, its address carrying `searchArea=Templates`
- **THEN** the request carries no privacy filter, as before

#### Scenario: Room group opened in Rooms
- **WHEN** a room group of the Rooms area is opened while the section is available
- **THEN** no private room is listed in it

#### Scenario: Room group editor in Rooms
- **WHEN** the user edits the room groups of the Rooms section while the Private section is available
- **THEN** private rooms are not offered for grouping

### Requirement: Scope holds on every request of a list
The system SHALL apply the section's search area to every rooms-list request of the Private list and its Archive, and the Rooms area to every request of the Rooms lists. That covers:
- the first page and further pages loaded on scroll;
- search, sorting and filter changes;
- refreshes after live updates;
- the refill requests made after rooms leave a list by archiving, restoring, deleting or leaving.

#### Scenario: Next page
- **WHEN** the user scrolls the Private list to load the next page
- **THEN** the next-page request names the section's search area

#### Scenario: Search in Rooms
- **WHEN** the user searches the Rooms list while the section is available
- **THEN** the search request names the Rooms area and no privacy filter

#### Scenario: Refill after archiving
- **WHEN** the user archives a room in a Private list that has more rooms than one page
- **THEN** the refill request names the section's search area and only private rooms move up into the list

#### Scenario: Restore from the archive
- **WHEN** the user restores a private room from Private → Archive
- **THEN** the user stays in Private → Archive, whose refreshed list names the section's archive and no longer contains the room

### Requirement: No Recent, Favorites, Templates or Trash under the section
The system SHALL NOT offer Recent, Favorites, Templates or Trash under the Private section, because private content never reaches them:
- favorites are withheld for it;
- deletion in a private room bypasses Trash;
- the server does not record encrypted files as recent;
- a private room cannot become a template.

#### Scenario: Section expanded
- **WHEN** the user expands the Private item
- **THEN** Archive is the only sub-item

### Requirement: Private rooms open inside the section
The system SHALL open a private room, and every folder inside it, under the section addresses while the section is available, whatever entry point led there. A Rooms address (`/rooms/shared/{id}/filter`, `/rooms/shared/filter?folder={id}` or `/rooms/archived/filter?folder={id}`) that turns out to hold a private room or one of its folders SHALL be replaced with its `/encrypted` counterpart. This SHALL hold even while the Rooms app is switched off.

#### Scenario: Room clicked in the section
- **WHEN** the user opens a room from the Private list
- **THEN** the address becomes `/encrypted/{roomId}/filter`

#### Scenario: Row link opened in a new tab
- **WHEN** the user opens a private room's row link in a new tab
- **THEN** the new tab opens `/encrypted/{roomId}/filter` directly

#### Scenario: Rooms address of a private room
- **WHEN** `/rooms/shared/{roomId}/filter` is opened for a private room while the section is available
- **THEN** the address is replaced with `/encrypted/{roomId}/filter` and the Private item is highlighted

#### Scenario: Archived room link
- **WHEN** `/rooms/archived/filter?folder={roomId}` is opened for an archived private room while the section is available
- **THEN** the address is replaced with `/encrypted/archived/filter?folder={roomId}`

#### Scenario: Row link of the Rooms list
- **WHEN** `/rooms/shared/filter?folder={roomId}`, the row link form of the Rooms list, is opened for a private room while the section is available
- **THEN** the address is replaced with `/encrypted/{roomId}/filter?folder={roomId}`, keeping the query, and the header shows the room's title, not the section name

#### Scenario: Open location from a feed
- **WHEN** the user picks "Open location" on a file that lies in a folder of a private room
- **THEN** the folder opens under `/encrypted/{folderId}/filter` with the Private item highlighted and the file highlighted

#### Scenario: Back from the editor
- **WHEN** the user closes the editor of a file in a private room through its back link
- **THEN** the file's folder opens under `/encrypted`

#### Scenario: Rooms app switched off
- **WHEN** an e-mail link to a private room under `/rooms/shared` is opened on a standalone portal where the Rooms app is off and the section is available
- **THEN** the room opens under `/encrypted` instead of the dashboard

#### Scenario: Rooms list with the Rooms app off
- **WHEN** a Rooms address that names no folder, such as `/rooms/shared/filter` or `/rooms/shared/{id}/filter` without `folder`, is opened on a standalone portal where the Rooms app is off and the section is available
- **THEN** the dashboard opens, as it does without the section, and the Rooms list is not shown

### Requirement: Section addresses are decided before the folder is shown
The system SHALL decide whether an address belongs to the Rooms or the Private section before showing the folder. A corrected address therefore:
- shows no Rooms state first;
- raises its notices, such as the missing-key warning, once;
- keeps the highlight that the entry point asked for;
- never alternates between the two sections.

Addresses inside an embedded frame SHALL be decided the same way, once the frame knows whether its host opted in.

#### Scenario: Cold link to a private room
- **WHEN** a member opens `/rooms/shared/{roomId}/filter` for a private room without keys on this device
- **THEN** the room appears under `/encrypted` without first showing Rooms, and the missing-key warning is shown once

#### Scenario: Section not available
- **WHEN** a Rooms address of a private room is opened while the section is not available
- **THEN** the room opens under Rooms and the address is not changed again

#### Scenario: Embedded frame
- **WHEN** a Rooms address of a private room is opened in the client inside an embedded frame while the section is available
- **THEN** the address is replaced with its `/encrypted` counterpart and the room opens there, as outside a frame

#### Scenario: Frame configuration arrives after the address
- **WHEN** an embedded frame whose host opted in is opened at a Rooms address of a private room and its configuration arrives after the folder was read
- **THEN** the address is replaced with its `/encrypted` counterpart and the room opens there, without being shown under Rooms first

#### Scenario: Superseded load
- **WHEN** the user navigates again before the folder behind a Rooms or Private address has been checked
- **THEN** the superseded load commits nothing, neither folder state nor loading state nor a highlighted file, and only the newer load ends the loading

### Requirement: Private section in an embedded frame
The system SHALL offer the Private section to the client running inside an embedded frame under the same availability as outside a frame once the frame's configuration carries the `privateRooms` opt-in. A frame opened at a `/encrypted` address SHALL show the Private list or the private room it names, and a frame that shows the menu SHALL show the Private item in it.

#### Scenario: Frame opened in the Private section
- **WHEN** a host embeds the client with the root path `/encrypted/` while the section is available
- **THEN** the frame shows the Private list and its requests name the section's search area (`searchArea=PrivateRooms`) and carry no privacy filter

#### Scenario: Frame showing the menu
- **WHEN** a host embeds the client with the menu shown while the section is available
- **THEN** the frame's menu contains the Private item

### Requirement: Navigation up and out stays in the section
The system SHALL take the user from a private room to the Private list, or to Private → Archive for an archived private room, whenever they go up or are sent away. That covers breadcrumbs, the back button and Backspace, leaving the room, losing access, and the no-access view. It SHALL NOT take them to the Rooms section.

#### Scenario: Back from a private room
- **WHEN** the user presses back or Backspace at the root of a private room opened from the section
- **THEN** the Private list at `/encrypted/filter` opens

#### Scenario: Leave a private room
- **WHEN** a member who is not an administrator leaves the private room they have open, alone or together with an owner change
- **THEN** the Private list opens, not the Rooms list

#### Scenario: Access to the open private room lost
- **WHEN** the user is removed from the private room they have open, or the server answers 403 for it
- **THEN** the Private list opens, not the Rooms list

#### Scenario: Removed from an archived private room
- **WHEN** the user loses access to an archived private room they have open
- **THEN** Private → Archive opens, not Rooms → Archive

#### Scenario: No-access view
- **WHEN** a `/encrypted` address leads to a room that no longer exists or cannot be opened
- **THEN** the no-access view names the Private section (Common:Private), and both its button and its automatic redirect lead to the Private list

#### Scenario: No-access view offers no room types
- **WHEN** the no-access view of a private room is shown under `/encrypted`
- **THEN** no tile or option for creating a room of the Rooms room types (Collaboration, Public, Custom, Virtual Data Room, from a template) is shown above it, and the redirect note reads as a sentence with the section name (Files:RoomAccessRedirectNote)

### Requirement: Non-private locations do not open inside the section
The system SHALL open a room without the private setting, or a folder outside private rooms, under its Rooms or Files address even when the link starts inside the Private section. A `/encrypted` address that holds such a location SHALL be replaced with the matching Rooms address.

#### Scenario: Hand-edited address
- **WHEN** the user opens `/encrypted/{roomId}/filter` for a room without the private setting
- **THEN** the address is replaced with `/rooms/shared/{roomId}/filter` and the Rooms item is highlighted

#### Scenario: New file of an ordinary room opened from the section
- **WHEN** the user, inside the Private section, opens the location of a new file of an ordinary room from the new-items panel of Rooms
- **THEN** the file's folder opens under its Rooms address directly, without passing through `/encrypted`

### Requirement: Section titles and path labels
The system SHALL show Common:Private as the header title of the section list, and as the page title the browser shows for it. The section's Archive SHALL show the same header as Rooms → Archive. Inside the section, the breadcrumb root SHALL read Common:Private instead of the title of the Rooms folder. Folders inside a private room SHALL keep the room's title row in the header, as in Rooms.

#### Scenario: Section list header
- **WHEN** the Private list is shown
- **THEN** the header title is Common:Private

#### Scenario: Browser tab title
- **WHEN** the Private list is shown
- **THEN** the browser tab reads Common:Private, not the title of the Rooms section

#### Scenario: Breadcrumb root in a private room
- **WHEN** the user opens the breadcrumbs of a folder inside a private room
- **THEN** their root reads Common:Private

#### Scenario: Folder inside a private room
- **WHEN** the user opens a folder inside a private room
- **THEN** the header shows the room's title row as it does for a folder inside an ordinary room

### Requirement: Private rooms are created from the section
The system SHALL open the create-room dialog directly on the Private room type, with the type locked, from every create entry point of the section:
- the header create button and the header "+" on an empty page;
- the mobile create button;
- "+ New" and the context menu of empty space in the list;
- the empty-state button;
- the Shift+R hotkey.

A user without the right to create rooms SHALL get none of these entry points.

#### Scenario: Room admin creates from the section
- **WHEN** a room admin with an encryption key presses the create button in the Private list
- **THEN** the create-room dialog opens on the Private room type with no type chooser and the type cannot be changed

#### Scenario: Hotkey in the section
- **WHEN** a room admin presses Shift+R on the Private list
- **THEN** the create-room dialog opens on the Private room type, not on the generic chooser

#### Scenario: User without the room-creation right
- **WHEN** a user of type User or Guest opens the Private list
- **THEN** no create entry point is offered and Shift+R does nothing

### Requirement: Quick actions in the section
The system SHALL NOT show a quick-action banner in the Private list: a private room is created with the create button of the section. No room type, room template or AI tile SHALL be offered there.

#### Scenario: Banner on a non-empty Private list
- **WHEN** a room admin opens a non-empty Private list with quick actions enabled in the profile
- **THEN** no quick-action banner is shown above the list

#### Scenario: Banner inside a private room
- **WHEN** the same user opens a private room from that list
- **THEN** the quick actions of the room are shown as file-operations, "Quick actions in private rooms", describes

### Requirement: Generic chooser does not offer the Private type
The system SHALL NOT offer the Private room card, or the Private type in the type dropdowns, in any create-room chooser opened outside the Private section. That covers the Rooms section, the dashboard and "+ New" in Rooms. The other room types SHALL be offered there as before.

#### Scenario: Create room in Rooms
- **WHEN** a room admin opens the create-room chooser from the Rooms section
- **THEN** the Private room card is absent and the other room types are offered

#### Scenario: Type dropdown after choosing a type
- **WHEN** the user opens the type dropdown of the create-room dialog started outside the section
- **THEN** the Private type is not offered

### Requirement: Encryption does not depend on the section
The system SHALL decide encryption, key checks, transfer rules and withheld actions from the private setting of the room and its folders, never from the section address. An address under `/encrypted` MAY withhold more than the folder data does, and SHALL NOT withhold less.

#### Scenario: Private room opened under Rooms
- **WHEN** a member opens a private room under `/rooms/shared` while the section is not available and uploads a file
- **THEN** the file is encrypted on the client exactly as under `/encrypted`, and the actions withheld in private rooms stay withheld

#### Scenario: Address adds a restriction
- **WHEN** the user is on the Private list, where no private room is open
- **THEN** the AI chat is still not offered, because the address withholds it

### Requirement: No AI chat in the section
The system SHALL NOT offer the AI chat button or any AI quick-action tile on a Private section address. That covers the list, its Archive, and the rooms and folders under both.

#### Scenario: Private list
- **WHEN** the user opens the Private list or Private → Archive
- **THEN** no AI chat button or AI tile is shown

### Requirement: Section filter
The system SHALL NOT offer the room-type group or the third-party storage group in the filter of the Private section list and its Archive. Search, owner, tags, quota and sorting SHALL work as in Rooms. The room-group controls SHALL be offered in the Private list as in Rooms, and SHALL NOT be offered in its Archive.

#### Scenario: Filter opened in the section
- **WHEN** the user opens the filter panel in the Private list
- **THEN** no room-type or storage options are offered, and owner and tags filters are available

#### Scenario: Room-group controls in the section
- **WHEN** the user opens the Private list while room grouping is on
- **THEN** the group chips of the section and the group management control are shown, with the groups of the Private section only

#### Scenario: Room-group controls in the archive
- **WHEN** the user opens Private → Archive
- **THEN** no room-group controls are shown

### Requirement: Section empty state
The system SHALL show the section empty state when the unfiltered list is empty and the user holds a key, is a guest, or the key list is not known, titled EmptyView:EmptyRootPrivateRoomsTitle, with the empty room illustration. Users who may create rooms SHALL see Common:PrivateRoomsListEmptyDescription and one action, Common:CreatePrivateRoom; others SHALL see EmptyView:EmptyRootPrivateRoomsUserDescription and no action. An empty filtered list SHALL show the nothing-found view.

#### Scenario: Room admin without private rooms
- **WHEN** a room admin opens an empty Private list
- **THEN** the empty state shows EmptyView:EmptyRootPrivateRoomsTitle, Common:PrivateRoomsListEmptyDescription and Common:CreatePrivateRoom as its only option, with no invite, import or AI entry

#### Scenario: User without private rooms
- **WHEN** a user of type User opens an empty Private list
- **THEN** the empty state shows EmptyView:EmptyRootPrivateRoomsUserDescription and no create button

#### Scenario: Illustration of the section
- **WHEN** any user opens an empty Private list
- **THEN** the illustration is the one of an empty private room, not the one of the Rooms section

#### Scenario: Rooms section unchanged
- **WHEN** a room admin opens an empty Rooms list
- **THEN** the illustration, the texts and the options of the Rooms empty state are shown as before

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:PrivateRoomsListEmptyDescriptionWithRecoveryKey is shown in the place of Common:PrivateRoomsListEmptyDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:PrivateRoomsListEmptyDescription is shown, word for word as before this change

### Requirement: Private archive empty state stays in the section
The system SHALL NOT offer a way to the Rooms section in the empty state of Private → Archive. An option to go back, when offered, SHALL open the Private list.

#### Scenario: Empty Private archive
- **WHEN** the user opens an empty Private → Archive
- **THEN** no option leads to the Rooms section; an option to go back, if offered, reads Common:GoToSection with the section name Common:Private and opens the Private list

### Requirement: No onboarding tour in the section
The system SHALL NOT start the Rooms onboarding tour, or show its stand-in rooms, on a Private section address.

#### Scenario: Pending Rooms tour
- **WHEN** a user whose Rooms tour has not run yet opens the Private list
- **THEN** the tour does not start there

### Requirement: Info panel in the section
The system SHALL make the info panel available on the Private section list, on its Archive and inside private rooms. It SHALL show the same views and tabs as for the same item in Rooms.

#### Scenario: Nothing selected on the list
- **WHEN** the user opens the info panel on the Private section list with nothing selected
- **THEN** the panel shows its nothing-selected view instead of staying empty

#### Scenario: Private room selected
- **WHEN** the user selects a private room in the section with the info panel open
- **THEN** the panel shows the room's details and members

### Requirement: Live updates respect the split
The system SHALL insert a room that arrives through a live update only into the open list whose privacy scope it matches. That covers a room created, restored or shared with the user. The client SHALL read the room's private setting from the room itself, because the live event does not carry it. A room that is not inserted SHALL NOT change the count of rooms of the open list.

#### Scenario: Invited to a private room
- **WHEN** another user adds the current user to a private room while the Rooms list is open and the section is available
- **THEN** the room is not inserted into the Rooms list, and it is listed in Private once that list is opened

#### Scenario: Ordinary room created in another tab
- **WHEN** the user creates a non-private room in another tab while the Private list is open
- **THEN** the room is not inserted into the Private list

#### Scenario: Count of the open list
- **WHEN** the user creates a private room in another tab while the Rooms list is open and the section is available
- **THEN** the count of rooms of the Rooms list does not change

### Requirement: E2E rooms entry points lead to the section
The system SHALL redirect `/e2e-rooms` to `/encrypted/filter`, and `/e2e-rooms?section=archive` to `/encrypted/archived/filter`, while the section is available. Launching the E2E rooms app SHALL open `/encrypted/filter`. No client page SHALL frame the SDK private surface.

#### Scenario: Old bookmark
- **WHEN** the user opens `/e2e-rooms` while the section is available
- **THEN** the address is replaced with `/encrypted/filter` and the native Private list is shown

#### Scenario: Archive bookmark
- **WHEN** the user opens `/e2e-rooms?section=archive` while the section is available
- **THEN** the address is replaced with `/encrypted/archived/filter`

### Requirement: Live updates skip rooms the user cannot read
The system SHALL read a room or folder that arrives through a live update without the forbidden handling, and SHALL drop the update silently when the read is refused or fails. A refused read is an expected outcome, not an error the user caused.

#### Scenario: Update of a room the user cannot read
- **WHEN** a live update names a new room whose read is refused while the user has the Rooms list open
- **THEN** no Access denied message is shown, the rights of the open list are not refreshed, and the room is not inserted

#### Scenario: Unreadable room renamed
- **WHEN** a live update reports the rename of a room whose read is refused while the user has the Rooms list open
- **THEN** no Access denied message is shown and the list is unchanged

### Requirement: Section availability follows the E2E rooms app
The system SHALL make the Private section available while the E2E rooms app is on for the portal, on a standalone portal and on any other. Until the state of the app is read, the section counts as available. For the client in an embedded frame, the frame configuration SHALL also carry the `privateRooms` property, read once that configuration has arrived. Switching the app on or off SHALL take effect without a reload.

#### Scenario: SaaS portal
- **WHEN** the page loads on a SaaS portal outside a frame, where the E2E rooms app is on
- **THEN** the Private section is available

#### Scenario: App off on a portal that is not standalone
- **WHEN** the page loads on a portal that is not standalone, where the E2E rooms app is off
- **THEN** the Private section is not available, and an address of the section is not opened before the state of the app is read

#### Scenario: Standalone portal with the app on
- **WHEN** the page loads on a standalone portal where the E2E rooms app is on
- **THEN** the Private section is available

#### Scenario: Frame configuration carries the opt-in
- **WHEN** the client runs in an embedded frame whose configuration carries `privateRooms: true`, on a portal where the E2E rooms app is on
- **THEN** the Private section is available once the configuration has arrived

#### Scenario: Frame configuration without the opt-in
- **WHEN** the client runs in an embedded frame whose configuration does not carry the opt-in
- **THEN** the Private section is not available in the frame

#### Scenario: App switched off on a standalone portal
- **WHEN** an administrator switches the E2E rooms app off while the section is shown
- **THEN** the section disappears without a reload, and private rooms are listed nowhere: the Rooms section leaves them out too

#### Scenario: App off, private room requested by id
- **WHEN** the address of a private room is opened while the E2E rooms app is off
- **THEN** the address opens under Rooms, the server answers that the room is not found, and nothing of the room is shown

### Requirement: Private addresses open in Rooms while the section is not available
The system SHALL open a `/encrypted` address under the matching Rooms address, keeping its query, when the section is not available. The list and room addresses map to `/rooms/shared`, and the archive addresses to `/rooms/archived`.

#### Scenario: Link opened while the section is not available
- **WHEN** a member of a private room opens `/encrypted/{roomId}/filter` on a standalone portal where the E2E rooms app is off
- **THEN** the address is replaced with `/rooms/shared/{roomId}/filter`

### Requirement: Apps catalog titles the E2E rooms app Private
The system SHALL title the E2E rooms app Common:Private in the apps catalog, the same label as the sidebar section. Its description stays Common:DashboardE2eRoomsDescription. The name "Rooms E2E" SHALL NOT appear anywhere in the client.

#### Scenario: Catalog on a standalone portal
- **WHEN** an administrator of a standalone portal opens the apps settings
- **THEN** the E2E rooms app is listed as Common:Private with its description, and can be switched off and on

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:DashboardE2eRoomsDescriptionWithRecoveryKey is shown in the place of Common:DashboardE2eRoomsDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:DashboardE2eRoomsDescription is shown, word for word as before this change

### Requirement: New-items counter on the section item
The system SHALL show on the Private item the new-items count of the Private root, open that root's new-items panel from it and offer mark-all-as-read there, as the Rooms item does for the Rooms root. An item opened from that panel SHALL open under the Private section.

#### Scenario: New file in a private room
- **WHEN** another member uploads a file into a private room the user belongs to
- **THEN** the Private item's counter grows, and opening that entry from its new-items panel shows the file under `/encrypted`

#### Scenario: Mark all as read
- **WHEN** the user marks all as read on the Private item
- **THEN** the Private item's counter is cleared and the badges of its rooms are gone

### Requirement: Rooms counter leaves private rooms out
The system SHALL show on the Rooms item the new-items count of the Rooms root only. A new item of a private room SHALL NOT grow that counter or appear in the Rooms item's new-items panel.

#### Scenario: New file in a private room
- **WHEN** another member uploads a file into a private room while the section is available
- **THEN** the Rooms item's counter does not change and its new-items panel does not list the file

### Requirement: Section is a start page option while available
The system SHALL offer the Private section as a default start page in the file-management settings while the section is available, and SHALL open it at start when chosen. While the section is not available, the option SHALL NOT be offered, and a start page set to Private SHALL open Rooms.

#### Scenario: Default page setting
- **WHEN** the user opens the default start page setting while the section is available
- **THEN** Private is among the options, and choosing it opens the Private list at the next start

#### Scenario: Section not available
- **WHEN** the start page is set to Private and the section is not available
- **THEN** Rooms opens, and Private is not among the options

### Requirement: Room groups in the section
The system SHALL offer room grouping in the Private section as in Rooms: the grouping toggle, group chips, pinned groups and the create-group and add-to-group actions, with groups of the section's own area that hold private rooms only. A group of Rooms SHALL NOT offer or list a private room.

#### Scenario: Context menu of a private room in the section
- **WHEN** the user opens the context menu of a private room in the Private list
- **THEN** create-group and add-to-group are offered, and add-to-group lists the groups of the Private section only

#### Scenario: Group opened in the section
- **WHEN** the user opens a room group in the Private section
- **THEN** only private rooms are listed in it

### Requirement: Create entries of the section name the private room
The system SHALL label the create button of the Private list, its header action and the "+ New" entry of the list with Common:NewPrivateRoom. The Rooms and AI sections SHALL keep Common:NewRoom.

#### Scenario: Create button in the Private list
- **WHEN** a room admin opens the Private list
- **THEN** the create button reads Common:NewPrivateRoom

#### Scenario: Create button in the Rooms list
- **WHEN** a room admin opens the Rooms list
- **THEN** the create button reads Common:NewRoom

### Requirement: Dashboard shows a card of private rooms
The system SHALL show among the apps of the dashboard a card of private rooms to every user who is shown the sidebar item of the section, and as a disabled card to a user who can switch apps while the E2E rooms app is off. The card SHALL carry the icon of that item, the title Common:Private and the description Common:DashboardE2eRoomsDescription, and SHALL stand after the Forms card and before the AI Workspace card. The card SHALL offer no onboarding tour.

#### Scenario: Section available
- **WHEN** a user who sees the Private item in the sidebar opens the dashboard
- **THEN** the apps show a card titled Common:Private with Common:DashboardE2eRoomsDescription, after Forms

#### Scenario: Section not available
- **WHEN** the section is not available to a user who cannot switch apps
- **THEN** the dashboard shows no card of private rooms

#### Scenario: App switched off on a standalone portal
- **WHEN** an administrator of a standalone portal opens the dashboard while the E2E rooms app is off
- **THEN** the card is shown as disabled and its button, Common:GoToSettings, leads to the apps settings
- **AND** a user who cannot switch apps on is shown no card

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:DashboardE2eRoomsDescriptionWithRecoveryKey is shown in the place of Common:DashboardE2eRoomsDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:DashboardE2eRoomsDescription is shown, word for word as before this change

### Requirement: Dashboard card of private rooms creates or opens
The button of the card SHALL read Common:CreatePrivateRoom for a user who may create rooms, open the Private list and start the creation of a private room there as the create button of the section does. For a user without that right it SHALL read Common:Open and open the Private list. The dashboard SHALL NOT open the create-room dialog itself.

#### Scenario: Room admin
- **WHEN** a room admin presses Common:CreatePrivateRoom on the card
- **THEN** the Private list opens and the creation of a private room starts there, on the Private type with the type locked

#### Scenario: Room admin without a key
- **WHEN** a room admin who holds no encryption key presses Common:CreatePrivateRoom on the card
- **THEN** the Private list opens and the key setup dialog is shown, as it is for the create button of the section

#### Scenario: User who cannot create rooms
- **WHEN** a user of type User opens the dashboard
- **THEN** the button of the card reads Common:Open and opens the Private list

### Requirement: Private list says that its files are encrypted
The system SHALL show in the header of the Private list the line Common:PrivateRoomsSectionNote with an encryption mark. The line SHALL speak about the files, not about everything in the section: the names of rooms and their members are not encrypted. The line SHALL NOT be shown in the header of a room or of a folder inside one.

#### Scenario: Private list
- **WHEN** the user opens the Private list or its Archive
- **THEN** the header shows Common:PrivateRoomsSectionNote

#### Scenario: Inside a room
- **WHEN** the user opens a private room
- **THEN** the header shows no such line

#### Scenario: Narrow window
- **WHEN** the header has no room for the whole line
- **THEN** the line is cut with an ellipsis or dropped, and the title and the header actions stay whole

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:PrivateRoomsSectionNoteWithRecoveryKey is shown in the place of Common:PrivateRoomsSectionNote

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:PrivateRoomsSectionNote is shown, word for word as before this change

### Requirement: The folder tree follows a switch of the E2E rooms app
The system SHALL read the folder tree again when the E2E rooms app is switched on or off while the page is open, because the server lists the Private root among the root folders only while the app is on. The Private item SHALL then show the new-items count of the Private root without a reload.

#### Scenario: App switched on
- **WHEN** an administrator switches the E2E rooms app on while a user has the page open and a private room of that user holds a new file
- **THEN** the folder tree is read again and the Private item shows its new-items count without a reload

#### Scenario: App switched off
- **WHEN** an administrator switches the E2E rooms app off while a user has the page open
- **THEN** the folder tree is read again and holds no Private root

### Requirement: The section and its rooms are called encrypted
The system SHALL name the section "Encrypted rooms" and a room of it an "encrypted room" in every text the interface shows, in each language by its translation: the value of Common:Private, the titles, the create entries, the warnings and the errors. No text of the interface SHALL call the section or its rooms private. The addresses of the section SHALL stay as "Section addresses" gives them.

#### Scenario: Sidebar and header
- **WHEN** the section is available and the user opens it
- **THEN** the sidebar item, the header of the list, the browser tab and the breadcrumb root read "Encrypted rooms" in English

#### Scenario: Create entry
- **WHEN** a room admin opens the list of the section
- **THEN** the create button, the value of Common:NewPrivateRoom, reads "New encrypted room" in English

#### Scenario: No text says private
- **WHEN** the English texts of the interface are searched for "private room"
- **THEN** none is found

#### Scenario: Address of the list
- **WHEN** the user opens the section from the sidebar
- **THEN** the list opens at `/encrypted/filter`

### Requirement: An empty section invites a user without a key to create one
The system SHALL show, when the unfiltered section list is empty and the user's key list is known to hold no key, an empty state with an illustration, the title Common:EncryptedRoomsNoKeyTitle, the sentences Common:EncryptedRoomsNoKeyDescription and Common:EncryptedRoomsNoKeyStart, and one action, Common:KeySetupTitle, which opens key setup. It SHALL NOT be shown to a guest, while the key list is not known, or while the list holds a room. It SHALL NOT carry a link to a help page.

#### Scenario: User without a key and without rooms
- **WHEN** a user who holds no key opens an empty list of the section
- **THEN** the empty state shows the title, both sentences and Common:KeySetupTitle, and no create-room action

#### Scenario: Key created from the empty state
- **WHEN** the user presses Common:KeySetupTitle and completes key setup
- **THEN** the empty state of "Section empty state" replaces this one without a page reload

#### Scenario: Key setup closed
- **WHEN** the user presses Common:KeySetupTitle and closes key setup before its last step
- **THEN** the empty state stays as it was and no key is registered

#### Scenario: User without a key in a room
- **WHEN** a user who holds no key opens the list of the section and it holds a room
- **THEN** the list is shown and this empty state is not

#### Scenario: Key list not known
- **WHEN** the list of the section is empty and the user's key list has not loaded or failed to load
- **THEN** this empty state is not shown

#### Scenario: Guest
- **WHEN** a guest opens an empty list of the section
- **THEN** this empty state is not shown and no action creates a key

#### Scenario: Portal with a recovery key
- **WHEN** the files settings the page holds carry an active recovery key
- **THEN** Common:EncryptedRoomsNoKeyDescriptionWithRecoveryKey is shown in the place of Common:EncryptedRoomsNoKeyDescription

#### Scenario: Portal without a recovery key
- **WHEN** the files settings carry no active recovery key
- **THEN** Common:EncryptedRoomsNoKeyDescription is shown, word for word as before this change

### Requirement: Former section addresses lead to the section for one release
In version 4.1 the system SHALL replace an address under `/private` with the same address under `/encrypted`, keeping the rest of the path, the query and the fragment, and SHALL then decide it like any section address. The release after 4.1 SHALL NOT serve these replacements.

#### Scenario: Former list address
- **WHEN** a user opens `/private/filter`
- **THEN** the address is replaced with `/encrypted/filter` and the encrypted rooms list is shown

#### Scenario: Former room address from a letter
- **WHEN** a user opens `/private/{roomId}/filter?folder={roomId}` from a letter written before the change
- **THEN** the address is replaced with `/encrypted/{roomId}/filter?folder={roomId}` and the room opens there

#### Scenario: Former archive address
- **WHEN** a user opens `/private/archived/filter?folder={roomId}`
- **THEN** the address is replaced with `/encrypted/archived/filter?folder={roomId}`

#### Scenario: Former root path of an embedding frame
- **WHEN** a host embeds the client with the root path `/private/`
- **THEN** the frame shows the encrypted rooms list at `/encrypted/filter`

#### Scenario: A path that only begins the same
- **WHEN** a user opens an address whose first segment only begins with `private`, such as `/private-notes`
- **THEN** it is not replaced

### Requirement: Section addresses are told apart from Rooms addresses by their first segment
The system SHALL decide whether an address belongs to Rooms, Rooms → Archive or the encrypted rooms section by its first path segment, so that no address under `/encrypted` is taken for a Rooms address.

#### Scenario: Encrypted archive is not the Rooms archive
- **WHEN** the user opens `/encrypted/archived/filter`
- **THEN** the Archive sub-item under Private is highlighted, not the Archive of Rooms, and the request for the list carries the section's area
