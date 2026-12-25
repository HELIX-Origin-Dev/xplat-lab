/**
 * Backend registry — the one place that knows which executors exist.
 *
 * Every backend implements the same surface:
 *   create() start() wait() status() stop() reset() run(argv) ssh() copy(src, dst) screenshot(outPath, opts)
 * (plus `serve` for QEMU's internal seed server). Selection is by name;
 * nothing outside this module imports a concrete backend.
 */
import { DEFAULT_BACKEND, INSTANCES, DEFAULT_INSTANCE, instanceDir } from '../config.mjs';
import { buildQemuBackend } from './qemu.mjs';
import { buildDockerBackend, buildContainerBackend } from './docker.mjs';
import { buildAndroidBackend } from './android.mjs';

export const BACKEND_NAMES = ['qemu', 'docker', 'podman', 'android'];

/**
 * @param {string} instanceName key into INSTANCES ("ubuntu", "debian", "windows", "android", …)
 * @param {string | undefined} backendName "qemu" | "docker" | "podman" | "android"
 * @param {string} entryScript path of scripts/vm.mjs (for detached children)
 */
export function createBackend(instanceName, backendName, entryScript) {
  const key = instanceName ?? DEFAULT_INSTANCE;
  const instance = INSTANCES[key];
  if (!instance) {
    throw new Error(
      `unknown instance "${instanceName}" — known: ${Object.keys(INSTANCES).join(', ')}`
    );
  }
  const name = backendName ?? instance.defaultBackend ?? DEFAULT_BACKEND;
  const dir = instanceDir(key);

  switch (name) {
    case 'qemu':
      return buildQemuBackend(instance, entryScript, dir, key);
    case 'docker':
      return buildDockerBackend(instance, dir);
    case 'podman':
      return buildContainerBackend(instance, dir, 'podman');
    case 'android':
      return buildAndroidBackend(instance, dir);
    default:
      throw new Error(`unknown backend "${name}" — known: ${BACKEND_NAMES.join(', ')}`);
  }
}
