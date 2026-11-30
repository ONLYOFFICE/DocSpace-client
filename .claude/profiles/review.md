# Review profile — client

The client half of `/docspace:review`. Rules: `CLAUDE.md` and `.claude/rules/*.md`.

## Diff traps

**A ui-kit change shows up here only as a version bump.** A stat like

```
packages/client/package.json  | 2 +-
...                             (the other five apps alike)
pnpm-lock.yaml                | 40 +-
```

where the manifests only move `@onlyoffice/apps-ui-kit` (or `@onlyoffice/ai-chat`) to a new
version means the change under review lives in `docspace-ui-kit-react` and is opaque in this diff —
there is nothing reviewable on this side beyond the version bump. Review it in a checkout of that
repository instead; ui-kit code can never be fixed here.

Flag a manifest that points either package at `file:../../<name>.tgz`, or a root `*.tgz` added to the
branch: that is the local tarball mode of `pnpm run update-ui-kit` / `update-ai-chat`, meant for
trying an unpublished build, and committing it ships an artifact no registry release backs.

## Checks

Most of these are enforced by the blocking pre-push gate but invisible until the push fails. Full
detail in `.claude/rules/source-checks.md`.

| Check | How |
|---|---|
| **License header** | every new `.ts/.tsx/.js/.jsx` (and `.scss` by convention) starts with the AGPL header |
| **No hardcoded hex** | zero `#RRGGBB`/`#RGB` in source *or* comments — use tokens |
| **ASCII-only** | no typographic quotes, `…`, en-dash `–`, emoji, NBSP, Cyrillic in `.ts/.tsx/.js/.jsx` |
| **i18n** | user-facing strings via `t()`; brand/product names as `{{variables}}` through `getBrandName()`/`getConstName()`/`getCultureLabel()`, never hardcoded; `t()`'s first arg must be a string literal |
| **New locale keys** | present in **all** locales, not just `en` |
| **Images** | referenced by basename; no duplicate filenames |
| **Dependencies** | same version string in every workspace; actually imported |
| **English everywhere** | code, comments, docs, commit messages |
| **Generated artifacts** | nothing checks their freshness, and a stale one leaves no trace in the diff — run the generators and see whether anything moves (see `.claude/rules/generated-artifacts.md`), then revert what you produced |
| **Billing** | a diff that touches billing stores, pages or guards also gets `/billing-review` (its trigger paths are in that skill) |

Locale coverage, concretely:

```bash
ls public/locales | wc -l                                    # total locales
grep -rl '"<NewKey>"' public/locales/*/Common.json | wc -l    # locales that have it
```

An `en`-only key does **not** fail the pre-push gate (completeness suites are skipped there) but does
fail the manual-dispatch CI job. Report it as a follow-up with `/translate-key Common:<NewKey>`, not as
a blocker.

Also check key placement: locale files are kept alphabetical by convention. No test enforces it —
flag it as a nit, not a failure.

## Commands

```bash
pnpm exec biome check <changed files>
```

Add `pnpm tsc`, `pnpm test:client`, or the relevant vitest file
(`cd packages/<pkg> && pnpm exec vitest run <path>`) when the change touches types or logic with
existing coverage.
