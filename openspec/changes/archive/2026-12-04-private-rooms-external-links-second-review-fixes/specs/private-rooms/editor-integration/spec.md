# Spec Delta

## ADDED Requirements

### Requirement: A visitor of an external link is not offered the mobile app
The system SHALL open a document reached through an external link of a private item in the browser on a phone and on a tablet, as on a desktop. It SHALL NOT show such a visitor the page that offers the mobile app, and SHALL NOT hand the document over to the app on its own, whatever the portal's setting for opening documents: the app does not open a file with the key of a link.

#### Scenario: Visitor on a phone
- **WHEN** a visitor opens a document of an external link of a private item on a phone
- **THEN** the document opens in the editor for viewing, and no page offering the mobile app is shown

#### Scenario: Portal opens documents in the app only
- **WHEN** the portal is set to open documents in the mobile app only and a visitor opens such a document on a phone
- **THEN** the document opens in the browser, and nothing is handed to the app

#### Scenario: Member of the room on a phone
- **WHEN** a member opens a file of a private room on a phone, not through a link
- **THEN** the mobile app is offered as for any other document

### Requirement: The address handed to the mobile app carries no part after the hash sign
The system SHALL hand the mobile app, and the store page it falls back to, the address of the document without the part after `#`, for every document.

#### Scenario: Document handed to the app
- **WHEN** a document whose address has a part after `#` is handed to the mobile app
- **THEN** the address given to the app, and to the store page when the app is not installed, ends before `#`
