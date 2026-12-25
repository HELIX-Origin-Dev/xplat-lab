import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  buildLinuxVisualScript,
  buildWindowsVisualScript,
  extractBase64Png,
  ppmToPng,
} from '../../src/visual.mjs';
import { buildAndroidArgs, resolveAndroidTool } from '../../src/backends/android.mjs';
import { INSTANCES } from '../../src/config.mjs';

describe('ppmToPng', () => {
  it('encodes a valid P6 PPM into a valid PNG with IHDR/IDAT/IEND', () => {
    const header = Buffer.from('P6\n# QEMU screendump\n2 2\n255\n', 'ascii');
    const pixels = Buffer.from([
      255, 0, 0, 0, 255, 0,
      0, 0, 255, 255, 255, 255,
    ]);
    const png = ppmToPng(Buffer.concat([header, pixels]));
    // PNG magic bytes
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    // IHDR width=2, height=2
    assert.equal(png.subarray(12, 16).toString('ascii'), 'IHDR');
    assert.equal(png.readUInt32BE(16), 2);
    assert.equal(png.readUInt32BE(20), 2);
    assert.ok(png.includes(Buffer.from('IDAT', 'ascii')));
    assert.ok(png.includes(Buffer.from('IEND', 'ascii')));
  });

  it('rejects non-P6 formats', () => {
    assert.throws(() => ppmToPng(Buffer.from('P3\n1 1\n255\n0 0 0\n')), /unsupported PPM format/);
  });
});

describe('extractBase64Png', () => {
  it('extracts PNG bytes between sentinel markers and rejects non-PNG', () => {
    const png = ppmToPng(Buffer.concat([Buffer.from('P6\n1 1\n255\n'), Buffer.from([10, 20, 30])]));
    const wrapped = `noise\n===XPLAT_PNG_BEGIN===\n${png.toString('base64')}\n===XPLAT_PNG_END===\n`;
    const decoded = extractBase64Png(wrapped);
    assert.ok(decoded);
    assert.deepEqual(decoded, png);
    assert.equal(extractBase64Png('===XPLAT_PNG_BEGIN===\nYWJj\n===XPLAT_PNG_END==='), null);
  });
});

describe('visual script builders', () => {
  it('builds a headless Xvfb + scrot Linux snapshot script', () => {
    const script = buildLinuxVisualScript({
      command: '/usr/bin/r34v-player',
      display: ':99',
      geometry: '1280x800x24',
      delaySec: 5,
    });
    assert.match(script, /Xvfb :99 -screen 0 1280x800x24/);
    assert.match(script, /scrot -z/);
    assert.match(script, /===XPLAT_PNG_BEGIN===/);
  });

  it('builds a PowerShell Windows snapshot script', () => {
    const script = buildWindowsVisualScript({ command: 'notepad.exe', delaySec: 3 });
    assert.match(script, /CopyFromScreen/);
    assert.match(script, /===XPLAT_PNG_BEGIN===/);
  });
});

describe('android backend helpers', () => {
  it('builds headless emulator arguments with no host GUI window', () => {
    const args = buildAndroidArgs(INSTANCES.android);
    assert.ok(args.includes('-no-window'));
    assert.ok(args.includes('-no-audio'));
    assert.ok(args.includes('-gpu'));
    assert.ok(args.includes('swiftshader_indirect'));
  });

  it('resolves platform-specific tool names', () => {
    assert.equal(resolveAndroidTool('adb', {}, 'linux'), 'adb');
    assert.equal(resolveAndroidTool('adb', {}, 'win32'), 'adb.exe');
    assert.equal(resolveAndroidTool('avdmanager', {}, 'win32'), 'avdmanager.bat');
  });
});
