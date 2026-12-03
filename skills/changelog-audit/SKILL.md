---
name: changelog-audit
description: Audit the guidelines against the TYPO3 changelog index and propose entries that should become a rule or at least a pointer. Use after regenerating the changelog index, after a core update, or when checking whether the guidelines still reflect current TYPO3.
---

# Changelog Audit

Compares the guideline files against the changelog index and ranks entries that
touch something the guidelines already talk about but do not cite.

```bash
python3 skills/changelog-audit/audit.py
```

## Why it needs a memory

Finding candidates is trivial and worthless: 800 indexed entries face roughly a
dozen citations, so a naive run reports hundreds of hits, gets skimmed once and
is never read again.

Every entry therefore has exactly one of three states:

| State | Where it is recorded |
|---|---|
| covered | a guideline cites `#number` — detected automatically |
| judged | a row in `changelog-index/reviewed.tsv` |
| open | shown by the audit |

After the first triage a run shows only what is genuinely new — a handful after
a core update instead of hundreds.

## Triaging

Record a verdict for **everything** the audit shows, in
`guidelines/typo3/changelog-index/reviewed.tsv`:

```
105441	todo	TCA select with null item values — decide whether developer.md needs a line
102935	not-relevant	Extension Manager internals, no extension code affected
```

- **covered** — a rule now exists; usually unnecessary, because citing the
  number in the guideline is enough
- **not-relevant** — no rule, with the reason. The reason is the point: it stops
  the same entry being re-argued in a year
- **todo** — worth doing, not done. Stays visible in the file rather than
  vanishing from the report

Leaving an entry unjudged means it comes back every run. That is intended.

### Read before judging

A verdict on a title or a Description section is a guess. Both mistakes below
were made in a real triage and produced a wrong `not-relevant`:

- **Read the whole entry**, including every admonition (`.. warning::`,
  `.. attention::`, `.. important::`). A warning that an upgrade wizard
  overwrites data sat below the Impact section of an entry whose Description
  read like a plain core TCA change (`#60357`).
- **Read every entry filed under the same number.** A verdict is recorded per
  number, so it covers them all. The audit prints the others as
  `+ same number:` — an `Important` entry about a dropped directory hid a
  `Feature` entry that moved the backend lock file, which deployment scripts
  write (`#104126`).
- **Read the entries it refers to, and those referring to it.** "See
  Feature #…" means the two describe one change; judged alone, each is judged
  on half the facts. The audit prints both directions as `~ referenced:`, with
  their state (`cited`, a verdict, or `unjudged`). Collector entries such as
  "Deprecated functionality removed" list dozens of numbers and are left out
  of these links (more than 8 references).
- **For an upgrade wizard, ask what it overwrites.** A wizard that aligns
  data — copies a value from the default language, synchronises fields —
  also overwrites deviations that were intended. The question for the
  guidelines is whether someone must check the database *before* running it.

### What a not-relevant reason must say

A verdict answers one question: does this entry deserve a **rule** in the
guidelines? It never removes anything from the index — every entry stays
greppable with its migration hint. That is the path a project inherited from
another developer is searched with, and it is unaffected by any verdict here.

So the reason names **the mechanism that already covers the entry**:

```
108277	not-relevant	CacheHashCalculator public methods removed — the ExtensionScanner reports the call, the index entry carries the migration
101305	not-relevant	GeneralUtility type declarations — PHPStan flags a wrong call against the declared types
110221	not-relevant	Logger declared final — PHP fails at the extending class; the index names the PSR-3 route
```

Never the current project inventory. "We do not use it" is wrong the day a
legacy project arrives — which is exactly the day someone looks the entry up.

What still earns a rule is the opposite case: the old way keeps **working**, or
dominates a decade of examples, so no tool reports anything. `$GLOBALS['TSFE']`
and Extbase under `fallbackType: strict` became rules for that reason.

## How the ranking works

Two signals, deliberately different in weight:

- **symbols** (weight 4) — a class or method name from the entry that appears in
  a guideline file. Strong: a class named in a guideline is a subject of it
- **title terms** (weight 1) — distinctive words from the entry title found in
  the guideline text. Weak, but the signal that catches non-PHP topics. The
  XLIFF whitespace change (`#70867`) has no PHP symbols at all

Plus a type weight: `Breaking` and `Important` count 4, `Deprecation` 3,
`Feature` 1 — what silently changes behaviour outranks what adds possibilities.

### Second list: warning signs in the entry text

Topic matching only sees entries whose subject the guidelines already mention.
An entry whose upgrade wizard overwrites data, or whose change takes effect
without an error, matters whatever its subject. The audit therefore reads the
cached `.rst` of every unjudged entry and lists those with warning signs
separately:

| Signal | Matches | Weight |
|---|---|---|
| `admonition` | `.. warning::`, `attention`, `caution`, `danger` | 6 |
| `data-wizard` | an upgrade wizard plus a data-changing verb (`overwrites`, `copies`, `synchronizes`, `deletes`) | 6 |
| `silent` | `silently`, `unnoticed`, `without an error/warning/exception` | 4 |
| `wizard` | an upgrade wizard without such a verb | 2 |
| `important-box` | `.. important::` alone — common in plain Feature entries | 2 |

Plus the type weight. Entries below 7 are not shown (`--hazard-min-score`).
The verbs match only as verbs: a wizard identifier such as
`synchronizeColPosAndCTypeWithDefaultLanguage` is not a data change.

```bash
# Entries judged not-relevant earlier whose text carries warning signs —
# a one-off re-read after the signals were introduced or changed
python3 skills/changelog-audit/audit.py --recheck-hazards
```

A signal is a reason to read, not a verdict. Most `silent` hits describe a
fix that now *stops* something happening silently.

Two filters keep the topic list usable:

- Title words occurring in more than 2% of all entries are dropped. Growing a
  stopword list by hand does not scale; measuring the corpus does
- Only rule and practice files are matched. Index files (`README.md`,
  `versions.md`) name every topic and would dominate the ranking while never
  being the file that needs changing. Files outside `typo3/` and `xliff/` cannot
  be affected by a TYPO3 changelog at all

Citations, however, are read from **all** files — most of them live in
`versions.md`.

## What it cannot do

It only sees topics the guidelines already mention. A subject absent from them
entirely will never surface — that gap belongs to
[practice guides](../../guidelines/typo3/practices/README.md), not here.

And it proposes; it does not decide. Relevance is a judgement about how we work,
which no ranking can make.

## First run, as a record

The first audit found that `TypoScriptFrontendController` and `$GLOBALS['TSFE']`
were deprecated in v13 and removed in v14 while the guidelines said nothing
about it — seven of the twenty-four candidates were facets of that one change.
That is the intended kind of finding: not a missing detail, but a subject the
rules had never covered.
