# Spec Delta

## ADDED Requirements

### Requirement: The page of a visitor is one page with and without a closing slash
The system SHALL treat the path of the page of a visitor the same with and without a closing slash: the policy of the page and the layout of a public page, without the navigation of the portal, SHALL apply to both spellings.

#### Scenario: Address with a closing slash
- **WHEN** a visitor opens the address of a link whose path ends with a slash
- **THEN** the page carries its own policy and shows no navigation of the portal, as without the slash

#### Scenario: Another path that begins the same
- **WHEN** a page whose path only begins with the path of the visitor page is opened
- **THEN** neither the policy nor the layout of the visitor page applies
