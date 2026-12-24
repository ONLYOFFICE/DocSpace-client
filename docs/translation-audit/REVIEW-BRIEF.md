# Brief for a reviewer

You review strings of the ONLYOFFICE DocSpace web client: a portal ("workspace")
with rooms, folders, files, PDF forms, AI agents, billing, plugins and settings.
Tool: `node .claude/scripts/i18n/translation-audit.mjs` (below: `audit`), run
from the repository root. Never edit a locale or `.meta` file.

## Reading files

`audit show <lang> <unit>` prints the paths of the parts. Read every part to its
last line; it holds a code that proves the part was read. One entry:

    @12 Common:SomeKey       number and key
    E: English               T: translation
    C: translator comment, present for short strings (where the string is shown)
    ! automatic hint: check it, it may be a false alarm

Read each pair as a native speaker who edits software texts for a living. Judge
it yourself; do not write scripts that judge for you.
When meaning depends on context, look before reporting:
`audit key <Key> <lang>` (full comment, code usage),
`audit grep <lang> <enRegex> [trRegex]` (how other strings say it; `!re` negates).

## What to report

- incorrect_translation: other or opposite meaning, wrong sense of a word (noun
  for verb, "free" as in price for "free" as in available), wrong object or role
- missing_content / extra_content: information lost or invented
- wrong_language: English left in, another language or script (including letters
  of another alphabet inside a word)
- missing_variable / missing_tag: `{{x}}` or `<1>` lost, or a tag wrapped round
  the wrong words
- grammar: case, gender, number, agreement, word order; also around `{{x}}`
- spelling: typos, wrong diacritics, broken words
- terminology: breaks `.claude/skills/translate-locales/terminology.md` or the
  language's settled term
- inconsistency: the same thing named differently from the rest of the interface
- stale_translation: still says what the English used to say
- punctuation: wrong or missing marks that a reader notices
- style: wrong register (formal/informal mixed), calque nobody would write
- source_error: English only, when none of the above fits

Do not report: a good alternative wording, taste, capitalisation or quote style
that is normal in the language, terms that stay English on purpose (product,
protocol and plan names), a variable that only looks odd in isolation, or
"ENGLISH IS WRONG" hints when the translation itself is right.
If the translation faithfully copies the English mistake, report the translation only
when users of that language are misled.
Every finding must be something a careful native editor would certainly change.
There is no quota: an empty list is a valid result, and so is a long one.

## Severity

- critical: misleads the user or breaks: opposite or wrong meaning, wrong action
  on a button, lost variable, unreadable text, wrong language
- major: a visible error: grammar, lost information, wrong term
- minor: punctuation, inconsistency, style

## Submitting

Write JSON to the path `show` printed:

    {"codes": ["<code of every part>"],
     "findings": [{"n": 12, "k": "SomeKey", "type": "grammar", "sev": "major",
                   "d": "Short explanation in English of what is wrong",
                   "s": "The complete corrected string"}]}

`k` is the key name after the colon; it guards against a wrong number.
`s` is the whole string ready to paste, not a fragment: same `{{variables}}`,
same tags, same number of line breaks as English. `d` is one sentence. One
finding per key; merge several problems of one string into it.
Then `audit submit <lang> <unit> <file>`. It validates and explains what to fix;
the unit counts as done only after it prints "stored".
