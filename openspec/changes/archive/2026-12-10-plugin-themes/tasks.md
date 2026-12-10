# Tasks

## 1. Server

- [x] 1.1 Keep `pluginTheme` in `DarkThemeSettings`, accept it in `PUT people/theme` (255 characters at most, empty clears it), return it from `GET people/theme` and `people/@self`; cover it with `PluginThemeTests` in `products/ASC.People/Tests`
- [ ] 1.2 Regenerate the API SDKs (`generate-sdk`) and move `PluginThemeTests` from raw HTTP to the SDK
- [x] 1.3 Run `PluginThemeTests` on the integration stand (6 of 6 green), prove them red without the change (`prove-red.sh --patch`: 6 of 6 red), and drop the hand-written `NOT-IN-RUN` marks of the server's `people-and-groups/verification.md`

## 2. SDK

- [x] 2.1 Add `ThemeBase`, `IThemeItem`, `IThemePalette`, `IThemePlugin` and the "Theme" scope of `create-docspace-plugin`; verify with `npm run build`
- [x] 2.2 Pack `3.1.0-20261208.3` and install it in the client with `node scripts/update-plugin-sdk.mjs`

## 3. Client

- [x] 3.1 `PluginScopes.Theme`, `PluginStore.themeItems`, the palette filter, the role map and the repainted rules in `helpers/plugins/theme.ts`; verify with `pnpm exec vitest run src/helpers/plugins/__tests__/theme.test.ts`
- [x] 3.2 Draw the chosen theme from `ThemeProviderWrapper` (`usePluginTheme`: rules read from the stylesheets, rebuilt when one is added, the style kept last), with the cache of decision 5, and repaint the theme object through `settingsStore.setThemePaint`
- [x] 3.3 Plugin theme cards on the Interface theme tab, preview tabs in Appearance
- [x] 3.4 E2E in `packages/client/__tests__/plugins/theme.spec.ts`: a plugin theme on the Interface theme tab, choosing it, the preview tab in Appearance for a portal plugin only, and a saved theme of a disabled plugin
- [x] 3.5 Sync the main specs and their `verification.md` rows, then archive the change
