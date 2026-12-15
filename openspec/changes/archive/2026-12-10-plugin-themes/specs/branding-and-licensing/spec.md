# Spec Delta

## MODIFIED Requirements

### Requirement: Colour themes

Appearance SHALL show the standard and custom colour themes with a light and dark preview, and a preview for each
theme of a workspace plugin, let an administrator pick one and save it, and add up to three custom
themes (`Settings:LimitThemesTooltip` once nine exist) by choosing the accent and button colours. A standard theme
SHALL NOT be edited or deleted; a custom one SHALL be.

#### Scenario: Deleting a custom theme

- **WHEN** an administrator deletes the selected custom theme
- **THEN** the theme is removed and another theme is selected

#### Scenario: Standard theme

- **WHEN** an administrator selects a standard theme
- **THEN** editing and deleting are disabled

#### Scenario: Plugin theme preview

- **WHEN** a plugin offers a theme
- **THEN** Appearance has a preview tab for it next to Light and Dark

#### Scenario: Personal plugin theme

- **WHEN** the administrator's own personal plugin offers a theme
- **THEN** Appearance has no tab for it, and the administrator picks it in the profile
