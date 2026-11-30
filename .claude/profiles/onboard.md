# Onboard profile — client

The client half of `/docspace:onboard`.

## Rules

`.claude/rules/` — every rule file is a documented area for the menu.

## UI strings

The `en` locale JSON files: `public/locales/en/*.json` and `packages/*/public/locales/en/*.json`.

## Screenshots

- First source: E2E baselines in `packages/client/__tests__/screenshots/**` — free, current, already
  split by role and state.
- Missing states are captured on demand: a throwaway Playwright spec in `packages/client/__tests__/`
  against the local test build (`pnpm test:build` once, mocks can fake any tariff/role), saving
  `page.screenshot` PNGs into the scratchpad. Name it `onboard-shots.tmp.spec.ts`.

## Changes mode

- Collector pathspecs come from the area's rule file or a quick survey. Pass the area's `en`
  namespaces via `--locales`; for shared namespaces (`Common`) always add a `--key-filter`, or the
  digest drowns in unrelated keys. The baseline folder is found by default.
- **ui-kit is a separate repository**, consumed here as a package, so its half of the digest comes
  from a clone of `docspace-ui-kit-react` on disk. The collector finds it through
  `.claude/scripts/ui-kit/locate.mjs` (`--uikit-src`, then `DOCSPACE_UI_KIT_SRC`, then its gitignored
  `config.local.json`, then `../../docspace-ui-kit-react` next to this repo) and walks the same base
  ref name there — the two repositories mirror branch names. The digest's ui-kit section opens with
  the clone's path, its branch, the client's branch and a `status:` line; two statuses need the user:
  - **clone not found** — ask where the `docspace-ui-kit-react` clone is: "enter the path" first,
    "continue without ui-kit (the page will cover the client only)" second. Rerun with
    `--uikit-src <path>` and offer to remember it with
    `node .claude/scripts/ui-kit/locate.mjs --save <path>` (local, never committed).
  - **`status: MISMATCH`** — the clone sits on another release line than the client (`master` vs
    `release/v4.0.0`), so its history would describe the wrong release. Ask: "use the clone as it
    is", "switch the clone to <client line>", "point to another clone". Switch only on that explicit
    choice, and only when the status line says the clone is clean — a dirty clone is never checked
    out from under the user; say so and offer the other two options.

  `--uikit <path,...>` scopes the ui-kit log to folders inside the clone (`billing`,
  `components/...`).
