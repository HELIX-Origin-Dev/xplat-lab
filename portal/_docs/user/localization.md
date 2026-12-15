---
title: "Localization"
description: "How XPlat Lab picks your language — Fluent catalogs, gettext-style locale resolution, per-message fallback, and CLDR plurals."
slug: "user/localization"
category: "User"
weight: 6
---

XPlat Lab's interface (CLI and TUI alike) is localized with
[Project Fluent](https://projectfluent.org/): messages live in
`locales/<locale>.ftl` catalogs and are looked up through a **fallback
chain**, so a partially translated catalog is always shippable.

## Shipped catalogs

| Locale | Language |
| --- | --- |
| `en` | English (source locale — always present, always last in the chain) |
| `de` | Deutsch |
| `fr` | Français |
| `es` | Español |
| `pt-BR` | Português (Brasil) |
| `ja` | 日本語 |
| `zh-Hans` | 简体中文 |
| `ru` | Русский |

Catalogs are discovered from disk (`locales/*.ftl`) at runtime — no
registry to update when adding one, though the test suite pins which
catalogs exist and that each parses cleanly.

## How your locale is chosen

Resolution is gettext-style, most-wanted first:

1. `LANGUAGE` — a preference *list* (comma-separated, e.g. `de,fr,en`).
2. `LC_ALL`
3. `LC_MESSAGES`
4. `LANG`
5. The platform's own locale (on Windows, the system culture via ICU;
   elsewhere, `Intl` defaults).

Tags are normalized to BCP 47 (encodings/modifiers stripped,
`pt_BR` → `pt-BR`, non-locale noise like `C` rejected), then matched
against available catalogs with Fluent's language negotiation
(`matching` strategy). The resulting chain **always ends in English**:
lookups can never dead-end.

Per system:

```
# Linux / macOS (bash/zsh)
LANGUAGE=de:en xplat …        # or simply:
export LANG=fr_FR.UTF-8
node scripts/vm.mjs status

# Windows (PowerShell) — sets it for the session
$env:LANGUAGE = 'ja'
node scripts/vm.mjs status
```

There is no config-file setting for language; environment is the knob,
which keeps behaviour identical across CLI, TUI, and scripts.

## Fallback behaviour

For every message id, the chain is walked in order:

1. First locale in the chain that has the message **wins** (per-message
   fallback — a catalog missing one string doesn't fall back wholesale).
2. A formatting error (bad placeholder value) degrades to the next
   locale instead of throwing — one bad message must never crash the UI.
3. If no catalog has the id, the message id itself is shown. This is a
   bug signal, not a normal path; the test suite resolves every id the
   code uses against the source catalog.

Fluent isolates (`useIsolating: false`) are disabled for rendering:
bidi isolate characters show as mystery spacing in most terminals, and
this UI is not a bidi context.

## Plurals and grammar

Plural selection is Fluent's job, driven by CLDR categories per locale —
nothing is hand-rolled. English/German/French/Spanish/Portuguese/Russian
use their `one`/`other` shapes as appropriate; Russian additionally has
`few`/`many` under CLDR rules for its categories. Messages that need
count-sensitive grammar use Fluent select expressions keyed on the
count argument; the test suite asserts every shipped catalog implements
the plural categories its locale requires.

This is also why localization here means *linguistic* adaptation, not
word-for-word translation: register, word order around placeholders, and
plural grammar are per-locale concerns, reviewed as text — see
[Extending](/developer/extending/#add-a-locale) for how catalogs are
structured and tested.

## For translators

- Copy `locales/en.ftl` to `locales/<your-locale>.ftl` and translate
  values; keep message ids and `{ $placeholders }` intact.
- Partial catalogs are fine and welcome — untranslated messages fall
  back to English automatically.
- Every catalog must parse without Fluent errors; the suite
  (`node scripts/test.mjs`) checks parseability, core-surface coverage,
  placeholder parity, and plural completeness for all shipped locales.
