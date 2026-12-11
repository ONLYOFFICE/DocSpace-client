# Spec Delta

## MODIFIED Requirements

### Requirement: Key state indicator is coloured by the state
The system SHALL draw the key state indicator as a rounded pill filled with a colour that follows the state of the key: the green of the portal while the key is unlocked, the warning colour of the theme while it is locked. The text and the icon of the indicator SHALL have the text colour of the portal's badges, in the light and in the dark theme. The icon SHALL be the same in both states.

#### Scenario: Unlocked and locked differ
- **WHEN** the key is locked while a private room is open
- **THEN** the indicator changes its colour together with its text

#### Scenario: Readable in both themes
- **WHEN** the indicator is shown in either state, in the light or in the dark theme
- **THEN** its text and its icon have the text colour of the portal's badges

#### Scenario: Same icon
- **WHEN** the state of the key changes
- **THEN** the icon of the indicator stays the same
