# Spec Delta

## ADDED Requirements

### Requirement: A link is created once per confirmation
The system SHALL create one external link of a private item for one confirmation of the link panel, and SHALL NOT start another creation while one is running, whichever way the panel is confirmed.

#### Scenario: Enter pressed again while the link is created
- **WHEN** a member confirms a new link with Enter and presses Enter again before the creation ends
- **THEN** one link is created and the item lists one new link

#### Scenario: Creation failed and confirmed again
- **WHEN** the creation of a link fails and the member confirms the panel again
- **THEN** a new creation starts

### Requirement: The links shown belong to the selected item
The system SHALL show for a selected private item its own external links only. It SHALL NOT show the links read for an item selected before, and a read that failed SHALL NOT keep the links of a later selection from being read.

#### Scenario: Selection changed while the links are read
- **WHEN** a member selects another item before the links of the first one are answered
- **THEN** the links of the second item are read and shown, and the answer for the first one is not shown

#### Scenario: Read of the links failed
- **WHEN** the read of the links of an item fails and the member selects another item
- **THEN** the links of that item are read and shown

### Requirement: No link mark on a file or a folder of an archived private room
The system SHALL NOT mark a file or a folder of an archived private room with the number of its external links. The archived room itself SHALL keep its mark, which opens the links the room held, shown as not working.

#### Scenario: File with a link in an archived room
- **WHEN** a member who managed the links looks at a file that held a link, in a private room that is archived
- **THEN** the file carries no mark of links

#### Scenario: Archived room with a link
- **WHEN** the same member looks at the archived room that held a link
- **THEN** the room carries the mark, and the mark opens the list of its links
