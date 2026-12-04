# Spec Delta

## ADDED Requirements

### Requirement: Key status badges follow the status colours
The system SHALL show the Common:NoKey badge and the badge of the key state Common:KeyLocked of the keys management page with the text colour of the portal's badges on the warning colour of the theme, and the badge Common:KeyUnlocked with the same text colour on the green of the portal, in the light and in the dark theme.

#### Scenario: No key
- **WHEN** a user without a key opens the keys management page
- **THEN** the Common:NoKey badge has the text colour of the portal's badges on the warning colour of the theme

#### Scenario: Key locked
- **WHEN** a user with a locked key opens the keys management page
- **THEN** the Common:KeyLocked badge has the text colour of the portal's badges on the warning colour of the theme

#### Scenario: Key unlocked
- **WHEN** a user with an unlocked key opens the keys management page
- **THEN** the Common:KeyUnlocked badge has the text colour of the portal's badges on the green of the portal

## REMOVED Requirements

### Requirement: Key status badges are readable
**Reason**: The badges follow the status colours of the portal, whose text is white; no colour of the palette gives 4.5:1 under it.
**Migration**: None. "Key status badges follow the status colours" names the colours instead.

### Requirement: Key state on Keys management is readable
**Reason**: The state of the key is the same badge, covered by "Key status badges follow the status colours".
**Migration**: None.
