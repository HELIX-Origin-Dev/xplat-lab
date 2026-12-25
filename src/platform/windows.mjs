/**
 * Windows host platform module — native WHPX/Hypervisor probe, standard
 * Windows binary discovery, container engine preference, and taskkill
 * process-tree termination.
 */
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function defaultBinaryDirs(env = process.env, home = os.homedir()) {
  const programFiles = env.ProgramFiles || 'C:\\Program Files';
  const localAppData = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const programData = env.ProgramData || 'C:\\ProgramData';
  return [
    path.join(programFiles, 'qemu'),
    path.join(localAppData, 'Programs', 'qemu'),
    path.join(programFiles, 'Docker', 'Docker', 'resources', 'bin'),
    path.join(home, 'scoop', 'shims'),
    path.join(programData, 'chocolatey', 'bin'),
  ];
}

export function probeHypervisor({
  runFn = (cmd, args, opts) => spawnSync(cmd, args, opts),
} = {}) {
  try {
    const res = runFn(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        '(Get-CimInstance Win32_ComputerSystem).HypervisorPresent',
      ],
      { encoding: 'utf8', timeout: 3000 }
    );
    const out = String(res?.stdout ?? '').trim().toLowerCase();
    if (res && res.status === 0 && out === 'true') {
      return {
        accel: 'whpx',
        available: true,
        detail: 'Windows Hypervisor Platform (WHPX) detected',
      };
    }
    if (res && res.status === 0 && out === 'false') {
      return {
        accel: 'whpx',
        available: false,
        detail: 'Hypervisor not reported present (enable Windows Hypervisor Platform or use tcg)',
      };
    }
  } catch {
    /* fall through to assumed WHPX */
  }
  return {
    accel: 'whpx',
    available: true,
    detail: 'WHPX assumed (probe unavailable)',
  };
}

export function machineFor(qemuArch) {
  return qemuArch === 'aarch64' ? 'virt' : 'q35,kernel-irqchip=off';
}

export function killProcessTree(pid) {
  if (!pid) return;
  spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
}

export function preferredContainerEngines() {
  return ['docker', 'podman'];
}
