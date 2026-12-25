/**
 * Image fetching — downloads cloud images and verifies them against the
 * distro's **published** checksums before they are ever used.
 *
 * Nothing here trusts a download implicitly: the checksum source is the
 * distro's own release infrastructure, and a mismatch aborts. Images are
 * cached outside the repository and never live in the source tree.
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

import { IMAGES, ROOTS, imageFile } from './config.mjs';
import { t } from './i18n/index.mjs';

function log(msg) {
  process.stdout.write(`[xplat] ${msg}\n`);
}

/**
 * Hash a file with the algorithm its checksum listing uses: SHA-256
 * listings are 64 hex chars, SHA-512 listings 128. Hashing a SHA-512
 * listing with SHA-256 can never match — Debian would re-download and
 * fail verification forever (caught before first Debian fetch).
 */
export function hashFileForExpected(filePath, expectedHex) {
  const algo = expectedHex.length === 128 ? 'sha512' : 'sha256';
  const hash = createHash(algo);
  // Chunked read: cloud images are gigabytes — hashing must hold
  // constant memory, never whole-file-in-RAM.
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(1024 * 1024);
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, n));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest('hex');
}

/** In-progress download path: resumed across runs, renamed on verify. */
export function partPathFor(target) {
  return `${target}.part`;
}

/** curl arguments for a resumable download into `partPath`. */
export function downloadArgs(url, partPath) {
  return ['-fL', '--retry', '3', '-C', '-', '-o', partPath, url];
}

/**
 * Find the expected hash for our file in a distro checksum listing.
 * Two published formats exist in the catalog:
 *   "<hash>  <name>" / "<hash> *<name>"        (Ubuntu, Debian)
 *   "SHA256 (<name>) = <hash>"                  (Fedora CHECKSUM files)
 */
export function expectedHash(listing, imageName) {
  const entry = listing
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => imageName.checksumPattern.test(line));
  if (!entry) return null;
  const fedora = entry.match(/=\s*([0-9a-f]{64,128})\s*$/i);
  if (fedora) return fedora[1].toLowerCase();
  const hash = entry.split(/\s+/)[0];
  return /^[0-9a-f]{64,128}$/i.test(hash) ? hash.toLowerCase() : null;
}

/**
 * Ensure a catalog image exists and matches its published checksum.
 * Downloads when missing or when the checksum does not match (repair).
 */
export function fetchImage(imageName) {
  const image = IMAGES[imageName];
  if (!image) {
    throw new Error(
      t('img-unknown', { name: imageName, known: Object.keys(IMAGES).join(', ') })
    );
  }

  if (image.localOnly) {
    log(`${imageName}: local/SDK-managed image (${image.distro}) — place ${image.file} in ${ROOTS.cache} or run create for AVD setup.`);
    return imageFile(imageName);
  }

  fs.mkdirSync(ROOTS.cache, { recursive: true });
  const target = imageFile(imageName);

  // The checksum listing is fetched every time: cheap, and it catches a
  // superseded or corrupted local file.
  log(t('img-fetching-checksums', { url: image.checksumUrl }));
  const listing = execFileSync(
    'curl',
    ['-fsSL', '--retry', '3', image.checksumUrl],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }
  );
  const expected = expectedHash(listing, image);
  if (!expected) {
    throw new Error(
      t('img-no-checksum-entry', { file: image.file, url: image.checksumUrl })
    );
  }

  if (fs.existsSync(target)) {
    log(t('img-verifying', { file: image.file }));
    const actual = hashFileForExpected(target, expected);
    if (actual === expected) {
      log(t('img-verified', { name: imageName, hash: expected.slice(0, 12) }));
      return target;
    }
    log(t('img-mismatch-redownload', { name: imageName }));
    fs.rmSync(target, { force: true });
  }

  // Download to a `.part` sidecar and rename only after verification:
  // an interrupted multi-GB fetch resumes (`curl -C -`) instead of
  // restarting from zero, and a corrupt cache entry is never
  // half-overwritten.
  const part = partPathFor(target);
  log(t('img-downloading', { url: image.url }));
  execFileSync('curl', downloadArgs(image.url, part), { stdio: 'inherit' });

  log(t('img-verifying', { file: image.file }));
  const actual = hashFileForExpected(part, expected);
  if (actual !== expected) {
    fs.rmSync(part, { force: true });
    throw new Error(
      t('img-checksum-mismatch', { file: image.file, expected, actual })
    );
  }
  fs.renameSync(part, target);
  log(t('img-verified', { name: imageName, hash: expected.slice(0, 12) }));
  return target;
}

/** Report what is cached and verified — no network. */
export function listImages() {
  for (const [name, image] of Object.entries(IMAGES)) {
    const file = imageFile(name);
    const present = fs.existsSync(file);
    const size = present ? (fs.statSync(file).size / 1024 ** 2).toFixed(1) + ' MB' : '—';
    const word = present ? t('image-cached') : t('image-missing');
    log(`${name.padEnd(12)} ${image.distro.padEnd(20)} ${word}  ${size}`);
  }
  log(t('img-cache-dir', { dir: ROOTS.cache }));
}
