/**
 * Backend registry — the one place that knows which executors exist.
 *
 * Every backend implements the same surface:
 *   create() start() wait() status() stop() reset() run(argv) ssh()
 * (plus `serve` for QEMU's internal seed server). Selection is by name;
 * nothing outside this module imports a concrete backend.
 */
import { DEFAULT_BACKEND, INSTANCES, DEFAULT_INSTANCE, instanceDir } from '../config.mjs';
import { buildQemuBackend } from './qemu.mjs';
import { buildDockerBackend, buildContainerBackend } from './docker.mjs';

export const BACKEND_NAMES = ['qemu', 'docker', 'podman'];

/**
 * @param {string} instanceName key into INSTANCES ("ubuntu", "debian", …)
 * @param {string} backendName "qemu" | "docker" | "podman"
 * @param {string} entryScript path of scripts/vm.mjs (for detached children)
 */
export function createBackend(instanceName, backendName, entryScript) {
  const instance = INSTANCES[instanceName ?? DEFAULT_INSTANCE];
  if (!instance) {
    throw new Error(
      `unknown instance "${instanceName}" — known: ${Object.keys(INSTANCES).join(', ')}`
    );
  }
  const name = backendName ?? DEFAULT_BACKEND;
  const dir = instanceDir(instanceName ?? DEFAULT_INSTANCE);

  switch (name) {
    case 'qemu':
      return buildQemuBackend(instance, entryScript, dir, instanceName ?? DEFAULT_INSTANCE);
    case 'docker':
      return buildDockerBackend(instance, dir);
    case 'podman':
      return buildContainerBackend(instance, dir, 'podman');
    default:
      throw new Error(`unknown backend "${name}" — known: ${BACKEND_NAMES.join(', ')}`);
  }
}
