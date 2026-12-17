---
title: PHP
scope: php
applies_to:
    - "**/*.php"
see_also: [ "typo3/developer.md", "testing.md", "composer.md" ]
---

# PHP Guidelines

PHP coding conventions for all TYPO3 projects. These rules are mandatory unless
explicitly overridden.

---

## Core Principles

- Always use strict typing
- Prefer explicit, readable code over clever shortcuts
- Avoid unnecessary abstractions
- Keep logic simple and predictable

---

## Formatting

Defined in `.editorconfig` — PhpStorm applies this automatically:

| Setting                | Value   |
|------------------------|---------|
| `indent_style`         | `space` |
| `indent_size`          | `4`     |
| `charset`              | `utf-8` |
| `end_of_line`          | `lf`    |
| `insert_final_newline` | `true`  |

Code style is enforced by **TYPO3 Coding Standards** via PHP CS Fixer.

---

## Commands

### Execution Order

1. PHPStan
2. PHP CS Fixer
3. PHP CodeSniffer

All three must pass before committing changes.

If any step fails:

- stop execution immediately
- fix the issue before continuing
- do not run subsequent steps

---

### Composer Scripts First

Always prefer project-defined Composer scripts over direct binary calls.

Reasons:

- configuration is versioned in Git
- ensures consistent execution across developers
- avoids hardcoded paths or parameters

Use direct binary calls only if no Composer script exists.

---

### Composer Script Format

Use **strings** for single-command scripts, **arrays** for multi-command or
shell-dependent scripts:

```json
{
    "scripts": {
        "phpstan": "phpstan analyse",
        "php-cs-fixer": "vendor/bin/php-cs-fixer fix",
        "php-codesniffer": "vendor/bin/phpcs",
        "fe-build": "npm --prefix Build/Default run build",
        "db-export": [
            "typo3 database:export -c Default -e 'cf_*' > data/dev_dump.sql"
        ],
        "code-quality": [
            "@phpstan",
            "@php-cs-fixer",
            "@php-codesniffer"
        ]
    }
}
```

Use arrays when the script:

- chains multiple commands or `@`-references
- uses shell operators (`>`, `<`, `|`, `&`)
- appends arguments to another script (`@php-cs-fixer --dry-run`)

---

### PHP CS Fixer

- Required before every commit
- Mode: fix (not dry-run)

Preferred:

```bash
ddev composer php-cs-fixer
```

Fallback:

```bash
ddev exec vendor/bin/php-cs-fixer fix
```

### Required configuration

Every project that uses both PHP CS Fixer and PHP CodeSniffer must override
`single_line_empty_body` in `.php-cs-fixer.dist.php`:

```php
$config->setRules(array_merge(
    $config->getRules(),
    [
        // Prevents CS Fixer from collapsing empty constructors/methods/classes.
        // Without this, CS Fixer and CodeSniffer conflict on every empty body.
        'single_line_empty_body' => false,
    ]
));
```

Without this override, CS Fixer collapses empty methods to a single line and
CodeSniffer immediately flags the result — the tools loop endlessly.

---

### PHPStan

- Required before commit
- Must pass without errors

Preferred:

```bash
ddev composer phpstan
```

Fallback:

```bash
ddev exec vendor/bin/phpstan analyse
```

---

### Targeted Run

Use for package-specific changes:

```bash
ddev exec vendor/bin/phpstan analyse packages/{package-name}/Classes
```

Prefer package-specific Composer scripts if available.

---

### Combined Quality Check

Every project should provide a `code-quality` Composer script that runs all
quality tools in the correct execution order:

```json
{
    "scripts": {
        "phpstan": "phpstan analyse",
        "php-cs-fixer": "vendor/bin/php-cs-fixer fix",
        "php-codesniffer": "vendor/bin/phpcs",
        "code-quality": [
            "@phpstan",
            "@php-cs-fixer",
            "@php-codesniffer"
        ]
    }
}
```

```bash
ddev composer code-quality
```

Every `@`-reference must resolve to a script defined in the same `scripts`
block. `code-quality` alone is not enough — without `phpstan`,
`php-cs-fixer` and `php-codesniffer` being defined too, Composer aborts with
`Script "@phpstan" is not defined`. This is the most common copy-paste error
when adopting the script into an existing `composer.json`.

Composer aborts the chain on the first non-zero exit code, matching the
"stop on failure" rule from the execution order above.

---

## Naming Conventions

- **No abbreviated variable names** — always write them out in full
- Classes: `PascalCase`
- Methods and variables: `camelCase`
- Constants: `UPPER_SNAKE_CASE`
- Private properties: no underscore prefix

---

## File Header

Every PHP file must start with:

```php
<?php

declare(strict_types=1);
```

---

## Decision Rules

- Prefer minimal changes over refactoring
- Do not introduce helpers for one-time use
- Preserve existing structure and comments

---

## Do

- Use explicit type checks
- Use multi-step narrowing for mixed values
- Use typed closures instead of string callbacks
- Use helper methods for repeated typed access

---

## Don't

- Do not cast mixed values directly
- Do not use string callbacks like `'intval'`
- Do not weaken type safety
- Do not introduce unnecessary abstractions
- Do not rename existing variables or methods without clear necessity

---

## PHPStan Configuration

Project-wide level is defined in `phpstan.neon` at the project root.
Standalone Packagist packages use their own `phpstan.neon.dist`.

| Context            | Level | Config                             |
|--------------------|-------|------------------------------------|
| Project (monorepo) | 8     | `phpstan.neon`                     |
| Standalone package | 9     | `phpstan.neon.dist` in the package |

---

## A baseline is not neutral debt — it hides crashes

A baseline created over existing code freezes whatever is in it, and some of
that is not typing debt but code that cannot run. One package's baseline of 349
findings concealed three fatal errors, two of which would have deleted
production data the moment someone "repaired" them without reading the API.

**Never baseline these identifiers.** They report code that fails at runtime,
not types PHPStan cannot follow:

| Identifier                                     | What it actually means                                             |
|------------------------------------------------|--------------------------------------------------------------------|
| `method.notFound`                              | the method does not exist — `Error` on the first call              |
| `method.nonObject`                             | the call target may be `null` or a scalar                          |
| `class.notFound`                               | the class does not exist under that name — usually a missing `use` |
| `binaryOp.invalid`                             | arithmetic or concatenation on something that is not one           |
| `foreach.nonIterable`                          | iterating `false` or `null`                                        |
| `return.type`                                  | the declared shape is not what the code returns                    |
| `ternary.alwaysTrue` / `identical.alwaysFalse` | a branch that can never be taken                                   |

Fix those before generating the baseline. What may be frozen is
`missingType.iterableValue`, `argument.type`, `cast.*` and `offsetAccess.*` —
they describe values PHPStan cannot narrow, not code that breaks.

`class.notFound` deserves its place on that list even though it sounds like a
tooling complaint. A missing `use` makes the name resolve into the current
namespace, and PHP raises no error for that in the one place it matters most:

```php
// The import is missing, so this is Vendor\Extension\Middleware\NormalizedParams
if (!$normalizedParams instanceof NormalizedParams) {
    return $handler->handle($request);
}
```

`instanceof` against a class that does not exist is `false`, silently. The guard
therefore rejects every request instead of the malformed ones, and the endpoint
behind it stops answering without a single error in any log. Static analysis is
the only thing that sees it.

A `class.notFound` that is genuinely fine — a class from an optional dependency,
guarded by `class_exists()` — belongs in `ignoreErrors` with a comment, not in a
baseline where it is indistinguishable from the case above.

Head the baseline include with the date and the reason:

```neon
includes:
  # Frozen 2026-08-24. Existing code only; new code is checked at level 9.
  # Regenerate with --generate-baseline after working off a batch.
  - phpstan-baseline.neon
```

**Work it off one class per pass, not by annotation type.** Adding
`array<string, mixed>` to signatures does not reduce the count — it raises it,
because the `mixed` that was hidden behind an untyped `array` becomes visible.
That is the point, and it is why a batch has to be a unit that can be reasoned
about: narrow the untyped input **once** at its boundary, in a small private
accessor, instead of casting at every use.

---

## PHPStan Level 9 Patterns

`$GLOBALS` is typed as `array<string, mixed>` — always use multi-step narrowing:

```php
/** @return array<string, mixed> */
private function getTcaCtrl(string $tableName): array
{
    $tca = $GLOBALS['TCA'] ?? null;
    if (!is_array($tca)) {
        return [];
    }
    $table = $tca[$tableName] ?? null;
    if (!is_array($table)) {
        return [];
    }
    $ctrl = $table['ctrl'] ?? null;
    return is_array($ctrl) ? $ctrl : [];
}
```

---

### Typed DB Access

Never cast `mixed` directly:

```php
private function rowString(array $row, string $field, string $default = ''): string
{
    $value = $row[$field] ?? null;
    return is_scalar($value) ? (string)$value : $default;
}

private function rowInt(array $row, string $field, int $default = 0): int
{
    $value = $row[$field] ?? null;
    return is_numeric($value) ? (int)$value : $default;
}
```

---

### array_map with mixed

```php
// Wrong:
array_map('intval', $mixedArray)

// Correct:
array_map(fn(mixed $value): int => is_numeric($value) ? (int)$value : 0, $mixedArray)
```

---

### Type Narrowing Annotation

```php
if (is_array($overlayedRow[0])) {
    /** @var array<string, mixed> $translatedRow */
    $translatedRow = $overlayedRow[0];
}
```

---

## Ordered chains — the guard has to come before what it guards

A sanitiser or cleanup written as numbered steps invites an ordering bug that
reads correctly from top to bottom and is wrong anyway.

One `sanitizeForEmail()` listed "malformed UTF-8" among the things it protects
against. Step 3 applied a `/u` regex; PCRE returns `null` for invalid UTF-8, so
every later step operated on `null` and `strip_tags(null)` raised a `TypeError`
under `strict_types`. Step 8 normalised the encoding — unreachable for exactly
the input it existed for.

**Rules:**

- Normalise before you inspect. Encoding checks, null-byte removal and type
  narrowing belong at the top, before any regex, `strip_tags()` or `mb_*` call.
- `preg_replace()`, `preg_replace_callback()` and `preg_split()` return
  `null`/`false` on a PCRE error, and `/u` makes that reachable with ordinary
  user input. Handle it — `?? $value` to leave the value unchanged, `?: []` for
  a split — rather than letting `null` travel down the chain.
- When a step exists to repair a specific input, ask which earlier step sees
  that input first. If an earlier one does, the repair is in the wrong place.
- Write down **why** the order is what it is. A comment naming the constraint is
  what keeps the next person from "tidying" the steps back into a broken order.

---

## Declared shapes are promises — keep them or do not make them

An `array{…}` annotation is read by callers and by PHPStan as a guarantee. One
method promised `array{email: string, …, gender: int}` while its fallback branch
selected four columns, so `gender` could not exist there. Callers reading
`$data['gender']` hit an undefined key in every installation without that
column, and PHPStan reported the mismatch — in the baseline, where nobody
looked.

Either narrow the value to the shape you declare, or declare what you actually
return (`gender?: int`). A shape that the code does not keep is worse than
`array<string, mixed>`, because it stops people from checking.

---

## General Rules

- Comments in **English only**
- No docblocks on obvious methods — only where logic is not self-evident
- Trust framework guarantees — do not guard impossible states
- No backwards-compatibility shims for removed code
