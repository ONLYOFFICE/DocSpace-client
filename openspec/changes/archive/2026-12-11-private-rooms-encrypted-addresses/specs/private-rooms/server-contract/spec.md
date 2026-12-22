## MODIFIED Requirements

### Requirement: The E2E rooms app gates private rooms
The server SHALL serve private rooms only while the E2E rooms app of the portal is on. While it is off, `GET files/@encrypted` answers 404, the root folders request leaves the Private root out, no rooms listing holds a private room, the creation of one is refused with 403, and a request that names a private room, a folder or a file of it by id is refused. The routes of the caller's own encryption key pair SHALL NOT depend on the app. Switching the app off SHALL NOT delete anything.

#### Scenario: App off, section requested
- **WHEN** the E2E rooms app is off and a client requests `GET files/@encrypted`
- **THEN** the server answers 404

#### Scenario: App off, root folders
- **WHEN** the E2E rooms app is off and a client requests the root folders
- **THEN** the response has no Private root

#### Scenario: App off, rooms listing
- **WHEN** the E2E rooms app is off and a member with keys lists rooms with the private rooms area or the private filter
- **THEN** the answer holds no private room

#### Scenario: App off, private room created
- **WHEN** the E2E rooms app is off and a user with keys creates a private room
- **THEN** the server answers 403 and creates nothing

#### Scenario: App off, private room requested by id
- **WHEN** the E2E rooms app is off and a member requests a private room, a folder or a file of it by id, downloads an encrypted file, opens it in the editors or reads the keys of the room or of the file
- **THEN** the server answers 404 for the room, the folder, the file and its opening in the editors, refuses the other requests, and answers with nothing of the room

#### Scenario: App off, other private-room routes
- **WHEN** the E2E rooms app is off and a user who holds a key reads, replaces or deletes the user's own key pair
- **THEN** the server handles the request as while the app is on

#### Scenario: App off on a portal that is not standalone
- **WHEN** the E2E rooms app is off, or is not listed in the configuration of the installation, whatever kind of installation it is
- **THEN** the server answers as in the scenarios above

#### Scenario: App switched on again
- **WHEN** the E2E rooms app is switched on after it was off
- **THEN** every private room, its files, its members and its keys are served as before the app was switched off

### Requirement: Private root
The server SHALL provide a root folder for the private rooms section, of folder type `PrivateRooms` (42), listed by the root folders request and read through `GET files/@encrypted` while the E2E rooms app is on. The root SHALL hold no rooms: a private room stays under the Rooms root with its root folder type, and the section lists rooms by their private setting.

#### Scenario: Root folders list
- **WHEN** the client requests the root folders while the E2E rooms app is on
- **THEN** the response contains the Private root, of folder type `PrivateRooms`

#### Scenario: App turned off
- **WHEN** the E2E rooms app is off
- **THEN** the root folders list has no Private root and `GET files/@encrypted` answers 404

#### Scenario: Private room folder data
- **WHEN** the client reads a private room
- **THEN** its root folder type is the Rooms root type and its parent is the Rooms root

#### Scenario: Section listing
- **WHEN** the rooms list is requested with `searchArea=PrivateRooms`, or `GET files/@encrypted` is read
- **THEN** only the active private rooms the caller is a member of are returned, and an administrator outside a private room does not see it

#### Scenario: Recent with the section's area
- **WHEN** Recent is requested with `searchArea=PrivateRooms`
- **THEN** the server answers 400

### Requirement: The address of a link of a private item is one route without a secret
The server SHALL build the address of an external link of a private room, folder or file as `share/encrypted?key=<key>`, with `&folder=<id>` for a folder, and its short address, without a fragment. It SHALL NOT shorten an address a caller sends.

#### Scenario: Address of a link to a file
- **WHEN** a link of an encrypted file is set or read
- **THEN** its address is `share/encrypted?key=<key>` on the portal, whatever the type of the file, and has no `#`

#### Scenario: Address of a link to a folder
- **WHEN** a link of a folder of a private room is set or read
- **THEN** its address is `share/encrypted?key=<key>&folder=<id>` and has no `#`

#### Scenario: Short address followed
- **WHEN** the short address of such a link is requested
- **THEN** the server redirects to the stored address, and the redirect carries no fragment
