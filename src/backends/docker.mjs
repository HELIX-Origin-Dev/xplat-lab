/**
 * Docker backend — the optional alternative to QEMU.
 *
 * Same command surface, different executor: instead of booting a VM, the
 * instance's distro runs as a **container** and commands execute with
 * `docker exec`. This is faster and far lighter on RAM than a VM — at the
 * cost of fidelity: a container shares the host's kernel and its filesystem
 * is overlayfs, not ext4-on-a-block-device. For filename semantics, kernel
 * behaviour and packaging tests, the QEMU backend remains ground truth.
 *
 * The image is the distro's own container image (`ubuntu:24.04`,
 * `debian:trixie`); like cloud images, nothing is stored in the repository —
 * Docker fetches on first use.
 *
 * Honest limits, documented rather than hidden:
 *  - swap sizing does not apply (containers inherit host behaviour);
 *  - the cloud-init provisioning step becomes a one-shot `docker exec`;
 *  - systemd is not PID 1 unless the image is run with it (not needed here).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

import { t } from '../i18n/index.mjs';
import { resolveBinary } from '../platform.mjs';
import { parseCopySpec, remoteCommand } from '../util.mjs';
import { buildLinuxVisualScript, extractBase64Png } from '../visual.mjs';

const CONTAINER_IMAGES = {
  'ubuntu-24.04': 'ubuntu:24.04',
  'ubuntu-24.04-arm64': 'ubuntu:24.04',
  'debian-13': 'debian:trixie',
  'debian-13-arm64': 'debian:trixie',
  'fedora-44': 'fedora:44',
};

export function buildContainerBackend(instance, dir, engine = 'docker') {
  const container = instance.name;
  const image = CONTAINER_IMAGES[instance.image];
  const label = instance.name;

  const log = (msg) => process.stdout.write(`[${label}] ${msg}\n`);
  const die = (msg) => {
    process.stderr.write(`[${label}] ERROR: ${msg}\n`);
    process.exit(1);
  };

  const engineBin = () => resolveBinary(engine);
  const requireEngine = () => {
    const bin = engineBin();
    if (!bin) die(`${engine} not found on PATH or standard install locations.`);
    return bin;
  };

  const docker = (args, opts = {}) =>
    spawnSync(requireEngine(), args, { stdio: 'inherit', timeout: 600_000, ...opts });

  const running = () => {
    const bin = engineBin();
    if (!bin) return false;
    const res = spawnSync(
      bin,
      ['inspect', '-f', '{{.State.Running}}', container],
      { encoding: 'utf8' }
    );
    return String(res.stdout ?? '').trim() === 'true';
  };

  return {
    kind: engine,
    dir,
    sshPort: null, // commands run via docker exec — no SSH involved

    create() {
      if (!image) die(t('docker-no-image', { image: instance.image }));
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const bin = requireEngine();
      const exists = spawnSync(bin, ['inspect', container], { stdio: 'ignore' }).status === 0;
      if (exists) {
        log(t('docker-exists', { container }));
        return;
      }
      log(t('docker-creating', { container, image }));
      // A long-running idle command keeps the container alive for docker exec.
      const res = docker([
        'create', '--name', container,
        '--hostname', instance.name,
        '--memory', `${instance.ramMb}m`,
        '--cpus', String(instance.cpus),
        image,
        'sleep', 'infinity',
      ]);
      if (res.status !== 0) die(t('docker-create-failed', { engine }));
      log(t('generic-created'));
    },

    async start() {
      this.create();
      if (running()) {
        log(t('docker-already-running', { container }));
      } else if (docker(['start', container]).status !== 0) {
        die(t('docker-start-failed', { engine }));
      } else {
        log(t('docker-started', { container, ram: instance.ramMb, cpus: instance.cpus }));
      }
      // One-shot provisioning: Node for the test suites (no cloud-init here).
      log(t('docker-provisioning'));
      docker([
        'exec', container, 'bash', '-lc',
        'command -v node >/dev/null 2>&1 || { command -v apt-get >/dev/null 2>&1 && apt-get -o Acquire::Check-Valid-Until=false -o Acquire::Check-Date=false update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nodejs npm; } || { command -v dnf >/dev/null 2>&1 && dnf install -y -q nodejs npm; }',
      ]);
    },

    async wait() {
      // Containers are ready when exec works; poll briefly for politeness.
      for (let i = 0; i < 30; i += 1) {
        const probe = docker(['exec', container, 'echo', 'xplat ready'], { stdio: 'inherit' });
        if (probe.status === 0) {
          log(t('docker-ready'));
          return;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
      die(t('docker-never-ready', { container, engine }));
    },

    async status() {
      log(
        t('docker-status', {
          container,
          state: running() ? t('status-running') : t('status-stopped'),
        })
      );
    },

    stop() {
      if (!running()) {
        log(t('docker-not-running'));
        return;
      }
      docker(['stop', container]);
      log(t('docker-stopped'));
    },

    reset() {
      this.stop();
      docker(['rm', container]);
      log(t('docker-reset', { image }));
    },

    run(argv) {
      let cwd = null;
      const cwdIdx = argv.indexOf('--cwd');
      if (cwdIdx !== -1) {
        cwd = argv[cwdIdx + 1];
        if (!cwd) die(t('docker-cwd-requires'));
        argv = [...argv.slice(0, cwdIdx), ...argv.slice(cwdIdx + 2)];
      }
      if (argv.length === 0) die(t('docker-usage-run'));
      const args = ['exec'];
      if (cwd) args.push('-w', cwd);
      args.push(container, 'bash', '-lc', remoteCommand(argv));
      return docker(args).status ?? 1;
    },

    ssh() {
      // No SSH in container mode — an interactive shell is the equivalent.
      return docker(['exec', '-it', container, 'bash', '-l']).status ?? 1;
    },

    copy(src, dst) {
      const { direction, hostPath, guestPath } = parseCopySpec(src, dst);
      const args =
        direction === 'to-guest'
          ? ['cp', hostPath, `${container}:${guestPath}`]
          : ['cp', `${container}:${guestPath}`, hostPath];
      return docker(args).status ?? 1;
    },

    async screenshot(outPath, opts = {}) {
      if (!running()) die(t('docker-not-running'));
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      const script = buildLinuxVisualScript({
        command: opts.command,
        display: opts.display,
        geometry: opts.geometry,
        delaySec: opts.delaySec,
      });
      const res = spawnSync(requireEngine(), ['exec', container, 'bash', '-lc', script], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        timeout: 300_000,
      });
      if (res.status !== 0) {
        process.stderr.write(res.stderr || '');
        die(`headless container screenshot failed (exit ${res.status ?? 1})`);
      }
      const png = extractBase64Png(res.stdout);
      if (!png) die('container did not emit a valid PNG snapshot payload');
      fs.writeFileSync(outPath, png);
      log(t('visual-saved', { path: outPath, bytes: png.length }));
      return 0;
    },
  };
}
/** Back-compat wrapper: the Docker backend is the container factory at engine=docker. */
export function buildDockerBackend(instance, dir) {
  return buildContainerBackend(instance, dir, 'docker');
}
