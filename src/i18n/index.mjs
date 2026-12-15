/**
 * Localization — Fluent-based and system-locale aware.
 *
 * Messages live in `locales/<locale>.ftl` (Project Fluent syntax) and are
 * looked up through a **fallback chain**: a message missing from the user's
 * locale falls back to English per message, so partial translations are
 * always shippable. Plural and select grammar is Fluent's job (CLDR
 * categories per locale) — nothing is hand-rolled here.
 *
 * Locale negotiation is gettext-style:
 *   LANGUAGE (preference list) > LC_ALL > LC_MESSAGES > LANG
 * then the platform's own idea of the locale (Windows reflects the system
 * culture through ICU), normalized to BCP 47 and matched against the
 * available catalogs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { FluentBundle, FluentResource } from '@fluent/bundle';
import { negotiateLanguages } from '@fluent/langneg';

const LOCALES_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'locales'
);

export const SOURCE_LOCALE = 'en';

const bundles = new Map();

/** The .ftl catalogs present on disk (file names without extension). */
export function availableLocales(dir = LOCALES_DIR) {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.ftl'))
    .map((f) => f.slice(0, -4))
    .sort();
}

/** Normalize a locale tag: drop the encoding/modifier, '_' → '-'. */
export function normalizeLocale(tag) {
  const base = String(tag).split('.')[0].replace('_', '-');
  return /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)*$/.test(base) ? base : null;
}

/**
 * The user's preferred locales, most wanted first, matched against what is
 * available — always ending in the source locale so lookups never dead-end.
 */
export function systemLocales(env = process.env, dir = LOCALES_DIR) {
  const requested = [];
  for (const key of ['LANGUAGE', 'LC_ALL', 'LC_MESSAGES', 'LANG']) {
    for (const part of String(env[key] ?? '').split(',')) {
      const norm = normalizeLocale(part);
      if (norm && !requested.includes(norm)) requested.push(norm);
    }
  }
  const intlLocale = normalizeLocale(new Intl.DateTimeFormat().resolvedOptions().locale);
  if (intlLocale && !requested.includes(intlLocale)) requested.push(intlLocale);

  return negotiateLanguages(requested.length ? requested : [SOURCE_LOCALE], availableLocales(dir), {
    defaultLocale: SOURCE_LOCALE,
    strategy: 'matching',
  });
}

function loadBundle(locale, dir = LOCALES_DIR) {
  const cacheKey = `${dir}|${locale}`;
  if (bundles.has(cacheKey)) return bundles.get(cacheKey);
  const source = fs.readFileSync(path.join(dir, `${locale}.ftl`), 'utf8');
  // useIsolating: false — Fluent's bidi isolate characters render as
  // mystery spacing in many terminals; the TUI is not a bidi context.
  const bundle = new FluentBundle(locale, { useIsolating: false });
  bundle.addResource(new FluentResource(source));
  bundles.set(cacheKey, bundle);
  return bundle;
}

/**
 * Build a translator over a fallback chain of locales.
 *
 * @param {string[]} [locales] preferred chain; defaults to the system's
 * @param {{ dir?: string }} [opts] catalog directory (tests use fixtures)
 * @returns {(id: string, args?: Record<string, unknown>) => string}
 */
export function createTranslator(locales, opts = {}) {
  const dir = opts.dir ?? LOCALES_DIR;
  // Every chain ends in the source locale: lookups never dead-end, so a
  // partial catalog is always shippable.
  const requested = locales?.length ? [...locales] : systemLocales(process.env, dir);
  if (!requested.includes(SOURCE_LOCALE)) requested.push(SOURCE_LOCALE);
  const chain = requested;
  return function t(id, args) {
    for (const locale of chain) {
      let bundle;
      try {
        bundle = loadBundle(locale, dir);
      } catch {
        continue; // missing catalog — fall through
      }
      const msg = bundle.hasMessage(id) ? bundle.getMessage(id) : null;
      if (!msg?.value) continue;
      try {
        // An errors array keeps a bad placeholder from throwing — the UI
        // shows a degraded string instead of crashing over one message.
        return bundle.formatPattern(msg.value, args, []);
      } catch {
        continue;
      }
    }
    return id; // last resort: the message id itself
  };
}

/** The default translator — system locale, lazy. */
let defaultT = null;
export function t(id, args) {
  if (!defaultT) defaultT = createTranslator();
  return defaultT(id, args);
}

/** Tests: drop the cached default translator (e.g. after env changes). */
export function resetDefaultTranslator() {
  defaultT = null;
  bundles.clear();
}
