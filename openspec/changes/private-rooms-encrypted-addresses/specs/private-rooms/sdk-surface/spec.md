## ADDED Requirements

### Requirement: Former SDK private addresses lead to the new ones for one release
In version 4.1 the SDK SHALL redirect `/sdk/private`, `/sdk/private/[roomId]` and `/sdk/private/archive` to the same address under `/sdk/encrypted-rooms`, keeping the query. The redirect SHALL carry the same framing, opener and resource policies as the private pages. The release after 4.1 SHALL NOT serve it.

#### Scenario: Former room address
- **WHEN** a frame of the portal opens `/sdk/private/{roomId}?folder={id}`
- **THEN** it is redirected to `/sdk/encrypted-rooms/{roomId}?folder={id}`

#### Scenario: Former address framed by another origin
- **WHEN** a page of another origin frames `/sdk/private`
- **THEN** the redirect allows framing by the portal's own origin alone, as the private pages do

## MODIFIED Requirements

### Requirement: SDK private surface honours the opt-in
The SDK private routes SHALL render the private-rooms list, room and archive pages only when the host has passed the private-rooms opt-in (the `privateRooms` property of the frame configuration); without it they SHALL render the "feature not available" view.

#### Scenario: Host passes the opt-in
- **WHEN** the host configuration enables private rooms and a signed-in user opens `/sdk/encrypted-rooms`
- **THEN** the private rooms list renders

#### Scenario: Flag absent
- **WHEN** the host configuration does not enable private rooms
- **THEN** `/sdk/encrypted-rooms`, `/sdk/encrypted-rooms/[roomId]` and `/sdk/encrypted-rooms/archive` render the not-available view and make no key or room requests

### Requirement: SDK private pages are framed only by the portal's own origin
The SDK SHALL let only pages of the portal's own origin frame its private pages, and SHALL send them with same-origin opener and resource policies. In this version the private pages SHALL NOT be offered to embedding hosts of another origin, trusted or not; such hosts get private rooms through the embedded client frame.

#### Scenario: Private page framed by the portal
- **WHEN** a page of the portal's own origin frames `/sdk/encrypted-rooms`
- **THEN** the private page renders in the frame

#### Scenario: Private page framed by another origin
- **WHEN** a private route is requested through the SDK proxy
- **THEN** the response allows framing by the portal's own origin alone and carries same-origin opener and resource policies, also when the portal trusts other origins for its SDK
