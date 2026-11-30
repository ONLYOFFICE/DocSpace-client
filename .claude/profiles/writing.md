# Writing profile — client

The client half of `/docspace:writing`.

## Commit prefix

A single subject line prefixed with the package or area the change is in — `Client:`, `Shared:`,
`Login:`, `Doceditor:`, `SDK:`, `Common:`, `OpenSpec:` — followed by the feature, when the change
belongs to one; no prefix only for a change across the whole repo. A bug fix uses
`Fix Bug <ID> - <EN title>` (the format the server-side git action recognizes, `/fix-bug`).

## UI strings

- Locale JSON: `public/locales/<lang>/*.json` and `packages/*/public/locales/<lang>/*.json`, read
  through `t("Namespace:Key")`; the first argument of `t()` is a string literal.
- Brand and product names: `{{variables}}` passed through `getBrandName()`
  (`@docspace/shared/constants/brands`), `getConstName()` (`@docspace/shared/constants/consts`) or
  `getCultureLabel()` (`@docspace/shared/constants/cultures`).
- New keys go into `en` first; ask before translating them. Translator comments in `.meta` come from
  `/translate-comments`. Full reference: `.claude/rules/i18n.md`.
- No typographic characters (`…`, `–`, curly quotes, NBSP) in `.ts/.tsx/.js/.jsx`
  (`.claude/rules/source-checks.md`); locale values may hold them.

## Glossary

`.claude/skills/translate-locales/terminology.md`.
