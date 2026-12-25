/**
 * Linux host platform module — native KVM probe, XDG binary discovery,
 * container engine preference, and POSIX process-group kill.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function defaultBinaryDirs(env = process.env, home = os.homedir()) {
  const xdgData = env.XDG_DATA_HOME || path.join(home, '.local', 'share');
  return [
    '/usr/bin',
    '/usr/local/bin',
    '/usr/libexec',
    path.join(xdgData, 'xplat', 'bin'),
  ];
}

export function probeHypervisor({ accessFn = fs.accessSync } = {}) {
  try {
    accessFn('/dev/kvm', fs.constants.R_OK | fs.constants.W_OK);
    return {
      accel: 'kvm',
      available: true,
      detail: '/dev/kvm accessible',
    };
  } catch (err) {
    if (err?.code === 'EACCES' || err?.code === 'EPERM') {
      return {
        accel: 'tcg',
        available: false,
        detail: '/dev/kvm exists but is not readable/writable (try: sudo usermod -aG kvm $USER)',
      };
    }
    return {
      accel: 'tcg',
      available: false,
      detail: '/dev/kvm not present (falling back to tcg)',
    };
  }
}

export function machineFor(qemuArch) {
  return qemuArch === 'aarch64' ? 'virt' : 'q35';
}

export function killProcessTree(pid) {
  if (!pid) return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      /* already gone */
    }
  }
}

export function preferredContainerEngines() {
  return ['podman', 'docker'];
}
