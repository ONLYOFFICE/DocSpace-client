## MODIFIED Requirements

### Requirement: SDK private routes honour the host opt-in
The system SHALL serve the embeddable SDK private-room pages under `/sdk/encrypted-rooms*` only when the embedding host passes the private-rooms opt-in. Without the opt-in the pages render the not-available view.

#### Scenario: SDK route without the opt-in
- **WHEN** a signed-in user opens `/sdk/encrypted-rooms` and the host has not enabled private rooms
- **THEN** the not-available view renders and no private-room data is requested
