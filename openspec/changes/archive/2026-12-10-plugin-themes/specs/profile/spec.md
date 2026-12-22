# Spec Delta

## MODIFIED Requirements

### Requirement: Interface theme

The Interface theme tab SHALL offer the light, the dark and the system theme, the last one labelled as the desktop
theme in the desktop app, and the themes of the plugins offered to the user, each with a preview of its colours, and
SHALL apply and save the choice at once. Choosing a plugin theme SHALL save its base theme together with the plugin
theme; choosing light, dark or system SHALL clear the plugin theme.

#### Scenario: Dark theme

- **WHEN** the user chooses the dark theme
- **THEN** the interface switches to it and the choice is saved for the account

#### Scenario: Plugin theme

- **WHEN** the user chooses a plugin theme drawn over the dark theme
- **THEN** the interface switches to it, and the account keeps the dark theme with that plugin theme
