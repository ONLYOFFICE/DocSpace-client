## ADDED Requirements

### Requirement: The former address of the visitor's page leads to it for one release
In version 4.1 the system SHALL replace `/share/private`, with or without a closing slash, with `/share/encrypted`, keeping the query and the part after `#`. The page at the former address SHALL carry the policy of the visitor's page until it is replaced. The release after 4.1 SHALL NOT serve this replacement.

#### Scenario: Link handed out before the change
- **WHEN** a visitor opens `/share/private?key=<key>#<secret>`
- **THEN** the address is replaced with `/share/encrypted?key=<key>#<secret>` and the item opens as from the new address

#### Scenario: Script from another origin before the replacement
- **WHEN** code on the page at `/share/private` asks for a script from an origin other than the portal and its Document Server
- **THEN** the policy of the page refuses it, as on the visitor's page

#### Scenario: Former address in another letter case
- **WHEN** `/Share/Private` is opened
- **THEN** it is not replaced and the visitor's page is not shown
