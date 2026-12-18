import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  accelFor,
  pidAlive,
  qemuArchFor,
  qemuExeName,
  qemuImgName,
  sleepSyncMs,
} from '../../src/platform.mjs';

describe('qemuArchFor', () => {
  test('maps Node arches to QEMU naming', () => {
    assert.equal(qemuArchFor('x64'), 'x86_64');
    assert.equal(qemuArchFor('arm64'), 'aarch64');
    assert.equal(qemuArchFor('ppc64'), 'ppc64');
  });
});

describe('qemuExeName / qemuImgName', () => {
  test('Windows gets .exe suffixes on both arches', () => {
    assert.equal(qemuExeName('win32', 'x64'), 'qemu-system-x86_64.exe');
    assert.equal(qemuExeName('win32', 'arm64'), 'qemu-system-aarch64.exe');
    assert.equal(qemuImgName('win32'), 'qemu-img.exe');
  });

  test('POSIX names carry no suffix', () => {
    assert.equal(qemuExeName('linux', 'x64'), 'qemu-system-x86_64');
    assert.equal(qemuExeName('darwin', 'arm64'), 'qemu-system-aarch64');
    assert.equal(qemuImgName('linux'), 'qemu-img');
    assert.equal(qemuImgName('darwin'), 'qemu-img');
  });
});

describe('accelFor', () => {
  test('picks the native hypervisor per platform', () => {
    assert.equal(accelFor('win32'), 'whpx');
    assert.equal(accelFor('linux'), 'kvm');
    assert.equal(accelFor('darwin'), 'hvf');
  });

  test('falls back to portable emulation elsewhere', () => {
    assert.equal(accelFor('freebsd'), 'tcg');
    assert.equal(accelFor('aix'), 'tcg');
  });
});

describe('pidAlive', () => {
  test('no/signal-0 success means alive', () => {
    assert.equal(pidAlive(0), false);
    assert.equal(pidAlive(undefined), false);
    assert.equal(pidAlive(4242, () => {}), true);
  });

  test('ESRCH means dead, EPERM means alive (someone else\'s process)', () => {
    const esrch = () => {
      const e = new Error('no such process');
      e.code = 'ESRCH';
      throw e;
    };
    const eperm = () => {
      const e = new Error('operation not permitted');
      e.code = 'EPERM';
      throw e;
    };
    assert.equal(pidAlive(4242, esrch), false);
    assert.equal(pidAlive(4242, eperm), true);
  });
});

describe('sleepSyncMs', () => {
  test('sleeps roughly the requested time without throwing', () => {
    const start = Date.now();
    sleepSyncMs(30);
    assert.ok(Date.now() - start >= 25);
  });
});
