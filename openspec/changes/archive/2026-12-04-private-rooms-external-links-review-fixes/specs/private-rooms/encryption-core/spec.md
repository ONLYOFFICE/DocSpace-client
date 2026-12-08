## MODIFIED Requirements

### Requirement: The page of a visitor keeps the secret of a link to the address
The system SHALL read the secret of an opened link from the part of the address after `#` and leave it there, so that the address opens the item again. It SHALL NOT write the secret to a log, to browser storage or to statistics, send it to any server, or load on that page a script from an origin other than the portal and its Document Server.

#### Scenario: Link opened
- **WHEN** a visitor opens the address of a link
- **THEN** the item is shown and no request of the page carries the part after `#`

#### Scenario: Page reloaded
- **WHEN** the visitor reloads the page
- **THEN** the item opens again from the same address, after the password when the link has one

#### Scenario: Script from another origin
- **WHEN** code on the page of a visitor asks for a script from an origin other than the portal and its Document Server
- **THEN** the policy of the page itself refuses it, whatever policy the answer of the server carried

#### Scenario: Error report
- **WHEN** an error report is made, on its own or by hand, on the page of a visitor or in the editor opened through a link
- **THEN** the address it names ends before `#`, and no other field of the report carries the part after it

#### Scenario: Address in another letter case
- **WHEN** the path of the visitor page is opened in another letter case
- **THEN** the visitor page is not shown at that path

## ADDED Requirements

### Requirement: A new link without the creator's wrap is revoked
The system SHALL end the creation of a link either with its secret wrapped for the creator on the server or with the link revoked and the creation reported as failed (Common:PrivateLinkNotSaved). It SHALL NOT leave a link whose address its creator cannot read again.

#### Scenario: Wrap of the creator not stored
- **WHEN** the request that stores the wrapped secret fails, or its answer holds no wrap for the creator
- **THEN** the link is revoked, its address is not copied or shown, and the creator sees Common:PrivateLinkNotSaved

#### Scenario: Revocation fails as well
- **WHEN** the link cannot be revoked after its wrap was not stored
- **THEN** the creation is still reported as failed and the link stays listed for a manager to revoke

### Requirement: Wraps passed on keep the settings of a link
The system SHALL send the wraps of a link's secret made for other managers, beside what the user does, with the settings of the link as the server holds them just before the request, so that the request does not undo a change of its title, end date, audience or primary flag made elsewhere.

#### Scenario: Settings changed by another manager
- **WHEN** another manager changed the end date of a link after this page listed it, and this page then passes the secret on
- **THEN** the link keeps the end date the other manager set

#### Scenario: Link revoked meanwhile
- **WHEN** the link is no longer on the server when the wraps are about to be sent
- **THEN** no request is sent for it
