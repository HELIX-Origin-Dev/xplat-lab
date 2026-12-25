/**
 * macOS host platform module — native Hypervisor.framework (HVF) probe,
 * Homebrew/OrbStack/Colima binary discovery, container engine preference,
 * and POSIX process-group kill.
 */
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function defaultBinaryDirs(_env = process.env, home = os.homedir()) {
  return [
    '/opt/homebrew/bin',
    '/usr/local/bin',
    '/Applications/Docker.app/Contents/Resources/bin',
    path.join(home, '.orbstack', 'bin'),
    path.join(home, '.colima', 'bin'),
  ];
}

export function probeHypervisor({
  runFn = (cmd, args, opts) => spawnSync(cmd, args, opts),
} = {}) {
  try {
    const res = runFn('sysctl', ['-n', 'kern.hv_support'], {
      encoding: 'utf8',
      timeout: 3000,
    });
    if (res && res.status === 0 && String(res.stdout ?? '').trim() === '1') {
      return {
        accel: 'hvf',
        available: true,
        detail: 'Hypervisor.framework (HVF) available',
      };
    }
  } catch {
    /* fall through to tcg */
  }
  return {
    accel: 'tcg',
    available: false,
    detail: 'HVF unavailable (falling back to tcg)',
  };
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
  return ['docker', 'podman'];
}
