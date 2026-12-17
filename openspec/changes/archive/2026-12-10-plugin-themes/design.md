# Design

## Context

Portal colours are CSS custom properties declared on `body.light` or `body.dark`
(`packages/shared/styles/theme.scss`, about 950 per theme), and ui-kit components declare about 700 more of their
own under `.dark .component` or `.light .component`, plus about 100 colours written straight into a property. All
of them are painted from about ten neutral colours per theme (`globalColors`). The ui-kit provider reads only
`isBase` from the theme object and puts `light` or `dark` on `<body>`. About 285 places branch on `isBase`, the ui-kit context type is
`"Base" | "Dark"`, and the server enum `DarkThemeSettingsType` is closed, so a real third base theme would touch all
of them.

## Decisions

1. **A plugin theme is drawn over light or dark.** Every `isBase` branch, image and logo follows the base.
   Rejected: a third base theme (the cost above).
2. **The user picks it in the profile; Appearance only previews it.** The interface theme is already per account.
   Rejected: an administrator forcing one plugin theme on the portal. Appearance previews only the themes of
   workspace plugins: a personal plugin's theme reaches no one but its owner, so next to the shared ones it would
   read as offered to everyone.
3. **The server keeps `pluginTheme` next to the base.** `PUT people/theme` with `{ theme: "Dark", pluginTheme: "p:k" }`;
   a body without `pluginTheme` clears it, so the desktop app, the SDK frame's own picker and older clients that send
   only `theme` reset the plugin theme, which is what the user chose there. The server does not know the plugins:
   a client that cannot find the plugin theme draws the base. Rejected: local storage only (lost on another device).
4. **A theme is a palette of roles, not a list of portal properties.** `IThemePalette` has ten roles (background,
   sidebar, hover, control, divider, border, text, textSecondary, icon, muted); `helpers/plugins/theme.ts` maps each
   to the `globalColors` it replaces in the base. The portal reads its own stylesheets and keeps the rules of the
   base whose declarations hold one of those colours, inside `@media` and `@supports` too: for the dark base the
   rules scoped to `.dark`, for the light base every rule outside `.dark`, unscoped component defaults included. It
   writes them again with the plugin colours into `<style id="plugin-theme-palette">`, kept last in `<head>`: the
   same selectors outrank the originals by order alone. A later rule of the same specificity that sets the property
   to a colour outside the palette would lose to the copy too; the portal's stylesheets have no such rule. `@layer`
   blocks are written unlayered, which lifts a copy above every unlayered rule: the only one copied today is the
   ai-chat default of `--tw-ring-offset-color`, which no class sets again. Stylesheets added later rebuild it. The previews repaint their variables with the same map, and so does the theme object components
   pass as props (`settingsStore.setThemePaint`: every theme `setTheme` sets goes through it while the plugin
   theme is chosen). A plugin therefore needs no knowledge of
   portal internals, and a new ui-kit component painted from the palette follows without a plugin update. A value
   must pass `CSS.supports("color", value)`; the portal writes the CSS, so a value cannot close a rule. Accent
   properties (`--accent-*`, `--color-scheme-*`) are never repainted. Rejected: a map of property names (about 1300
   internal names a plugin cannot discover, broken by every rename in ui-kit), and overriding them on every
   element (`* { ... !important }`, too heavy).
5. **No flash on reload.** Plugins load after the shell, so the last applied CSS is cached in local storage
   (`pluginTheme`) with the plugin theme they paint, and used while settings, the account or the plugin list are still loading.
   Until the account has loaded, its plugin theme is unknown and the cache is drawn as it is: it belongs to the last
   account on this browser, so signing out deletes it. Once the list is loaded without the theme, the cache is
   dropped and the base stays.

## Limits

- The sign-in page and the document editor do not load plugins and show the base theme. So does the content of the
  AI sections, which the portal draws in an SDK frame that loads no plugins.
- A frame of the Embed SDK shows the theme its host asks for (`frameConfig.theme`) and no plugin theme, since the
  host, not the account, decides how the frame looks.
- Pages that open without the plugin list (About, the error pages, the payment result) draw the cached CSS of the
  chosen theme, while the theme object stays the base.
- Colours outside the palette stay with the base: accents, status colours, shadows, translucent shades.
- Colours code takes from `globalColors` directly, in the client or inside ui-kit (the sort arrow of a table
  header), stay with the base. The cache of decision 5 holds the CSS only: those of the theme object follow once
  the plugins are loaded.
- Two things with the same base colour get the same plugin colour; white text on an accent button of a light base
  follows `background`.
- A theme is read after `onLoadCallback`, after each settings value the portal gives the plugin through
  `setAdminPluginSettingsValue`, and on each `Actions.updateStatus` the plugin returns, so a palette may come from
  the plugin's settings and change without a new upload. Settings a plugin saves itself with the declarative
  `Actions.saveSettings` are read again only once it returns `Actions.updateStatus`.
