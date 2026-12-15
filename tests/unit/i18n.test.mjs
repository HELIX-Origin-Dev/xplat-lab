import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FluentBundle, FluentResource } from '@fluent/bundle';

import {
  SOURCE_LOCALE,
  availableLocales,
  createTranslator,
  normalizeLocale,
  systemLocales,
} from '../../src/i18n/index.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.resolve(here, '..', 'fixtures', 'i18n');
const repoLocales = path.resolve(here, '..', '..', 'locales');

describe('normalizeLocale', () => {
  it('strips encodings and maps underscores to BCP 47', () => {
    assert.equal(normalizeLocale('de_DE.UTF-8'), 'de-DE');
    assert.equal(normalizeLocale('pt_BR'), 'pt-BR');
    assert.equal(normalizeLocale('ja'), 'ja');
    assert.equal(normalizeLocale('zh-Hans'), 'zh-Hans');
  });

  it('rejects non-locale noise', () => {
    assert.equal(normalizeLocale('C'), null);
    assert.equal(normalizeLocale(''), null);
    assert.equal(normalizeLocale('nonsense!!'), null);
  });
});

describe('systemLocales', () => {
  it('honours LANGUAGE first (gettext-style precedence)', () => {
    const chain = systemLocales({ LANGUAGE: 'zz', LC_ALL: 'en', LANG: 'en' }, fixtureDir);
    assert.equal(chain[0], 'zz');
  });

  it('falls through LC_ALL and LANG', () => {
    assert.equal(systemLocales({ LC_ALL: 'zz' }, fixtureDir)[0], 'zz');
    assert.equal(systemLocales({ LANG: 'zz' }, fixtureDir)[0], 'zz');
  });

  it('always ends up able to serve the source locale', () => {
    const chain = systemLocales({ LANGUAGE: 'zz' }, fixtureDir);
    assert.ok(chain.includes(SOURCE_LOCALE), `chain ${chain} must include ${SOURCE_LOCALE}`);
  });

  it('drops locales nobody speaks here', () => {
    const chain = systemLocales({ LANGUAGE: 'fr' }, fixtureDir); // no fr fixture
    assert.ok(!chain.includes('fr'));
    assert.ok(chain.includes(SOURCE_LOCALE));
  });

  it('ignores garbage tags like the C locale', () => {
    const chain = systemLocales({ LANGUAGE: 'C', LANG: 'C' }, fixtureDir);
    assert.ok(chain.includes(SOURCE_LOCALE));
  });
});

describe('per-message fallback', () => {
  it('uses the preferred locale when the message exists', () => {
    const t = createTranslator(['zz'], { dir: fixtureDir });
    assert.equal(t('hello'), 'Zz hello');
  });

  it('falls back to English for a message the locale lacks', () => {
    const t = createTranslator(['zz'], { dir: fixtureDir });
    assert.equal(t('only-en'), 'Only English');
  });

  it('returns the id itself when no locale has the message', () => {
    const t = createTranslator(['zz'], { dir: fixtureDir });
    assert.equal(t('nonexistent-id'), 'nonexistent-id');
  });

  it('applies CLDR plural categories per locale', () => {
    const t = createTranslator(['en'], { dir: fixtureDir });
    assert.equal(t('count', { count: 1 }), 'one item');
    assert.equal(t('count', { count: 3 }), '3 items');
  });
});

describe('shipped catalogs', () => {
  it('every locale parses without Fluent errors', () => {
    for (const loc of availableLocales(repoLocales)) {
      const source = fs.readFileSync(path.join(repoLocales, `${loc}.ftl`), 'utf8');
      const errors = new FluentBundle(loc).addResource(new FluentResource(source));
      assert.deepEqual(errors, [], `${loc}.ftl has parse errors`);
    }
  });

  it('every locale resolves the core TUI surface', () => {
    for (const loc of availableLocales(repoLocales)) {
      const tr = createTranslator([loc]);
      assert.notEqual(tr('pane-actions'), 'pane-actions', `${loc}: pane-actions missing`);
      assert.notEqual(tr('hints-nav'), 'hints-nav', `${loc}: hints-nav missing`);
      const lines = tr('output-lines', { count: 2 });
      assert.notEqual(lines, 'output-lines', `${loc}: output-lines missing`);
      assert.match(lines, /2/, `${loc}: output-lines must interpolate the count`);
    }
  });

  it('resolves every message id the code uses (source locale)', () => {
    // The complete inventory of t() ids across src/ and scripts/. A missing
    // one would surface to users as a raw id — this test makes that loud.
    const ids = [
      'title-brand', 'pane-actions', 'pane-details',
      'action-fetch-label', 'action-fetch-desc', 'action-create-label', 'action-create-desc',
      'action-start-label', 'action-start-desc', 'action-wait-label', 'action-wait-desc',
      'action-status-label', 'action-status-desc', 'action-stop-label', 'action-stop-desc',
      'action-reset-label', 'action-reset-desc', 'action-run-label', 'action-run-desc',
      'action-shell-label', 'action-shell-desc',
      'kv-instance', 'kv-backend', 'kv-state', 'kv-ssh', 'kv-image', 'kv-output',
      'status-running', 'status-stopped', 'status-unknown', 'status-working',
      'ssh-reachable', 'ssh-unreachable', 'image-cached', 'image-missing',
      'output-lines', 'hints-nav', 'prompt-hint', 'prompt-run-label', 'prompt-reset-label',
      'banner-line', 'banner-help', 'flash-cancel', 'flash-busy', 'done-exit', 'spawn-failed',
      'cli-help-title', 'cli-help-commands', 'cli-help-flags', 'cli-backends-list', 'cli-error',
      'generic-created',
      'img-fetching-checksums', 'img-verifying', 'img-verified', 'img-mismatch-redownload',
      'img-downloading', 'img-checksum-mismatch', 'img-unknown', 'img-no-checksum-entry',
      'img-cache-dir',
      'qemu-need-qemu', 'qemu-need-img', 'qemu-need-image', 'qemu-generating-key',
      'qemu-seed-written', 'qemu-disk-exists', 'qemu-creating-disk', 'qemu-created',
      'qemu-no-disk', 'qemu-already-state', 'qemu-booting', 'qemu-started',
      'qemu-exited-at-startup', 'qemu-waiting-ssh', 'qemu-ssh-up', 'qemu-ssh-timeout',
      'qemu-not-started', 'qemu-status-started', 'qemu-ssh-reachable', 'qemu-ssh-unreachable',
      'qemu-stopping', 'qemu-not-running', 'qemu-stopped', 'qemu-reset',
      'qemu-cwd-requires', 'qemu-usage-run',
      'docker-no-image', 'docker-exists', 'docker-creating', 'docker-create-failed',
      'docker-already-running', 'docker-start-failed', 'docker-started', 'docker-provisioning',
      'docker-ready', 'docker-never-ready', 'docker-status', 'docker-not-running',
      'docker-stopped', 'docker-reset', 'docker-cwd-requires', 'docker-usage-run',
    ];
    const t = createTranslator([SOURCE_LOCALE]);
    for (const id of ids) {
      assert.notEqual(t(id), id, `en.ftl is missing "${id}"`);
    }
  });
});
