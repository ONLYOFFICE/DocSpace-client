Every string of the web client was reviewed on 2026-12-24 (branch `release/v4.1.0`):
5461 keys in English and 31 translations. Reviewers were AI agents: one settled the
terms of a language, six read all its strings, another re-checked every finding.
Native speakers have not confirmed the findings.

**Progress on 2026-12-29:** 182 of the 29,738 findings are fixed, 178 in Russian and 4 in
English. Another 39 are gone because the release reworded or removed the string. The tables
below count what is still open. A unit counts as reviewed only while none of its strings
changed, so edits and reworded English lower "Units reviewed".

## Where to start

1. **Translate the corrected English first.** `Confirm:SuccessDeactivate`,
   `SuccessReactivate` and `SuccessRemoved` now say "workspace" instead of "account", and
   `BackupCodesDialog:BackupCodesSecondDescription` speaks of a set of codes. Only Russian
   follows; the other 30 translations keep the old meaning.
2. **Then the critical findings** on the language pages. Most common: disabling an
   account is described as deleting it (about 29 languages); buttons and
   labels say the opposite or name another object; text is garbled.
3. **Then stale strings**: the dashboard installation steps (`Common:DashboardInstall*`)
   and `Common:ChooseYourCountryDescription`, which still asks for a language in
   30 translations (Russian is fixed).
4. **Then terminology**, one language at a time, after the choices below are made.

## Decisions needed

- **Settled terms.** The reviewers chose one term where the interface uses several
  (room, folder, file, plan, quota, top up, plugin and add-on). The choice is in
  `state/<lang>/terms.json`. A native speaker should confirm it before a bulk change,
  above all for `hy-AM`, `pt` and `az`, where many minor findings come from replacing one
  term with another. New terms were proposed for `tr` (add-on), `nl` (room manager)
  and `el-GR` (add-on, manager).
- **Albanian**: the glossary writes "AI", nearly all strings write "IA".
- **Russian**: "ё" and "е" are mixed; pick one.
- **English**: the number of DocsConnect connectors is 40+ in one place and 50+ in
  another; guillemets are used instead of quotation marks in 20 `Common` strings.
- **Rewritten descriptions**: the new English texts for two LDAP subtitles and the NPM
  description were written by a reviewer and need a product check.

## Limits

- The review is thorough but not exhaustive. When a term is wrong in dozens of long
  strings, some reviewers reported only labels and short messages.
  The notes on the language pages name such cases.
- The second review rejected only 55 of 29,793 findings and corrected 1,252
  suggestions. Expect some matters of taste among the minor findings.
- Do not run `apply-spell-check-fixes.js --all` over these findings unread: it
  replaces strings without a human look.
