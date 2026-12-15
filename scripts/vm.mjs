#!/usr/bin/env node
/**
 * xplat-lab entry point — thin by design. All logic lives in `src/`;
 * this file only resolves its own path (the QEMU backend spawns a detached
 * `serve` child through it) and forwards the exit code.
 */
import { fileURLToPath } from 'node:url';
import { main } from '../src/cli.mjs';
import { t } from '../src/i18n/index.mjs';

const entryScript = fileURLToPath(import.meta.url);
main(process.argv.slice(2), entryScript)
  .then((code) => process.exit(code ?? 0))
  .catch((err) => {
    process.stderr.write(t('cli-error', { error: err?.message ?? err }) + '\n');
    process.exit(1);
  });
