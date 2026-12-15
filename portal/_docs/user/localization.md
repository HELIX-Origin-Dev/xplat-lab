---
title: "Localization"
description: "xplat-lab speaks your system locale — how detection works, what ships, and how to add a language."
slug: "user/localization"
category: "User"
weight: 6
---

## Out of the box

xplat-lab displays in **your system locale** — no flags, no configuration.
Detection follows the gettext convention, first match wins:

1. `LANGUAGE` (a preference list, e.g. `de:en`)
2. `LC_ALL`
3. `LC_MESSAGES`
4. `LANG`
5. the platform's own idea of the locale (on Windows, the system culture)

Tags are normalized to BCP 47 (`de_DE.UTF-8` → `de-DE`, `pt_BR` → `pt-BR`)
and matched against the shipped catalogs.

## Languages shipped

English (source), German, French, Spanish, Brazilian Portuguese, Japanese,
Simplified Chinese and Russian.

## Fallback is per message

A message missing from your language appears in **English** — not a blank,
not a raw id, and never a half-translated screen. Partial catalogs are
therefore always shippable, and languages can grow over time.

Plural and grammar rules are handled by [Project
Fluent](https://projectfluent.org/) using CLDR categories: "1 строка",
"3 строки", "5 строк" in Russian; "1 line" / "2 lines" in English; one form
in Japanese. Nothing is English-shaped by construction.

## Adding or improving a language

1. Copy `locales/en.ftl` to `locales/<tag>.ftl` (e.g. `ko.ftl`).
2. Translate the values — the message ids on the left stay as they are.
   Every Fluent feature is available: plurals via `{ $count -> … }`,
   placeholders as `{ $name }`.
3. Translate as much or as little as you like; missing messages fall back.
4. Run `node scripts/test.mjs` — the suite parses every catalog and checks
   the core surface resolves in every locale.

No code changes are needed: the catalog file name is the locale tag, and
detection picks it up automatically.

## What is not translated

Guest-side content stays as the guest produces it: a test suite's own output,
cloud-init provisioning scripts, and `boot.log` serial console text. The
tool's own interface — TUI, CLI help, progress and error messages — is what
localization covers.
