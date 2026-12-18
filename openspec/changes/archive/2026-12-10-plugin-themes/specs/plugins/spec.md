# Spec Delta

## ADDED Requirements

### Requirement: Plugin themes

A plugin with the `Theme` scope SHALL add interface themes, each drawn over the light or the dark theme with a
palette of colours by role: while the plugin is offered to the user, the portal SHALL paint everything its base
paints with the colour of a role with the palette's colour for it, except in a frame of the Embed SDK. Roles with no colour value SHALL keep the base;
the accent SHALL stay with the colour scheme of Appearance.

#### Scenario: Chosen plugin theme

- **WHEN** a user whose account has the plugin theme `sepia-theme:sepia` opens the portal and the plugin offers it
- **THEN** the portal shows the base theme with the theme's colours

#### Scenario: Component colours

- **WHEN** a ui-kit component declares its own colour variable with a palette colour of the base, such as the
  sidebar of the dark theme
- **THEN** the component shows the palette's colour for that role

#### Scenario: Palette from the plugin settings

- **WHEN** a plugin builds its theme palette from its settings and the portal gives it new settings through
  `setAdminPluginSettingsValue`
- **THEN** the portal reads the plugin's themes again and draws the chosen theme with the new palette, without a new
  upload of the plugin

#### Scenario: Status update

- **WHEN** a plugin with the `Theme` scope returns `Actions.updateStatus`
- **THEN** the portal reads its themes again

#### Scenario: Colours of the theme object

- **WHEN** a component takes a colour from the portal's theme object, such as the date column of the room list
- **THEN** it shows the palette's colour for the role of that colour in the base

#### Scenario: Embed SDK frame

- **WHEN** a user whose account has a plugin theme opens the portal in a frame of the Embed SDK
- **THEN** the frame shows the theme its host asks for, without the plugin theme

#### Scenario: Accent

- **WHEN** a plugin theme is drawn
- **THEN** the accent stays the one of the portal's colour scheme

#### Scenario: Invalid theme

- **WHEN** a plugin theme has no key, no label or a base other than light and dark
- **THEN** the portal does not offer it

### Requirement: Plugin theme while plugins load

While the account, the settings or the plugin list load, the portal SHALL draw the last applied colours of the chosen
plugin theme; once the list has loaded without the theme, it SHALL draw the base theme.

#### Scenario: Reload

- **WHEN** a user with a plugin theme reloads the portal
- **THEN** the theme's colours are drawn before the plugins have loaded

#### Scenario: Sign out

- **WHEN** a user with a plugin theme signs out
- **THEN** the cached colours are deleted, so the next account on the browser does not get them while it loads

#### Scenario: Plugin gone

- **WHEN** the plugin of the chosen theme is turned off or removed
- **THEN** the portal shows the base theme once the plugin list has loaded
