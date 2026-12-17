# Proposal

## Why

Plugins can now show widgets in the info panel, under the title of the
selected item (the `InfoPanelWidget` scope, `plugins`, "Info panel tabs
and widgets"). The room membership spec withholds plugin actions from a
private room, its folders and its files in the context menu and as plugin
tabs of the info panel, but says nothing about widgets. The client already
withholds them in the same places as the tabs; this change writes that into
the requirement so the rule covers every plugin surface of the info panel.

## What Changes

- `private-rooms/room-membership`, "AI and plugin actions withheld": the
  requirement names plugin widgets of the info panel next to plugin tabs,
  and its two info panel scenarios cover the widget as well as the tab.
- The unit test that already shows no widget for a private room, an item
  inside one or an encrypted file is renamed after the scenario it proves.

Out of scope:

- Any code change: the client already shows no plugin widget where it
  shows no plugin tab (a private room, an item inside one, an encrypted
  file).
- The SDK info panel of the private section: it renders no plugin surface.
- Server work: none. The change depends on no server or Document Server
  change.

No decision needs a human.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `private-rooms/room-membership`: "AI and plugin actions withheld" names
  the plugin widgets of the info panel (found through the info panel's
  plugin tab rule in the client tab helper and the `InfoPanelWidget` plugin
  scope).

## Breaks current behaviour

None. The client withholds plugin widgets for private items since they
were added on this branch; the change only states it. Plugins that add a
widget see no difference, and no row of `openspec/deviations.md` is
touched.

## Impact

- `packages/client/src/helpers/info-panel/__tests__/tabs.test.ts`: one test
  renamed; `packages/client/src/helpers/info-panel/tabs.ts` already carries
  the `Spec:` pointer to this requirement.
- `openspec/specs/plugins/verification.md` cites the renamed test by line;
  the line does not move.
