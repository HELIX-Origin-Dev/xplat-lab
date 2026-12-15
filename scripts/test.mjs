#!/usr/bin/env node
/**
 * Test runner — the dependency-free unit suite (`node:test`).
 *
 * Usage: node scripts/test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const unitDir = path.join(root, 'tests', 'unit');

const files = fs
  .readdirSync(unitDir)
  .filter((name) => name.endsWith('.test.mjs'))
  .sort()
  .map((name) => path.join(unitDir, name));

if (files.length === 0) {
  console.error('no test files found in tests/unit/');
  process.exit(1);
}

const res = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(res.status ?? 1);
