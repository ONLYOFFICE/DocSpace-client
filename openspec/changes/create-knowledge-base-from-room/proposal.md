# Proposal

## Why

A knowledge base can only be filled by hand today: its creator makes an empty base in the AI rooms section and then
uploads files or picks them one by one from the portal. A team whose documents already sit in a room has no way to
turn that room into something an AI agent can search. This change lets the owner of that content make a knowledge base
out of an existing room in one action.

## What Changes

- A room's menu gets a "Create knowledge base" action. It makes a **new** knowledge base in the AI rooms section and
  copies the room's suitable files into it. The source room is not changed.
- Before anything is created the client shows a summary read from the server: how many files will be copied and their
  total size, and how many are left out and why (format not indexable, file too large, no right to copy).
- The dialog warns that indexing spends AI credits. For a room that protects its content (watermark, download
  restriction or a Virtual Data Room) it also asks for an explicit confirmation that the protection does not carry
  over to the knowledge base.
- The copy runs as a background operation with progress; when it ends the client opens the new knowledge base.
- Deliberate limits of this version: the whole room only; folders are flattened into the root of the base; a one-time
  copy with no later synchronisation; no members, links, logo or tags carried over; no linking to an agent.

## Capabilities

### New Capabilities

- `knowledge-base-from-room`: creating a knowledge base as a one-time copy of an existing room: where the action is
  offered, the summary and confirmations before the start, the progress, the result, and what is deliberately left
  out. Found by the UI area (the room context menu built next to `duplicate-room`, the header menu and the Info panel
  menu that reuse it) and by the new server operations this change asks for (see Impact).

### Modified Capabilities

None. The requirement "Room types offered for creation" of `room-types` stays as it is: the create-room dialog of
Rooms still offers no AI room type, since the new action has its own dialog and never opens that chooser. The
knowledge bases list and an opened base are specified by the open change `ai-chat-agents-design`
(`ai-knowledge-bases`); this change adds no requirement there and relies on it for what the user sees after the base
is made.

## Breaks current behaviour

None. The change adds one menu action and one dialog. No existing requirement is modified or removed, no existing
action changes its place or its condition, and a room that is not eligible keeps the menu it has today. It touches no
row of `openspec/deviations.md`. Embedding hosts of the SDK and plugins are not affected: the `sdk` package builds its
own room menu and does not get the action.

## Out of scope

- Converting a room in place, and searching an ordinary room without copying it.
- Private rooms, rooms kept in a third-party storage, archived rooms, room templates and the AI room types as a
  source.
- A folder or a selection of files as a source; choosing files one by one in the dialog.
- Keeping the folder path of a copied file, in its name or anywhere else.
- Updating a base when its source room changes.
- Carrying over members, links, the logo, tags, the quota or any room setting.
- Linking the new base to an AI agent from the dialog.
- A limit on the number or total size of the files of one operation.
- The `sdk` package.
- The tariff limit check of room Duplicate in the AI rooms section, which is a separate matter.

## Decisions that need a human

All product decisions were taken by the feature owner on 2026-12-09 and are recorded in `design.md`. Still open, and
safe to answer later: the wording and the translations of the new strings, and the icon of the menu item.

## Impact

- **Server (`../server`, branch `feature/create-knowledge-from-room`)**: the change depends on server work that does
  not exist yet and is planned as a server change of the same name: a read-only summary of a room as a knowledge-base
  source, a background operation that makes the base and copies the files, its status, and a right on a room that
  tells the client whether to offer the action. The contract this client is built against is in `design.md`,
  "Server contract"; the client tasks that need it stop at the client side until it lands.
- **Client**: the room context-menu builders and their snapshot tests, a new dialog, an API module for the three
  calls, the operations progress, navigation to the AI rooms section, the quota counter refresh.
- **Locales**: new keys in `en` and their translations in every supported language.
- **Mocks and tests**: MSW handlers for the three calls, a Playwright spec, unit tests of the menu gating and of the
  dialog states.
- **No dependency changes**; the ui-kit is not touched.
