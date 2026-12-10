# Proposal

## Why

The portal has two interface themes, light and dark, and a plugin cannot add a third. A customer who wants a
sepia or a high-contrast look has to ship a global stylesheet in `plugin.css`, which every user gets, with no way
for a user to choose it and no preview for an administrator.

## What Changes

- A new plugin scope, `Theme`: a plugin returns themes from `getThemeItems()`, each a key, a label, the portal
  theme it is drawn over (`ThemeBase.light` or `ThemeBase.dark`) and a palette of colours by role: background,
  sidebar, text and so on. The SDK (`docspace-plugin-sdk`, branch `feature/plugin-themes`) adds `IThemePlugin`,
  `IThemeItem`, `IThemePalette`, `ThemeBase` and the "Theme" scope of `create-docspace-plugin`.
- The Interface theme tab of the profile shows each plugin theme as a card next to the light and dark ones. Picking
  it saves the base theme together with the plugin theme (`pluginTheme`, `<plugin name>:<theme key>`).
- The portal repaints the base theme with the palette of the chosen plugin theme while the plugin is offered to
  the user: everything the base paints with the colour of a role, portal and ui-kit components alike. The accent
  stays with the colour scheme of Appearance.
- Appearance shows each theme of a workspace plugin as a preview tab next to Light and Dark.
- The server keeps `pluginTheme` with the account's theme (`people/theme` and `people/@self`; server
  branch `feature/plugin-themes`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `plugins`: new requirements, "Plugin themes" and "Plugin theme while plugins load".
- `profile`: "Interface theme" offers the plugin themes too.
- `branding-and-licensing`: "Colour themes" previews the colour schemes on the plugin themes too.

## Impact

- Client: `helpers/plugins/theme.ts`, `PluginStore`, `ThemeProviderWrapper`, the Interface theme tab, Appearance.
- Shared: `api/people` and `UserStore.changeTheme` carry `pluginTheme`.
- Server: `DarkThemeSettings.PluginTheme`, the theme DTOs, `EmployeeFullDto.PluginTheme`.
- SDK: new interfaces and a pre-release pack, `3.1.0-20261208.3`, installed with `update-plugin-sdk`.
