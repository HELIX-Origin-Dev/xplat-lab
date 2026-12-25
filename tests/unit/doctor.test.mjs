import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { formatDoctorReport } from '../../src/doctor.mjs';

const HEALTHY = {
  platform: 'linux',
  arch: 'x64',
  qemuArch: 'x86_64',
  cpus: 4,
  totalRamMb: 4096,
  freeRamMb: 2048,
  hypervisor: { accel: 'kvm', available: true, detail: '/dev/kvm accessible' },
  preferredContainerEngines: ['podman', 'docker'],
  tools: {
    qemu: '/usr/bin/qemu-system-x86_64',
    qemuImg: '/usr/bin/qemu-img',
    ssh: '/usr/bin/ssh',
    sshKeygen: '/usr/bin/ssh-keygen',
    scp: '/usr/bin/scp',
    curl: '/usr/bin/curl',
    docker: null,
    podman: '/usr/bin/podman',
    adb: null,
    emulator: null,
    avdmanager: null,
  },
  roots: {
    cache: '/tmp/xplat/cache',
    instances: '/tmp/xplat/instances',
    qemuDir: null,
  },
};

describe('formatDoctorReport', () => {
  it('renders readable host, hypervisor, tools, and roots sections', () => {
    const out = formatDoctorReport(HEALTHY);
    assert.match(out, /xplat-lab doctor/);
    assert.match(out, /\[ok\] kvm — \/dev\/kvm accessible/);
    assert.match(out, /qemu\s+:\s+\[ok\] \/usr\/bin\/qemu-system-x86_64/);
    assert.match(out, /podman\s+:\s+\[ok\] \/usr\/bin\/podman/);
    assert.match(out, /docker\s+:\s+\[--\] missing/);
    assert.match(out, /qemuDir\s+:\s+\(PATH \+ OS defaults\)/);
  });

  it('flags unavailable hypervisors with [warn] and supports JSON output', () => {
    const degraded = {
      ...HEALTHY,
      hypervisor: { accel: 'tcg', available: false, detail: '/dev/kvm not present' },
    };
    assert.match(formatDoctorReport(degraded), /\[warn\] tcg — \/dev\/kvm not present/);
    const json = formatDoctorReport(degraded, { json: true });
    const parsed = JSON.parse(json);
    assert.equal(parsed.platform, 'linux');
    assert.equal(parsed.hypervisor.accel, 'tcg');
  });
});
