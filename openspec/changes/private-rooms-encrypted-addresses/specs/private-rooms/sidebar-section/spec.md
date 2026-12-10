## ADDED Requirements

### Requirement: Former section addresses lead to the section for one release
In version 4.1 the system SHALL replace an address under `/private` with the same address under `/encrypted-rooms`, keeping the rest of the path, the query and the fragment, and SHALL then decide it like any section address. The release after 4.1 SHALL NOT serve these replacements.

#### Scenario: Former list address
- **WHEN** a user opens `/private/filter`
- **THEN** the address is replaced with `/encrypted-rooms/filter` and the encrypted rooms list is shown

#### Scenario: Former room address from a letter
- **WHEN** a user opens `/private/{roomId}/filter?folder={roomId}` from a letter written before the change
- **THEN** the address is replaced with `/encrypted-rooms/{roomId}/filter?folder={roomId}` and the room opens there

#### Scenario: Former archive address
- **WHEN** a user opens `/private/archived/filter?folder={roomId}`
- **THEN** the address is replaced with `/encrypted-rooms/archived/filter?folder={roomId}`

#### Scenario: Former root path of an embedding frame
- **WHEN** a host embeds the client with the root path `/private/`
- **THEN** the frame shows the encrypted rooms list at `/encrypted-rooms/filter`

#### Scenario: A path that only begins the same
- **WHEN** a user opens an address whose first segment only begins with `private`, such as `/private-notes`
- **THEN** it is not replaced

### Requirement: Section addresses are told apart from Rooms addresses by their first segment
The system SHALL decide whether an address belongs to Rooms, Rooms → Archive or the encrypted rooms section by its first path segment, so that no address under `/encrypted-rooms` is taken for a Rooms address.

#### Scenario: Encrypted archive is not the Rooms archive
- **WHEN** the user opens `/encrypted-rooms/archived/filter`
- **THEN** the Archive sub-item under Private is highlighted, not the Archive of Rooms, and the request for the list carries the section's area

## MODIFIED Requirements

### Requirement: Sidebar item
The system SHALL show a top-level sidebar item labelled Common:Private while the section is available, to every user whose sidebar shows the Rooms tree. The item SHALL be placed after Forms (after Rooms when Forms is absent) and before AI Chat (Common:AIChat) when that item is shown. It SHALL have exactly one sub-item, Archive (Common:Archive).

#### Scenario: Section available
- **WHEN** the sidebar renders while the section is available and AI services are on
- **THEN** a Private item follows Forms and precedes AI Chat, and expanding it shows only the Archive sub-item

#### Scenario: Item clicked
- **WHEN** the user clicks the Private item
- **THEN** the private rooms list opens at `/encrypted-rooms/filter`

#### Scenario: Section not available
- **WHEN** the sidebar renders while the section is not available
- **THEN** no Private item is shown

### Requirement: Section addresses
The system SHALL serve these addresses:
- the list at `/encrypted-rooms/filter`;
- a private room or a folder inside one at `/encrypted-rooms/{id}/filter`, with or without `?folder={id}`;
- the archive at `/encrypted-rooms/archived/filter`;
- an archived private room or a folder inside one at `/encrypted-rooms/archived/filter?folder={id}`, the same form Rooms → Archive uses.

The sidebar SHALL highlight Private on the list and room addresses, and its Archive sub-item on the archive addresses.

#### Scenario: Archive address
- **WHEN** the user opens `/encrypted-rooms/archived/filter`
- **THEN** the archived private rooms are listed and the Archive sub-item under Private is highlighted

#### Scenario: Room address
- **WHEN** the user opens `/encrypted-rooms/{roomId}/filter` for a private room they belong to
- **THEN** the room contents are shown and the Private item is highlighted

#### Scenario: Room address without the folder parameter
- **WHEN** the user opens `/encrypted-rooms/{roomId}/filter` with no query for a private room they belong to
- **THEN** the address becomes `/encrypted-rooms/{roomId}/filter?folder={roomId}`, the room contents are shown, and no address names an undefined room

#### Scenario: Archived room address
- **WHEN** the user opens `/encrypted-rooms/archived/filter?folder={roomId}` for an archived private room they belong to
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
- **WHEN** `/encrypted-rooms/archived/filter?searchArea=Active` is opened
- **THEN** the request names the Archive area with the private filter, and only archived private rooms are listed

#### Scenario: Connected third-party room
- **WHEN** the user has a room on connected third-party storage
- **THEN** that room is never listed in the Private section

### Requirement: Private rooms open inside the section
The system SHALL open a private room, and every folder inside it, under the section addresses while the section is available, whatever entry point led there. A Rooms address (`/rooms/shared/{id}/filter`, `/rooms/shared/filter?folder={id}` or `/rooms/archived/filter?folder={id}`) that turns out to hold a private room or one of its folders SHALL be replaced with its `/encrypted-rooms` counterpart. This SHALL hold even while the Rooms app is switched off.

#### Scenario: Room clicked in the section
- **WHEN** the user opens a room from the Private list
- **THEN** the address becomes `/encrypted-rooms/{roomId}/filter`

#### Scenario: Row link opened in a new tab
- **WHEN** the user opens a private room's row link in a new tab
- **THEN** the new tab opens `/encrypted-rooms/{roomId}/filter` directly

#### Scenario: Rooms address of a private room
- **WHEN** `/rooms/shared/{roomId}/filter` is opened for a private room while the section is available
- **THEN** the address is replaced with `/encrypted-rooms/{roomId}/filter` and the Private item is highlighted

#### Scenario: Archived room link
- **WHEN** `/rooms/archived/filter?folder={roomId}` is opened for an archived private room while the section is available
- **THEN** the address is replaced with `/encrypted-rooms/archived/filter?folder={roomId}`

#### Scenario: Row link of the Rooms list
- **WHEN** `/rooms/shared/filter?folder={roomId}`, the row link form of the Rooms list, is opened for a private room while the section is available
- **THEN** the address is replaced with `/encrypted-rooms/{roomId}/filter?folder={roomId}`, keeping the query, and the header shows the room's title, not the section name

#### Scenario: Open location from a feed
- **WHEN** the user picks "Open location" on a file that lies in a folder of a private room
- **THEN** the folder opens under `/encrypted-rooms/{folderId}/filter` with the Private item highlighted and the file highlighted

#### Scenario: Back from the editor
- **WHEN** the user closes the editor of a file in a private room through its back link
- **THEN** the file's folder opens under `/encrypted-rooms`

#### Scenario: Rooms app switched off
- **WHEN** an e-mail link to a private room under `/rooms/shared` is opened on a standalone portal where the Rooms app is off and the section is available
- **THEN** the room opens under `/encrypted-rooms` instead of the dashboard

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
- **THEN** the room appears under `/encrypted-rooms` without first showing Rooms, and the missing-key warning is shown once

#### Scenario: Section not available
- **WHEN** a Rooms address of a private room is opened while the section is not available
- **THEN** the room opens under Rooms and the address is not changed again

#### Scenario: Embedded frame
- **WHEN** a Rooms address of a private room is opened in the client inside an embedded frame while the section is available
- **THEN** the address is replaced with its `/encrypted-rooms` counterpart and the room opens there, as outside a frame

#### Scenario: Frame configuration arrives after the address
- **WHEN** an embedded frame whose host opted in is opened at a Rooms address of a private room and its configuration arrives after the folder was read
- **THEN** the address is replaced with its `/encrypted-rooms` counterpart and the room opens there, without being shown under Rooms first

#### Scenario: Superseded load
- **WHEN** the user navigates again before the folder behind a Rooms or Private address has been checked
- **THEN** the superseded load commits nothing, neither folder state nor loading state nor a highlighted file, and only the newer load ends the loading

### Requirement: Private section in an embedded frame
The system SHALL offer the Private section to the client running inside an embedded frame under the same availability as outside a frame once the frame's configuration carries the `privateRooms` opt-in. A frame opened at a `/encrypted-rooms` address SHALL show the Private list or the private room it names, and a frame that shows the menu SHALL show the Private item in it.

#### Scenario: Frame opened in the Private section
- **WHEN** a host embeds the client with the root path `/encrypted-rooms/` while the section is available
- **THEN** the frame shows the Private list and its requests name the section's search area (`searchArea=PrivateRooms`) and carry no privacy filter

#### Scenario: Frame showing the menu
- **WHEN** a host embeds the client with the menu shown while the section is available
- **THEN** the frame's menu contains the Private item

### Requirement: Navigation up and out stays in the section
The system SHALL take the user from a private room to the Private list, or to Private → Archive for an archived private room, whenever they go up or are sent away. That covers breadcrumbs, the back button and Backspace, leaving the room, losing access, and the no-access view. It SHALL NOT take them to the Rooms section.

#### Scenario: Back from a private room
- **WHEN** the user presses back or Backspace at the root of a private room opened from the section
- **THEN** the Private list at `/encrypted-rooms/filter` opens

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
- **WHEN** a `/encrypted-rooms` address leads to a room that no longer exists or cannot be opened
- **THEN** the no-access view names the Private section (Common:Private), and both its button and its automatic redirect lead to the Private list

#### Scenario: No-access view offers no room types
- **WHEN** the no-access view of a private room is shown under `/encrypted-rooms`
- **THEN** no tile or option for creating a room of the Rooms room types (Collaboration, Public, Custom, Virtual Data Room, from a template) is shown above it, and the redirect note reads as a sentence with the section name (Files:RoomAccessRedirectNote)

### Requirement: Non-private locations do not open inside the section
The system SHALL open a room without the private setting, or a folder outside private rooms, under its Rooms or Files address even when the link starts inside the Private section. A `/encrypted-rooms` address that holds such a location SHALL be replaced with the matching Rooms address.

#### Scenario: Hand-edited address
- **WHEN** the user opens `/encrypted-rooms/{roomId}/filter` for a room without the private setting
- **THEN** the address is replaced with `/rooms/shared/{roomId}/filter` and the Rooms item is highlighted

#### Scenario: New file of an ordinary room opened from the section
- **WHEN** the user, inside the Private section, opens the location of a new file of an ordinary room from the new-items panel of Rooms
- **THEN** the file's folder opens under its Rooms address directly, without passing through `/encrypted-rooms`

### Requirement: Encryption does not depend on the section
The system SHALL decide encryption, key checks, transfer rules and withheld actions from the private setting of the room and its folders, never from the section address. An address under `/encrypted-rooms` MAY withhold more than the folder data does, and SHALL NOT withhold less.

#### Scenario: Private room opened under Rooms
- **WHEN** a member opens a private room under `/rooms/shared` while the section is not available and uploads a file
- **THEN** the file is encrypted on the client exactly as under `/encrypted-rooms`, and the actions withheld in private rooms stay withheld

#### Scenario: Address adds a restriction
- **WHEN** the user is on the Private list, where no private room is open
- **THEN** the AI chat is still not offered, because the address withholds it

### Requirement: E2E rooms entry points lead to the section
The system SHALL redirect `/e2e-rooms` to `/encrypted-rooms/filter`, and `/e2e-rooms?section=archive` to `/encrypted-rooms/archived/filter`, while the section is available. Launching the E2E rooms app SHALL open `/encrypted-rooms/filter`. No client page SHALL frame the SDK private surface.

#### Scenario: Old bookmark
- **WHEN** the user opens `/e2e-rooms` while the section is available
- **THEN** the address is replaced with `/encrypted-rooms/filter` and the native Private list is shown

#### Scenario: Archive bookmark
- **WHEN** the user opens `/e2e-rooms?section=archive` while the section is available
- **THEN** the address is replaced with `/encrypted-rooms/archived/filter`

### Requirement: Private addresses open in Rooms while the section is not available
The system SHALL open a `/encrypted-rooms` address under the matching Rooms address, keeping its query, when the section is not available. The list and room addresses map to `/rooms/shared`, and the archive addresses to `/rooms/archived`.

#### Scenario: Link opened while the section is not available
- **WHEN** a member of a private room opens `/encrypted-rooms/{roomId}/filter` on a standalone portal where the E2E rooms app is off
- **THEN** the address is replaced with `/rooms/shared/{roomId}/filter`

### Requirement: New-items counter on the section item
The system SHALL show on the Private item the new-items count of the Private root, open that root's new-items panel from it and offer mark-all-as-read there, as the Rooms item does for the Rooms root. An item opened from that panel SHALL open under the Private section.

#### Scenario: New file in a private room
- **WHEN** another member uploads a file into a private room the user belongs to
- **THEN** the Private item's counter grows, and opening that entry from its new-items panel shows the file under `/encrypted-rooms`

#### Scenario: Mark all as read
- **WHEN** the user marks all as read on the Private item
- **THEN** the Private item's counter is cleared and the badges of its rooms are gone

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

#### Scenario: Address unchanged
- **WHEN** the user opens the section from the sidebar
- **THEN** the list opens at `/encrypted-rooms/filter`
