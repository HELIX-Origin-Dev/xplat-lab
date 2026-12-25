/**
 * Host platform dispatcher — the single place callers import for OS/arch
 * differences. Per-OS behavior lives in `./platform/{linux,macos,windows}.mjs`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import * as linuxPlatform from './platform/linux.mjs';
import * as macosPlatform from './platform/macos.mjs';
import * as windowsPlatform from './platform/windows.mjs';

const fallbackPlatform = {
  defaultBinaryDirs: () => [],
  probeHypervisor: () => ({
    accel: 'tcg',
    available: false,
    detail: 'no native hypervisor for this platform (falling back to tcg)',
  }),
  machineFor: (qemuArch) => (qemuArch === 'aarch64' ? 'virt' : 'q35'),
  killProcessTree: linuxPlatform.killProcessTree,
  preferredContainerEngines: () => ['docker', 'podman'],
};

/** Select the OS-specific platform module. */
export function getPlatformModule(platform = process.platform) {
  switch (platform) {
    case 'win32':
      return windowsPlatform;
    case 'darwin':
      return macosPlatform;
    case 'linux':
      return linuxPlatform;
    default:
      return fallbackPlatform;
  }
}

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
 * Nominal native hypervisor accelerator for the host platform, with
 * portable emulation (`tcg`) as the fallback when none applies.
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

/** Probe native hypervisor availability on the host OS. */
export function probeHypervisor(platform = process.platform, probeOpts) {
  return getPlatformModule(platform).probeHypervisor(probeOpts);
}

/** Effective accelerator string after probing host hypervisor availability. */
export function effectiveAccel(platform = process.platform, probeOpts) {
  return probeHypervisor(platform, probeOpts).accel;
}

/** Pick a safe QEMU `-cpu` model for the accelerator and target arch. */
export function cpuFor(accel, qemuArch = qemuArchFor(process.arch)) {
  if (accel === 'tcg' && qemuArch === 'x86_64') return 'qemu64';
  return 'max';
}

/** Pick the QEMU `-machine` value for a host platform/arch pair. */
export function machineFor(platform = process.platform, arch = process.arch) {
  return getPlatformModule(platform).machineFor(qemuArchFor(arch));
}

function splitPathEnv(pathEnv, platform) {
  if (!pathEnv) return [];
  const sep = platform === 'win32' ? ';' : ':';
  return String(pathEnv).split(sep).filter(Boolean);
}

function pathExtensions(env, platform) {
  if (platform !== 'win32') return [''];
  const raw = env?.PATHEXT || '.EXE;.CMD;.BAT;.COM';
  const exts = String(raw)
    .split(';')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return exts.length > 0 ? exts : ['.exe', '.cmd', '.bat'];
}

/**
 * Resolve an executable by explicit path, extra directories, PATH, and
 * OS-standard binary locations. Returns the matched path string or `null`.
 */
export function resolveBinary(
  nameOrPath,
  {
    platform = process.platform,
    env = process.env,
    home = os.homedir(),
    extraDirs = [],
    existsFn = fs.existsSync,
  } = {}
) {
  if (!nameOrPath) return null;
  const join = platform === 'win32' ? path.win32.join : path.posix.join;
  const isExplicit = nameOrPath.includes('/') || nameOrPath.includes('\\');
  const exts = pathExtensions(env, platform);
  const hasKnownExt =
    platform === 'win32' && exts.some((ext) => nameOrPath.toLowerCase().endsWith(ext));

  if (isExplicit) {
    if (existsFn(nameOrPath)) return nameOrPath;
    if (platform === 'win32' && !hasKnownExt) {
      for (const ext of exts) {
        const candidate = `${nameOrPath}${ext}`;
        if (existsFn(candidate)) return candidate;
      }
    }
    return null;
  }

  const dirs = [
    ...extraDirs.filter(Boolean),
    ...splitPathEnv(env?.PATH, platform),
    ...getPlatformModule(platform).defaultBinaryDirs(env, home),
  ];

  const seen = new Set();
  for (const dir of dirs) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    const exact = join(dir, nameOrPath);
    if (existsFn(exact)) return exact;
    if (platform === 'win32' && !hasKnownExt) {
      for (const ext of exts) {
        const candidate = join(dir, `${nameOrPath}${ext}`);
        if (existsFn(candidate)) return candidate;
      }
    }
  }
  return null;
}

/**
 * Aggregate host runtime capabilities for the `doctor` command.
 */
export function hostCapabilities(roots = {}, opts = {}) {
  const platform = opts.platform ?? process.platform;
  const arch = opts.arch ?? process.arch;
  const env = opts.env ?? process.env;
  const home = opts.home ?? os.homedir();
  const extraDirs = roots?.qemuDir ? [roots.qemuDir] : [];
  const androidRoot = env.ANDROID_HOME || env.ANDROID_SDK_ROOT || null;
  const androidExtra = androidRoot
    ? [
        path.join(androidRoot, 'platform-tools'),
        path.join(androidRoot, 'emulator'),
        path.join(androidRoot, 'cmdline-tools', 'latest', 'bin'),
        path.join(androidRoot, 'tools', 'bin'),
      ]
    : [];
  const find = (bin, extra = []) =>
    resolveBinary(bin, { platform, env, home, extraDirs: extra });

  return {
    platform,
    arch,
    qemuArch: qemuArchFor(arch),
    cpus: os.cpus().length,
    totalRamMb: Math.round(os.totalmem() / (1024 * 1024)),
    freeRamMb: Math.round(os.freemem() / (1024 * 1024)),
    hypervisor: probeHypervisor(platform, opts.probeOpts),
    preferredContainerEngines: getPlatformModule(platform).preferredContainerEngines(),
    tools: {
      qemu: find(qemuExeName(platform, arch), extraDirs),
      qemuImg: find(qemuImgName(platform), extraDirs),
      ssh: find('ssh'),
      sshKeygen: find('ssh-keygen'),
      scp: find('scp'),
      curl: find('curl'),
      docker: find('docker'),
      podman: find('podman'),
      adb: find('adb', androidExtra),
      emulator: find('emulator', androidExtra),
      avdmanager: find('avdmanager', androidExtra),
    },
    roots: {
      cache: roots?.cache ?? null,
      instances: roots?.instances ?? null,
      qemuDir: roots?.qemuDir ?? null,
    },
  };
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
 * Kill a process and its children via the OS platform module.
 */
export function killTree(pid, platform = process.platform) {
  getPlatformModule(platform).killProcessTree(pid);
}

/** Synchronous sleep that works on the main thread of every OS Node runs on. */
const waitArray = new Int32Array(new SharedArrayBuffer(4));
export function sleepSyncMs(ms) {
  Atomics.wait(waitArray, 0, 0, ms);
}
