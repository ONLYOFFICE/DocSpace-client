# Sync-docs profile — client

The client half of `/docspace:sync-docs`.

## Documents

**Storybook prose.** The Storybook lives in `docspace-ui-kit-react`, a separate repository consumed
here only as a built package — its prose is any `.mdx` page the glob in that repo's
`.storybook/main.ts` picks up (including the unattached pages under its `docs/`), plus story
descriptions in `*.stories.tsx`. Pages parked as `*.bak` next to a component (the billing pages are,
while hidden from Storybook) still make claims and are still checked. `packages/shared` keeps a
`storybook` script but has no `.storybook` config, so it contributes stories only if that changes.

Locate the clone before collecting claims:

```bash
node .claude/scripts/ui-kit/locate.mjs --status [--uikit-src <path>]
```

It prints the clone's path (`--uikit-src`, then `DOCSPACE_UI_KIT_SRC`, then its gitignored
`config.local.json`, then `../../docspace-ui-kit-react` next to this repo), both branches with their
release lines, whether the clone is clean, and a `status:` line — or exits 1 when no clone is found.
Two outcomes need the user, both asked with the interactive option dialog, never in prose:

- **exit 1** — ask where the `docspace-ui-kit-react` clone is: "enter the path" first, "check the
  rule against the code only, no Storybook" second; offer to remember the answer with
  `node .claude/scripts/ui-kit/locate.mjs --save <path>`. Without the clone, Storybook claims are
  simply not collected; say so in the report.
- **`status: MISMATCH`** — the clone is on another release line than the client, so its Storybook
  prose describes another release. Ask: "use the clone as it is", "switch the clone to <client
  line>", "point to another clone". Switch only on that explicit choice and only when the status
  says the clone is clean; a dirty clone is never checked out from under the user.

## Sources of truth

`access-matrix.md` defers to the product spreadsheet: a mismatch there is reported, never
auto-resolved.

## Where fixes go

- `.claude/rules/*.md` — this repo.
- `.mdx` / `*.stories.tsx` — the ui-kit clone, as a commit of the `docspace-ui-kit-react`
  repository on its own branch; nothing here records it beyond a later ui-kit version bump.
