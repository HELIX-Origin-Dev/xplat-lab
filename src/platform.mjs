/**
 * Host platform primitives — the one place that knows how the current
 * OS/architecture differs, so backends stay portable.
 *
 * Pure resolution helpers (arch → QEMU names, platform → accelerator)
 * are unit-tested; the process helpers wrap the OS calls every backend
 * needs (liveness, tree-kill, a synchronous sleep) identically on
 * Windows, Linux, and macOS.
 */
import { spawnSync } from 'node:child_process';

/** Map a Node arch to QEMU's target naming. */
export function qemuArchFor(nodeArch) {
  switch (nodeArch) {
    case 'x64':
      return 'x86_64';
    case 'arm64':
      return 'aarch64';
    default:
      return nodeArch;
  }
}

/** `qemu-system-<arch>` executable name for a platform/arch pair. */
export function qemuExeName(platform = process.platform, arch = process.arch) {
  const base = `qemu-system-${qemuArchFor(arch)}`;
  return platform === 'win32' ? `${base}.exe` : base;
}

/** `qemu-img` executable name (arch-independent tool) for a platform. */
export function qemuImgName(platform = process.platform) {
  return platform === 'win32' ? 'qemu-img.exe' : 'qemu-img';
}

/**
 * Native hypervisor accelerator for the host platform, with portable
 * emulation (`tcg`) as the fallback when none applies.
 */
export function accelFor(platform = process.platform) {
  switch (platform) {
    case 'win32':
      return 'whpx';
    case 'linux':
      return 'kvm';
    case 'darwin':
      return 'hvf';
    default:
      return 'tcg';
  }
}

/**
 * Liveness probe that works identically everywhere: Node's
 * `process.kill(pid, 0)` checks existence without signalling on
 * Windows, Linux, and macOS alike. `EPERM` means the process exists
 * but belongs to someone else — still alive.
 */
export function pidAlive(pid, killFn = (p, s) => process.kill(p, s)) {
  if (!pid) return false;
  try {
    killFn(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

/**
 * Kill a process and its children. Windows needs `taskkill /T` for the
 * tree; on POSIX the detached children we spawn lead their own process
 * group, so signal the group (`-pid`) with a single-pid fallback.
 */
export function killTree(pid, platform = process.platform) {
  if (!pid) return;
  if (platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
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

/** Synchronous sleep that works on the main thread of every OS Node runs on. */
const waitArray = new Int32Array(new SharedArrayBuffer(4));
export function sleepSyncMs(ms) {
  Atomics.wait(waitArray, 0, 0, ms);
}
