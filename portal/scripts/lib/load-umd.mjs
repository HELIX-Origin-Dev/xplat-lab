// Vendored UMD loader for build-time scripts.
//
// The portal vendors js-yaml/marked as UMD bundles (also served to the
// browser as classic scripts). Under the repo's `"type": "module"`,
// Node's require() loads .js files as ESM, where the UMD wrapper's
// `typeof exports` check fails and the bundle attaches to globalThis
// instead of module.exports — yielding an empty namespace. Evaluating
// the bundle with an explicit CommonJS shim loads it as intended,
// regardless of the surrounding module type. Build-time only.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

/**
 * Load a vendored UMD bundle as CommonJS.
 * @param {string} fromUrl import.meta.url of the calling module
 * @param {string} relPath bundle path relative to the calling module
 * @returns {object} the bundle's exports
 */
export function loadUmd(fromUrl, relPath) {
  const here = path.dirname(fileURLToPath(fromUrl));
  const code = fs.readFileSync(path.resolve(here, relPath), 'utf8');
  const mod = { exports: {} };
  const req = createRequire(fromUrl);
  new Function('module', 'exports', 'require', code)(mod, mod.exports, req);
  return mod.exports;
}
