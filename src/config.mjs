/**
 * xplat-lab configuration — image catalog, instance profiles, and roots.
 *
 * **Nothing here is machine-specific and no images live in the repository.**
 * Roots resolve in this order (first hit wins per key):
 *
 *   1. environment: `XPLAT_QEMU_DIR`, `XPLAT_CACHE_DIR`, `XPLAT_INSTANCES_DIR`
 *   2. `xplat.local.json` beside the repository root (gitignored) — the
 *      place for per-machine layout (e.g. keeping everything on D:)
 *   3. portable defaults: `~/.xplat/{cache,instances}`, QEMU from PATH
 *
 * Instances are named ("ubuntu", "debian", …) and each gets its own
 * directory under the instances root — the optional multi-VM structure is
 * just more entries in INSTANCES.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { qemuExeName, qemuImgName } from './platform.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Package version (single source: package.json) for title bars/banners. */
export const VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')).version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
})();

function localOverrides() {
  const candidates = [
    process.env.XPLAT_CONFIG,
    path.join(REPO_ROOT, 'xplat.local.json'),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return JSON.parse(fs.readFileSync(candidate, 'utf8'));
    } catch {
      // Missing or malformed — fall through to defaults.
    }
  }
  return {};
}

const overrides = localOverrides();
const home = os.homedir();

export const ROOTS = {
  cache: process.env.XPLAT_CACHE_DIR ?? overrides.cacheDir ?? path.join(home, '.xplat', 'cache'),
  instances:
    process.env.XPLAT_INSTANCES_DIR ?? overrides.instancesDir ?? path.join(home, '.xplat', 'instances'),
  qemuDir: process.env.XPLAT_QEMU_DIR ?? overrides.qemuDir ?? null, // null = find on PATH
};

/**
 * The qemu executables: explicit override directory, or expected on
 * PATH. Names resolve per host platform/arch (see platform.mjs) — an
 * arm64 host runs `qemu-system-aarch64`, never the x86_64 binary.
 */
export const QEMU_EXE = ROOTS.qemuDir
  ? path.join(ROOTS.qemuDir, qemuExeName())
  : qemuExeName();
export const QEMU_IMG = ROOTS.qemuDir
  ? path.join(ROOTS.qemuDir, qemuImgName())
  : qemuImgName();

/**
 * The image catalog — what `fetch` downloads and where its **published**
 * checksum lives. Images are verified against the distro's own release
 * infrastructure before first use and cached outside the repository.
 */
export const IMAGES = {
  'ubuntu-24.04': {
    url: 'https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-amd64.img',
    checksumUrl: 'https://cloud-images.ubuntu.com/noble/current/SHA256SUMS',
    checksumPattern: /\*?noble-server-cloudimg-amd64\.img$/,
    file: 'noble-server-cloudimg-amd64.img',
    distro: 'Ubuntu 24.04 LTS',
  },
  'debian-13': {
    url: 'https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-amd64.qcow2',
    checksumUrl: 'https://cloud.debian.org/images/cloud/trixie/latest/SHA512SUMS',
    checksumPattern: /debian-13-genericcloud-amd64\.qcow2$/,
    file: 'debian-13-genericcloud-amd64.qcow2',
    distro: 'Debian 13 (trixie)',
  },
  // arm64 variants — for arm64 hosts (the *-arm instances below); the
  // container tags for these are the same multi-arch upstream images.
  'ubuntu-24.04-arm64': {
    url: 'https://cloud-images.ubuntu.com/noble/current/noble-server-cloudimg-arm64.img',
    checksumUrl: 'https://cloud-images.ubuntu.com/noble/current/SHA256SUMS',
    checksumPattern: /\*?noble-server-cloudimg-arm64\.img$/,
    file: 'noble-server-cloudimg-arm64.img',
    distro: 'Ubuntu 24.04 LTS (arm64)',
  },
  'debian-13-arm64': {
    url: 'https://cloud.debian.org/images/cloud/trixie/latest/debian-13-genericcloud-arm64.qcow2',
    checksumUrl: 'https://cloud.debian.org/images/cloud/trixie/latest/SHA512SUMS',
    checksumPattern: /debian-13-genericcloud-arm64\.qcow2$/,
    file: 'debian-13-genericcloud-arm64.qcow2',
    distro: 'Debian 13 (trixie, arm64)',
  },
  'fedora-44': {
    url: 'https://download.fedoraproject.org/pub/fedora/linux/releases/44/Cloud/x86_64/images/Fedora-Cloud-Base-Generic-44-1.7.x86_64.qcow2',
    checksumUrl: 'https://download.fedoraproject.org/pub/fedora/linux/releases/44/Cloud/x86_64/images/Fedora-Cloud-44-1.7-x86_64-CHECKSUM',
    // No $ anchor: Fedora lines are "SHA256 (<file>) = <hash>".
    checksumPattern: /Fedora-Cloud-Base-Generic-44-1\.7\.x86_64\.qcow2/,
    file: 'Fedora-Cloud-Base-Generic-44-1.7.x86_64.qcow2',
    distro: 'Fedora Cloud 44',
  },
  // Local/SDK-managed images (not fetched from a public cloud checksum URL):
  'windows-11-eval': {
    localOnly: true,
    file: 'windows-11-eval.qcow2',
    distro: 'Windows 11 (local qcow2)',
  },
  'android-35-x86_64': {
    localOnly: true,
    file: 'android-35-x86_64.avd',
    distro: 'Android 15 (API 35, x86_64)',
  },
};

/**
 * Instance profiles — per-VM settings. `image` names an IMAGES entry.
 * Ports are offset per instance so several can exist without edits (run one
 * at a time on small hosts).
 */
const BASE_INSTANCES = {
  ubuntu: {
    name: 'xplat-ubuntu',
    guestOs: 'linux',
    image: 'ubuntu-24.04',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G', // sparse: only written blocks occupy host disk
    sshPort: 2222, // loopback only
    seedPort: 18888, // loopback only; avoid 8000 — dev tools habitually bind it
    qmpPort: 14442, // loopback QMP socket for headless screendump
    user: 'dev',
    instanceId: 'iid-xplat-ubuntu-001',
  },
  debian: {
    name: 'xplat-debian',
    guestOs: 'linux',
    image: 'debian-13',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G',
    sshPort: 2223,
    seedPort: 18889,
    qmpPort: 14443,
    user: 'dev',
    instanceId: 'iid-xplat-debian-001',
  },
  fedora: {
    name: 'xplat-fedora',
    guestOs: 'linux',
    image: 'fedora-44',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G',
    sshPort: 2224,
    seedPort: 18890,
    qmpPort: 14444,
    user: 'dev',
    instanceId: 'iid-xplat-fedora-001',
  },
  // arm64 instances require an arm64 host (the QEMU binary resolves
  // from the host arch); on x86_64 hosts they exist for reference only.
  'ubuntu-arm': {
    name: 'xplat-ubuntu-arm',
    guestOs: 'linux',
    image: 'ubuntu-24.04-arm64',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G',
    sshPort: 2225,
    seedPort: 18891,
    qmpPort: 14445,
    user: 'dev',
    instanceId: 'iid-xplat-ubuntu-arm-001',
  },
  'debian-arm': {
    name: 'xplat-debian-arm',
    guestOs: 'linux',
    image: 'debian-13-arm64',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G',
    sshPort: 2226,
    seedPort: 18892,
    qmpPort: 14446,
    user: 'dev',
    instanceId: 'iid-xplat-debian-arm-001',
  },
  // Headless Windows VM (QEMU + loopback QMP screendump + OpenSSH).
  windows: {
    name: 'xplat-windows',
    guestOs: 'windows',
    image: 'windows-11-eval',
    ramMb: 2048,
    cpus: 2,
    diskVirtualSize: '40G',
    sshPort: 2227,
    seedPort: 18893,
    qmpPort: 14447,
    user: 'dev',
    instanceId: 'iid-xplat-windows-001',
  },
  // Headless Android AVD (emulator -no-window + adb screencap).
  android: {
    name: 'xplat-android',
    guestOs: 'android',
    defaultBackend: 'android',
    image: 'android-35-x86_64',
    avdName: 'xplat-android-35',
    systemImage: 'system-images;android-35;google_apis;x86_64',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '8G',
    sshPort: 2228,
    seedPort: 18894,
    adbPort: 5554,
    user: 'shell',
    instanceId: 'iid-xplat-android-001',
  },
};

export const INSTANCES = mergeInstanceOverrides(BASE_INSTANCES, overrides.instances);

/**
 * Instance sizing overrides from `xplat.local.json` (`instances` key) —
 * per-machine RAM/CPU/disk/ports without editing tracked source.
 * Only the sizing keys below merge; identity keys (name, image,
 * instanceId) stay tracked so a local file can never silently fork an
 * instance's identity. Unknown instances and keys are ignored.
 * Precedence: local overrides > tracked defaults (roots above already
 * resolved env > local file > defaults).
 */
const SIZING_KEYS = ['ramMb', 'cpus', 'diskVirtualSize', 'sshPort', 'seedPort', 'user'];

export function mergeInstanceOverrides(instances, overrides) {
  if (!overrides || typeof overrides !== 'object') return instances;
  const merged = { ...instances };
  for (const [key, patch] of Object.entries(overrides)) {
    if (!merged[key] || !patch || typeof patch !== 'object') continue;
    const next = { ...merged[key] };
    for (const k of SIZING_KEYS) {
      if (patch[k] !== undefined) next[k] = patch[k];
    }
    merged[key] = next;
  }
  return merged;
}

export const DEFAULT_INSTANCE = 'ubuntu';
export const DEFAULT_BACKEND = 'qemu';

/** Guest Node major mirrors the host's so one toolchain runs in both. */
export const NODE_MAJOR = process.versions.node.split('.')[0];

export function instanceDir(instanceName) {
  return path.join(ROOTS.instances, INSTANCES[instanceName].name);
}

export function imageFile(imageName) {
  return path.join(ROOTS.cache, IMAGES[imageName].file);
}
