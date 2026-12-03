---
title: TYPO3 version validity
scope: typo3
applies_to: []
typo3: ["13", "14", "15"]
see_also: ["typo3/README.md", "typo3/integrator.md", "typo3/developer.md"]
---

# TYPO3 version validity

Which rule applies to which TYPO3 version, and where the rule itself lives. Read
this when unsure whether something still holds in the project's TYPO3 version.

**Major versions only.** Live sites are updated at LTS releases, so every site
runs the latest minor of its major — a rule that arrived in 13.1 and one that
arrived in 13.4 are equally available in a v13 project. The minor version
changes no decision and is therefore not carried here. Where it is ever needed,
it sits in column 3 of the changelog index, one `grep` away.

**Exception: a behaviour change inside a patch release.** When the core changes
how existing code behaves within a maintained major, the release that brought it
is named in full — `from 14.3.6`. A patch update is exactly the moment such a
change breaks a site, and a plain "v14" would also describe the sites that are not
affected yet.

Only rules that **changed between majors** are listed. Rules that hold
everywhere carry no `**Validity:**` line in their guideline file either.

## Integrator

| Topic | v13 | v14 | Rule in |
|---|---|---|---|
| SiteSets ([#103437](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.1/Feature-103437-IntroduceSiteSets.html)) | yes | yes | `integrator.md` |
| `settings.definitions.yaml` flat dot-notation | yes | yes | `integrator.md` |
| New CE Wizard via TCA ([#102834](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.0/Feature-102834-Auto-registrationOfNewContentElementWizardViaTCA.html)) | yes | yes | `integrator.md` |
| `<INCLUDE_TYPOSCRIPT:` ([#105171](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.4/Deprecation-105171-INCLUDE_TYPOSCRIPTTypoScriptSyntax.html)) | deprecated | **removed** | `integrator.md` |
| Allowed content types per backend layout column ([#108623](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.1/Feature-108623-AllowContentElementRestrictionsPerColPos.html)) — replaces EXT:content_defender except `maxitems` | no | **yes** | `integrator.md` |

## Developer

| Topic | v13 | v14 | Rule in |
|---|---|---|---|
| `'type' => 'number'` in TCA | yes | yes | `developer.md` |
| `\PDO::PARAM_INT` | **removed** | removed | `developer.md` |
| `Extbase\Mvc\View\AbstractView`, `Extbase\Mvc\View\ViewInterface` | removed | removed | `developer.md` |
| `StandaloneView`, `TemplateView`, `AbstractTemplateView` ([#104773](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Deprecation-104773-CustomFluidViewsAndExtbase.html) → [#105377](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-105377-DeprecatedFunctionalityRemoved.html)) | deprecated | **removed** | `developer.md` |
| `TypoScriptFrontendController`, `$GLOBALS['TSFE']` ([#105230](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.4/Deprecation-105230-TypoScriptFrontendControllerAndGLOBALSTSFE.html) → [#107831](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-107831-RemovedTypoScriptFrontendController.html)) | deprecated | **removed** | `developer.md` |
| `ViewFactoryInterface` | yes | yes | `developer.md` |
| Extbase respects `fallbackType` for records and relations ([#88886](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.3.x/Important-88886-ExtbasePersistenceRespectsLanguageOverlayType.html)) | no — always "mixed" | **from 14.3.6** — `strict` drops untranslated records | `developer.md` |
| `record-transformation` ([#103783](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.2/Feature-103783-RecordTransformationDataProcessor.html)) | available since 13.2, register it manually | **applied by default** — recommended | `developer.md` |
| Union types in `f:argument` ([#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108148-UnionTypesForViewHelpers.html)) | no | **yes** | `../fluid/README.md` |
| Fluid `.fluid.html` resolution ([#108166](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-108166-FluidFileExtensionAndTemplateResolving.html)) | no | **yes** | `../fluid/README.md` |
| `showitem` shortform label references ([#107789](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-107789-CoreTCATabLabelsUseShortFormReferences.html)) | no | **yes** | `developer.md` |
| FlexForm DS via `columnsOverrides` | no — pointer key | **yes — required** | `developer.md` |
| `ExtensionManagementUtility::addPiFlexFormValue()` ([#107047](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Deprecation-107047-ExtensionManagementUtilityAddPiFlexFormValue.html)) | yes | deprecated, removal announced for v15 | `developer.md` |
| Extension title from `composer.json` ([#108304](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-108304-PopulateExtensionTitleFromComposerJson.html)) | no | **yes** | `developer.md` |
| `ext_emconf.php` optional, metadata in `composer.json` ([#108345](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.2/Deprecation-108345-Deprecation-of-ext-emconf-php.html)) | no — required | **from 14.2** — deprecated without `version` and `providesPackages` in `composer.json`; remove the file once 14.2 is the minimum | `developer.md` |
| `#[Validate(param: …)]`, `#[IgnoreValidation(argumentName: …)]` ([#108227](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Deprecation-108227-UsageOfIgnoreValidationAndValidateAttributesForParametersAtMethodLevel.html)) | yes | deprecated, removal announced for v15 — put the attribute on the parameter | `developer.md` |
| `renderStatic()`, `CompileWithContentArgumentAndRenderStatic` ([#104789](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Deprecation-104789-RenderStaticForFluidViewHelpers.html) → Fluid 5, [#108148](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-108148-Fluid50.html)) | deprecated | **removed** — `render()`, and `getContentArgumentName()` where a content argument is used | `../fluid/README.md` |
| Global Fluid namespaces in `Configuration/Fluid/Namespaces.php` ([#108524](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.1/Feature-108524-ConfigurationFileToRegisterGlobalFluidNamespaces.html)) | no — `TYPO3_CONF_VARS` | **yes** — merging `TYPO3_CONF_VARS` deprecated | `../fluid/typo3.md` |
| `$GLOBALS['TCA']` written in a base TCA file ([#107328](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Important-107328-GLOBALSTCAInBaseTCAFiles.html)) | tolerated | **discarded** — base files must `return` the array | `developer.md` |
| `configurePlugin()` 5th argument ([#105076](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.4/Deprecation-105076-PluginContentElementAndPluginSubTypes.html), [#105538](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Important-105538-ListTypeAndSubTypes.html)) | pass `PLUGIN_TYPE_CONTENT_ELEMENT` — omitted means the deprecated list type | unused — omit it or pass `CType`, anything else throws | `developer.md` |
| `ExtensionManagementUtility::addPlugin()` arguments ([#105377](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Breaking-105377-DeprecatedFunctionalityRemoved.html), [#107047](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-107047-FlexFormEnhancements.html)) | three | **two** — `($itemArray, $flexForm)`; a stale `'CType'` becomes the FlexForm data structure, silently | `developer.md` |
| `IconRegistry` instantiated in `ext_localconf.php` ([#104778](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Deprecation-104778-InstantiationOfIconRegistryInExtLocalconf.html) → #105377) | deprecated | **removed** — exception at boot | `developer.md` |
| `PathUtility::getPublicResourceWebPath()` ([#107537](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Deprecation-107537-getPublicResourcesWebPath.html)) | yes | deprecated — System Resource API | `developer.md` |
| `RegularExpressionValidator` option `errorMessage` ([#102326](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.2/Deprecation-102326-RegularExpressionValidatorValidatorOptionErrorMessage.html) → #105377) | deprecated | **removed** — `message` | `developer.md` |
| `RenderingContext->getRequest()` in ViewHelpers ([#104684](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/13.3/Deprecation-104684-FluidRenderingContext-getRequest.html)) | deprecated | **removed** — `getAttribute(ServerRequestInterface::class)` | `../fluid/typo3.md` |
| `ext_tables.php` in extensions ([#109438](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.3/Deprecation-109438-ExtTablesPhpInExtensions.html)) — user settings and page type record types move out only from 14.2 | yes | **deprecated in 14.3** | `developer.md` |

## XLIFF

| Topic | v13 | v14 | Rule in |
|---|---|---|---|
| XLIFF 2.0 support ([#107710](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.0/Feature-107710-SupportForXLIFF20TranslationFiles.html)) | no — use 1.2 | **yes** | `../xliff/README.md` |
| ICU MessageFormat for plurals ([#104546](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.2/Feature-104546-SupportICUMessageFormatForPluralForms.html)) | no | **yes** | `../xliff/README.md` |
| XLIFF whitespace follows `xml:space` ([#70867](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.2/Important-70867-XLIFFWhitespaceHandlingNowRespectsXmlSpaceAttribute.html)) | no — raw whitespace kept | **yes — collapsed** | `../xliff/README.md` |
| SiteSet `labels.xlf` automatic key resolution | yes | yes | `../xliff/typo3.md` |
| Enum label localization in site settings ([#106640](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.2/Feature-106640-LocalizeEnumLabelsInSiteSettingsDefinitions.html)) | no | **yes** | `../xliff/typo3.md` |
| Translation domain syntax in Extbase validator messages ([#108013](https://docs.typo3.org/c/typo3/cms-core/main/en-us/Changelog/14.3.x/Important-108013-TranslationDomainLabelsInExtbaseValidatorMessages.html)) — shown raw before | no | **after 14.3.12** — not released on 2026-12-03 | `../xliff/typo3.md` |

---

## Date it by usability — but say so when that differs from availability

A row says when something became usable **in practice**, not when the API first
landed in the core. `record-transformation` is the example: the DataProcessor
exists in v13, but only v14 applies it automatically and ships the surrounding
record handling that makes it worth using. Listing it as a v13 feature would be
technically accurate and practically misleading.

**Where the two differ, name both** — "available since v13.2, recommended from
v14". A bare "v14" is read as "does not exist before v14", and a rule that
produces a false version assumption is worse than no rule: it is the kind of
statement an assistant repeats as fact. Where availability and recommendation
coincide, which is the normal case, one version is enough.

## Keeping this table honest

Every row must be backed by a changelog entry or a verified core source
location. To check or extend it:

```bash
grep -ih 'sitesets\|103437' guidelines/typo3/changelog-index/v1*.tsv
```

See `skills/typo3-changelog-harvest/SKILL.md` for the index and how to query it.

## Looking ahead

`changelog-index/v15.tsv` holds the next major's entries, harvested from the
core's `main` branch and marked `provisional`. Use it to choose between two
approaches that both work today — not to write code for a version no project
runs yet. How far ahead new code looks, and how binding each index is, is set
in [`README.md` → New code looks one major ahead](../README.md#new-code-looks-one-major-ahead).
