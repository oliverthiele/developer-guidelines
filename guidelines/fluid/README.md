---
title: Fluid — the template engine
scope: fluid
applies_to:
  - "**/Resources/Private/Templates/**/*.html"
  - "**/Resources/Private/Partials/**/*.html"
  - "**/Resources/Private/Layouts/**/*.html"
  - "**/Resources/Private/Components/**/*.html"
  - "**/Classes/ViewHelpers/**/*.php"
typo3: ["13", "14"]
see_also: ["fluid/typo3.md", "typo3/practices/fluid-components.md"]
---

# Fluid Guidelines

Rules for `typo3fluid/fluid` itself: template syntax, the ViewHelper API,
argument handling, file resolution. They hold wherever Fluid runs.

| Also here | |
|---|---|
| [typo3.md](typo3.md) | Fluid inside TYPO3 — core ViewHelpers, backend modules, RTE output |
| [../typo3/practices/fluid-components.md](../typo3/practices/fluid-components.md) | component or partial: a decision guide, not a rule file |

Fluid is not TYPO3-specific. `typo3fluid/fluid` is an independent package and
runs without a core around it, which is why these rules live outside `typo3/` —
the same reason [`../xliff/`](../xliff/README.md) is its own folder.

---

## Which version applies

**In a TYPO3 project, read the TYPO3 major version.** Fluid ships with the core
and the two move together:

| TYPO3 | `typo3fluid/fluid` | Changelog |
|---|---|---|
| v13.1 | 2.11 | [#103560](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.1/Feature-103560-UpdateFluidStandalone.html) |
| v13.2 | 2.12 | [#104223](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.2/Feature-104223-UpdateFluidStandaloneTo212.html) |
| v13.3 | 4.0 | [#104896](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Feature-104896-RaiseFluidStandaloneTo40.html) |
| v14.0 | 5.0 | [#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-108148-Fluid50.html) |

The 2 → 4 jump inside v13 was a version-number change, not a break — it was made
*because* nothing breaking had accumulated. So the major TYPO3 version decides
the rule, and the Fluid number never has to be looked up in a TYPO3 project.

**Standalone has no TYPO3 version.** There the constraint in `composer.json` is
the only answer, and it is unrelated to any core release: a project on
`^2.11` resolving to 2.15 today has neither Fluid 4 nor Fluid 5 behaviour, while
a v14 site of the same age is on Fluid 5. Check what is actually installed:

```bash
composer show typo3fluid/fluid
```

Every rule below therefore states both axes.

---

## Arbitrary tag attributes, and the empty-value trap

**Validity:** Fluid 2.12+ · TYPO3 v13+ ·
[#104223](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.2/Feature-104223-UpdateFluidStandaloneTo212.html)

Tag-based ViewHelpers take any attribute without registering it first:

```html
<f:link.page pageUid="1786" data-fancybox="true" data-type="iframe">
```

**An empty value is the exception, and it fails silently.** Written straight
onto the tag, the attribute is dropped from the output — no error, no warning,
and the template still looks correct:

| Notation | Output |
|---|---|
| `<f:link.page … data-caption="text">` | `data-caption="text"` |
| `<f:link.page … data-caption="">` | **attribute missing** |
| `<f:link.page … data="{caption: ''}">` | `data-caption=""` |

Free attributes travel through `$this->additionalArguments`, where
`AbstractTagBasedViewHelper::initialize()` filters them:

```php
// This condition is left here for compatibility reasons. Removing this will be a breaking change
// because TagBuilder renders empty strings as empty attributes (as it should be).
if ($argumentValue !== null && $argumentValue !== '') {
    $this->tag->addAttribute($argumentName, $argumentValue);
}
```

The `data` and `aria` array arguments a few lines above call `addAttribute()`
unconditionally and skip that filter, so they are the way to emit a deliberately
empty attribute.

A variable that happens to resolve to an empty string hits the same filter, so
`data-caption="{file.description}"` produces no attribute at all for a file
without a description — which is a different DOM from `data-caption=""`, not a
cosmetic difference.

That distinction matters wherever the attribute is load-bearing rather than
decorative:

- a selector a script binds on (`[data-fancybox]`) — the element drops out of
  the binding entirely
- a marker that switches behaviour **off** (`data-caption=""` to suppress a
  lightbox caption) — the suppression silently does not happen

Verify in the rendered page, never in the template:

```bash
curl -s https://example.ddev.site/some-page | grep -o 'data-caption="[^"]*"'
```

---

## Argument types

**Validity:** union types in Fluid 5 · TYPO3 v14+ ·
[#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108148-UnionTypesForViewHelpers.html)
· not supported in Fluid 4 / TYPO3 v13

```xml
<!-- Fluid 5 / TYPO3 v14 -->
<f:argument name="columns" type="int|array"/>

    <!-- Fluid 4 / TYPO3 v13 — one explicit type per argument -->
<f:argument name="columns" type="integer"/>
<f:argument name="breakpoints" type="array"/>
```

In Fluid 4 a union type causes `Cannot cast an array to string` at runtime.
Where multiple types are needed there: use separate arguments, or `type="mixed"`
as a last resort.

---

## ViewHelpers — `render()`, and the content argument

**Validity:** `renderStatic()` deprecated in Fluid 4 / TYPO3 v13.3
([#104789](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Deprecation-104789-RenderStaticForFluidViewHelpers.html)),
removed in Fluid 5 / TYPO3 v14
([#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-108148-Fluid50.html)) ·
`getContentArgumentName()` available from Fluid 4 / TYPO3 v13.3
([#104789](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Feature-104789-SupportForContentArgumentNameInAbstractViewHelper.html))
**Basis:** verified against Fluid 4.6.1 and 5.3.2

The mechanical part of the migration is easy: drop the
`CompileWithRenderStatic` / `CompileWithContentArgumentAndRenderStatic` trait,
turn the static `renderStatic()` into an instance method `render()`, and use
`$this->arguments` and `$this->renderChildren()`.

The part that breaks silently: `CompileWithContentArgumentAndRenderStatic`
used the **first optional argument** as the content argument — `renderChildren()`
returned that argument when it was passed, and the child content otherwise.
`AbstractViewHelper::getContentArgumentName()` returns `null`, so without an
override `renderChildren()` only ever returns the child content:

- `{value -> my:format()}` and `<my:format>{value}</my:format>` still work — the
  value *is* the child content.
- `<my:format value="{value}" />` and `{my:format(value: value)}` receive an
  empty string. No error, just empty output.

```php
public function initializeArguments(): void
{
    $this->registerArgument('value', 'string', 'The value to format');
}

public function getContentArgumentName(): ?string
{
    return 'value';
}

public function render(): string
{
    return $this->format((string)$this->renderChildren());
}
```

`render()` is untyped in the parent, so a narrower return type is allowed.

---

## A component's `default` is not cast to the declared type

**Validity:** Fluid 4 and 5 · TYPO3 v13.3+ and v14+ · verified against 4.6.1 and
5.3.2 · **not** a v14 change

A value **passed** to a component argument is cast to the declared type. The
`default` of an argument that the caller omits is **not** — it arrives as the
literal string from the attribute:

```html
<f:argument name="plain" type="boolean" optional="true" default="false"/>
```

The last three columns are what the condition evaluates to, and ✓ / ✗ marks
whether that is the answer the template author meant:

| Call | `{plain}` holds | `condition="{plain}"` | `condition="!{plain}"` | `condition="{plain} === {false}"` |
|---|---|---|---|---|
| `<my:card/>` | string `"false"` | false ✓ | **false ✗** | false ✗ |
| `<my:card plain="0"/>` | boolean `false` | false ✓ | true ✓ | true ✓ |
| `<my:card plain="1"/>` | boolean `true` | true ✓ | false ✓ | false ✓ |
| `<my:card plain="{false}"/>` | boolean `false` | false ✓ | true ✓ | true ✓ |

`{plain}` alone is right in every row because `BooleanNode::convertToBoolean()`
special-cases the string `"false"`. The negation does not go through it:
`BooleanParser::evaluateNot()` applies PHP's `!` to the value it got, and `!"false"`
is `false` — a non-empty string is truthy.

**So `!{someBooleanArgument}` is wrong exactly when the caller omits the
argument** — the simplest, most common way to use the component. It fails
silently: no error, no log entry, just a branch that never runs.

```html
<!-- Wrong — the second block never runs when the argument is omitted -->
<f:if condition="{plain}">      … A … </f:if>
<f:if condition="!{plain}">     … B … </f:if>

<!-- Correct — one condition, both branches -->
<f:if condition="{plain}">
    <f:then> … A … </f:then>
    <f:else> … B … </f:else>
</f:if>
```

Two rules follow, and the first one is the one that holds everywhere:

- **Write the two cases as `f:then`/`f:else` of one condition**, not as two
  mirrored `f:if`s. That is correct regardless of what the argument holds, and it
  states once what is being decided.
- Where a negation or a strict comparison is unavoidable, declare the default as
  `default="{false}"` / `default="{true}"` — the braces make Fluid evaluate it,
  and a real boolean arrives. `default="0"` also happens to negate correctly, but
  `{plain} === {false}` still fails on it.

`default="true"` is accidentally safe on both counts (`!"true"` is `false`, which
is the wanted answer), which is why the defect shows up asymmetrically and looks
like an isolated glitch rather than a pattern.

---

## Template file resolution — `.fluid.html`

**Validity:** Fluid 5 · TYPO3 v14+ ·
[#108166](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108166-FluidFileExtensionAndTemplateResolving.html)
**Tooling:** `fluid-lint` flags templates not yet renamed · auto-fixable

Fluid 5 natively resolves `{Name}.fluid.{format}` before `{Name}.{format}` for
Templates, Partials and Layouts — see `TemplatePaths::resolveFileInPaths()` in
`typo3fluid/fluid`. No TypoScript or `view.format` configuration is needed.

Prefer naming Fluid template files `*.fluid.html` (e.g. `Default.fluid.html`) in
v14-only extensions — this is the project convention going forward and gives
IDEs unambiguous syntax highlighting for Fluid vs. plain HTML.

The resolution lives in the engine, not in the core, so it is **not** available
on Fluid 4 or on a standalone project pinned below 5 — `TemplatePaths.php` in
2.15 has no `.fluid.` handling at all. Renaming files there silently stops them
being found.

---

## `<f:comment>` — wrap the body in an HTML comment

**Validity:** all versions
**Basis:** observed

Always wrap the body of `<f:comment>` in an HTML comment. This includes notes
in plain prose, not only commented-out code:

```html
<!-- Correct -->
<f:comment><!-- The wrapper sets its own background --></f:comment>

<f:comment>
    <!--
    <f:render partial="Old" arguments="{item: item}" />
    -->
</f:comment>

<!-- Wrong — no HTML comment inside -->
<f:comment>
    The wrapper sets its own background.
</f:comment>
```

The two layers do different jobs:

| Layer | Job |
|---|---|
| `<f:comment>` | Fluid drops the block from the output |
| `<!-- … -->` | the IDE highlights the body as a comment and greys it out |

**An HTML comment on its own is not a Fluid comment.** The parser has no rule
for `<!-- … -->` — checked in `typo3fluid/fluid` 5.3.2. Variables and
ViewHelpers inside it are executed, the comment is sent to the page with their
output in it, and a broken ViewHelper call inside it breaks rendering. Only
`<f:comment>` keeps something out of the output; the HTML comment inside it is
for the editor.

Fluid's output is the same either way. Without the HTML comment, the Fluid
plugin for PhpStorm treats the body as live markup and marks the tag. It offers
the fix itself as a quick fix: *Add a HTML comment within the content of the
Fluid comment*.

HTML comments do not nest. If the commented-out markup has its own
`<!-- … -->`, the inner `-->` ends the outer comment early, and the rest of the
body is highlighted as markup again. Remove or shorten the inner comment first.

---

## CDATA no longer comments code out

**Validity:** Fluid 5 · TYPO3 v14+ ·
[#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-108148-CDATASectionsNoLongerRemoved.html)
**Basis:** verified against `typo3fluid/fluid` 4.6.1 (TYPO3 13.4.34) and 5.3.2
(TYPO3 14.3.7)
**Tooling:** `fluid-lint` detects this · auto-fixable with `--fix`

> **Stale-knowledge trap:** `<![CDATA[ … ]]>` is the idiom a decade of
> templates and examples use to hide Fluid from the parser. From v14 on, a CDATA
> section on its own hides nothing.

Fluid used to **remove** everything wrapped in `<![CDATA[ ]]>` from the template
before parsing. That is what made it a comment: the parser never saw the block,
so invalid Fluid or a stray ViewHelper call inside it could not break rendering.

Fluid 5 stops stripping CDATA. What the two versions do with it:

| Where the CDATA sits | v13 (Fluid 4.5+) | v14 (Fluid 5) |
|---|---|---|
| On its own, outside `<f:comment>` | removed, plus a deprecation entry | **kept** — its content reaches the page, see below |
| Inside `<f:comment>` | removed, plus a deprecation entry | removed with the comment body — harmless, but meaningless |

**What a CDATA section is in Fluid 5 instead** —
[Feature #108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108148-AlternativeFluidSyntaxForCDATASections.html),
*Alternative Fluid syntax for CDATA sections*: inside it, tag-based ViewHelper
syntax is disabled and `{…}` is ignored; only `{{{…}}}` reaches variables and
ViewHelpers. The section is rendered and sent to the page. A
`<f:render partial="Old" />` "commented out" this way is therefore not executed
— it arrives in the HTML as text. Details in
[the section below](#cdata-is-not-gone--it-means-something-else-now).

Inside `<f:comment>` it does no harm in v14: the `RemoveCommentsTemplateProcessor`
empties every comment body before the parser runs, CDATA included. In v13 it
still costs a deprecation entry, because the CDATA check runs before the
comments are removed. The entry is written each time the template is parsed —
after a cache flush, and on every render for a template that cannot be compiled.

So the CDATA layer goes everywhere — for the deprecation log in v13, and
because it no longer means "comment" in v14:

```html
<!-- Wrong — in v14 this reaches the page instead of being hidden -->
<![CDATA[
    <f:render partial="Old" />
]]>

<!-- Pointless — remove the CDATA layer -->
<f:comment><![CDATA[<!--
    <f:render partial="Old" />
-->]]></f:comment>

<!-- Correct -->
<f:comment><!--
    <f:render partial="Old" />
--></f:comment>
```

`<f:comment>` is enough for Fluid on its own: since v13.3 it ignores Fluid
syntax errors in its body
([#104904](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Feature-104904-IgnoreFluidSyntaxErrorInFComment.html)),
which is exactly what the CDATA used to provide. Only the CDATA layer goes. The
HTML comment stays; it was never there for Fluid, but for the editor (see
[the section above](#fcomment--wrap-the-body-in-an-html-comment)).

### CDATA is not gone — it means something else now

**Validity:** Fluid 5 · TYPO3 v14+ ·
[#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108148-AlternativeFluidSyntaxForCDATASections.html)

Inside a CDATA section, Fluid now ignores the normal `{…}` syntax and disables
tag-based syntax entirely; `{{{…}}}` accesses variables and ViewHelpers. This
exists to stop inline CSS and JavaScript from colliding with Fluid's braces:

```html
<style>
<![CDATA[
    @media (min-width: 1000px) {
        p { background-color: {{{color}}}; }
    }
]]>
</style>
```

Do not read that as an invitation. The core changelog says plainly that inline
CSS and JavaScript in a template remains bad practice — pass values through
`data-*` attributes or CSS custom properties instead. The point here is that
CDATA is *reserved for something else now*, which is why it can no longer be a
comment.

---

## Markup outside `<f:section>` — rendered or not

**Basis:** verified against `typo3fluid/fluid` 5.3.2

Whether the markup outside every `<f:section>` reaches the page depends on the
file:

| File | Outside every section |
|---|---|
| Template with `<f:layout>` | never rendered — the layout renders the sections it names |
| Template without a layout | rendered |
| Partial rendered without `section="…"` | rendered — a partial has no layout |

"Never rendered" includes ViewHelpers, not only markup. With a layout,
`AbstractTemplateView::render()` evaluates the layout name and renders the
layout; the template body itself is never rendered. An `<f:variable>` placed
above the sections therefore sets nothing — the sections do not see it. Set
the variable inside the section that needs it, or pass it in from the
controller or a DataProcessor.

The usual victim is a leftover `<f:debug>`. In a template with a layout it sits
there harmlessly; moved into a partial, the same line dumps variables into the
page as soon as one `<f:render partial="…" />` omits the section. Do not leave
`<f:debug>` in a partial, inside a section or not.

**Tooling:** `fluid-lint` reports every `f:debug` (`debug-viewhelper`).

---

## Typographic quotes break attributes

**Basis:** observed — the fallback for an invalid `type` is documented in the
HTML standard

A word processor or a chat window turns `"` into `“` and `”`. In an attribute
that is not a quote character any more: `type=“button“` is an unquoted value
`“button“`, which is not a valid button type, so the button falls back to
`submit` and sends its form. A script that calls `preventDefault()` can hide
that for a long time.

**Tooling:** `fluid-lint` detects this (`typographic-quotes`).

---

## Namespace URI — `http://`, never `https://`

**Tooling:** `fluid-lint` detects this · auto-fixable

```html
<html xmlns:f="http://typo3.org/ns/TYPO3/CMS/Fluid/ViewHelpers"
      data-namespace-typo3-fluid="true">
```

The `xmlns` value is an identifier, not an address — nothing is ever fetched
from it. `https://typo3.org/ns/…` throws a runtime exception. The scheme is not
a modernisation candidate: leave it as `http://`, in every template, forever.

---

## Building a view — standalone

**Validity:** Fluid 2.x through 5.x · verified against 2.15.0 and 5.3.1

Standalone code constructs the view itself:

```php
use TYPO3Fluid\Fluid\View\TemplateView;

$view = new TemplateView();
```

`TYPO3Fluid\Fluid\View\TemplateView` is `@api` and still constructible in Fluid
5 — it is a different class from the core's `TYPO3\CMS\Fluid\View\TemplateView`,
which is the one v14 removed.

> **This is the opposite of the TYPO3 rule.** Inside TYPO3, instantiating a view
> directly is wrong: inject `ViewFactoryInterface`, see
> [`../typo3/developer.md`](../typo3/developer.md) → *Views — never instantiate
> a view directly*. Neither rule transfers to the other context. There is no
> `ViewFactoryInterface` outside the core, and nothing in the standalone package
> deprecates `new TemplateView()`. The similar class names are what makes this
> easy to get backwards — check the namespace, not the class name.

### Template paths move to the RenderingContext in Fluid 5

**Validity:** breaking between Fluid 4 and 5 · TYPO3 v14+ ·
verified in `AbstractTemplateView` (2.15.0 line 96) and its absence in 5.3.1

`getTemplatePaths()` is no longer on the view. It exists only on the
`RenderingContext`:

```php
// Fluid 2.x / 4.x — works, and is gone in 5
$paths = $view->getTemplatePaths();

// Fluid 5 — the only remaining route
$paths = $view->getRenderingContext()->getTemplatePaths();
```

`TemplatePaths` itself is unchanged: `setTemplateRootPaths()`,
`setLayoutRootPaths()`, `setPartialRootPaths()`,
`setTemplatePathAndFilename()` and `setLayoutPathAndFilename()` all still exist.
Only the way to reach the object changed.

The Fluid 5 view exposes just `getRenderingContext()`,
`setRenderingContext()`, `assign()`, `assignMultiple()`, `render()`,
`renderSection()` and `renderPartial()` — a wrapper class that reaches for
anything else will not survive the upgrade.
