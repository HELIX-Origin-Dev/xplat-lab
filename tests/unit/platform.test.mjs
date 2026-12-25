import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  accelFor,
  cpuFor,
  machineFor,
  pidAlive,
  qemuArchFor,
  qemuExeName,
  qemuImgName,
  resolveBinary,
  sleepSyncMs,
} from '../../src/platform.mjs';
import { probeHypervisor as probeLinuxHypervisor } from '../../src/platform/linux.mjs';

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

describe('cpuFor / machineFor', () => {
  test('picks qemu64 for x86_64 under tcg and max otherwise', () => {
    assert.equal(cpuFor('tcg', 'x86_64'), 'qemu64');
    assert.equal(cpuFor('kvm', 'x86_64'), 'max');
    assert.equal(cpuFor('tcg', 'aarch64'), 'max');
  });

  test('picks virt on arm64 and q35 on x64 per OS', () => {
    assert.equal(machineFor('win32', 'x64'), 'q35,kernel-irqchip=off');
    assert.equal(machineFor('linux', 'x64'), 'q35');
    assert.equal(machineFor('darwin', 'x64'), 'q35');
    assert.equal(machineFor('linux', 'arm64'), 'virt');
    assert.equal(machineFor('darwin', 'arm64'), 'virt');
    assert.equal(machineFor('win32', 'arm64'), 'virt');
  });
});

describe('linux probeHypervisor', () => {
  test('reports kvm when /dev/kvm is accessible', () => {
    const res = probeLinuxHypervisor({ accessFn: () => {} });
    assert.equal(res.accel, 'kvm');
    assert.equal(res.available, true);
  });

  test('falls back to tcg on EACCES and ENOENT', () => {
    const eacces = () => {
      const err = new Error('permission denied');
      err.code = 'EACCES';
      throw err;
    };
    const enoent = () => {
      const err = new Error('no such file');
      err.code = 'ENOENT';
      throw err;
    };
    const denied = probeLinuxHypervisor({ accessFn: eacces });
    assert.equal(denied.accel, 'tcg');
    assert.equal(denied.available, false);
    assert.match(denied.detail, /not readable\/writable/);

    const missing = probeLinuxHypervisor({ accessFn: enoent });
    assert.equal(missing.accel, 'tcg');
    assert.equal(missing.available, false);
    assert.match(missing.detail, /not present/);
  });
});

describe('resolveBinary', () => {
  test('checks explicit paths directly', () => {
    const exists = (p) => p === '/opt/qemu/bin/qemu-system-x86_64';
    assert.equal(
      resolveBinary('/opt/qemu/bin/qemu-system-x86_64', { platform: 'linux', env: {}, existsFn: exists }),
      '/opt/qemu/bin/qemu-system-x86_64'
    );
    assert.equal(
      resolveBinary('/opt/qemu/bin/missing', { platform: 'linux', env: {}, existsFn: exists }),
      null
    );
  });

  test('searches extraDirs before PATH on POSIX', () => {
    const exists = (p) => p === '/custom/bin/qemu-img' || p === '/usr/bin/qemu-img';
    assert.equal(
      resolveBinary('qemu-img', {
        platform: 'linux',
        env: { PATH: '/usr/bin:/bin' },
        extraDirs: ['/custom/bin'],
        existsFn: exists,
      }),
      '/custom/bin/qemu-img'
    );
  });

  test('honors PATHEXT on Windows and returns null when absent', () => {
    const exists = (p) => p === 'C:\\Tools\\qemu\\qemu-img.exe';
    assert.equal(
      resolveBinary('qemu-img', {
        platform: 'win32',
        env: { PATH: 'C:\\Tools\\qemu', PATHEXT: '.EXE;.BAT' },
        home: 'C:\\Users\\test',
        existsFn: exists,
      }),
      'C:\\Tools\\qemu\\qemu-img.exe'
    );
    assert.equal(
      resolveBinary('nonexistent-tool', {
        platform: 'linux',
        env: { PATH: '/usr/bin' },
        existsFn: () => false,
      }),
      null
    );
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
