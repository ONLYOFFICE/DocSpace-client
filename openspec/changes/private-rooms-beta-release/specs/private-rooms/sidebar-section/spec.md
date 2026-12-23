# Spec Delta

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Section availability
**Reason**: Replaced by "Section availability follows the E2E rooms app"; the browser-local opt-in is gone.
**Migration**: The section reads the E2E rooms app and, in a frame, the host opt-in.

### Requirement: Section addresses fall back to Rooms when the section is not available
**Reason**: Replaced by "Private addresses open in Rooms while the section is not available", whose scenario no longer names the browser flag.
**Migration**: None. The fallback is unchanged.

### Requirement: Apps catalog uses the section label
**Reason**: Replaced by "Apps catalog titles the E2E rooms app Private", whose scenario no longer names the flag.
**Migration**: None. The label is unchanged.
