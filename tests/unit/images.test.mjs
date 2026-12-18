import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createHash } from 'node:crypto';

import { downloadArgs, hashFileForExpected, partPathFor } from '../../src/images.mjs';

// Known-answer vectors for "abc" — the algorithm must follow the listing's
// hash length (SHA-256 listings are 64 hex chars, SHA-512 are 128), or a
// Debian (SHA512SUMS) download would never verify.
const SHA256_ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const SHA512_ABC =
  'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a' +
  '2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f';

describe('hashFileForExpected', () => {
  it('uses SHA-256 for 64-hex listings', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xplat-hash-'));
    try {
      const file = path.join(dir, 'abc.bin');
      fs.writeFileSync(file, 'abc');
      assert.equal(hashFileForExpected(file, SHA256_ABC), SHA256_ABC);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('hashes multi-chunk files identically (streaming read)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xplat-hash-'));
    try {
      const file = path.join(dir, 'big.bin');
      // >1 MiB buffer so the chunked loop iterates more than once.
      const data = Buffer.alloc(1024 * 1024 + 12345, 0x61);
      fs.writeFileSync(file, data);
      assert.ok(fs.statSync(file).size > 1024 * 1024);
      const want = createHash('sha256').update(data).digest('hex');
      assert.equal(hashFileForExpected(file, 'x'.repeat(64)), want);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('uses SHA-512 for 128-hex listings', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xplat-hash-'));
    try {
      const file = path.join(dir, 'abc.bin');
      fs.writeFileSync(file, 'abc');
      assert.equal(hashFileForExpected(file, SHA512_ABC), SHA512_ABC);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('resumable download', () => {
  it('names the sidecar next to the target', () => {
    assert.equal(partPathFor('/cache/img.qcow2'), '/cache/img.qcow2.part');
  });

  it('curl args resume into the sidecar', () => {
    const args = downloadArgs('https://example.invalid/img', '/cache/img.part');
    assert.deepEqual(args, ['-fL', '--retry', '3', '-C', '-', '-o', '/cache/img.part', 'https://example.invalid/img']);
  });
});
