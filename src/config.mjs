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
};

/**
 * Instance profiles — per-VM settings. `image` names an IMAGES entry.
 * Ports are offset per instance so several can exist without edits (run one
 * at a time on small hosts).
 */
export const INSTANCES = {
  ubuntu: {
    name: 'xplat-ubuntu',
    image: 'ubuntu-24.04',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G', // sparse: only written blocks occupy host disk
    sshPort: 2222, // loopback only
    seedPort: 18888, // loopback only; avoid 8000 — dev tools habitually bind it
    user: 'dev',
    instanceId: 'iid-xplat-ubuntu-001',
  },
  debian: {
    name: 'xplat-debian',
    image: 'debian-13',
    ramMb: 1536,
    cpus: 2,
    diskVirtualSize: '20G',
    sshPort: 2223,
    seedPort: 18889,
    user: 'dev',
    instanceId: 'iid-xplat-debian-001',
  },
};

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
