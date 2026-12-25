/**
 * QEMU backend — the default executor. A named instance runs as a headless
 * VM driven entirely from the command line.
 *
 * This is the port of the proven `linux-dev` harness, generalized to named
 * instances, with every lesson it learned encoded:
 *
 *  - Serial console goes to a **file chardev only** (`-serial chardev:…`).
 *    On Windows a stdio redirect silently discards serial output, and
 *    opening the same path via both stdio and file collides — qemu dies
 *    at startup either way. `-monitor none` keeps the monitor off stdio.
 *  - Fast-fail: a bad flag kills qemu within milliseconds, so startup checks
 *    liveness after 2s instead of leaving the caller waiting minutes for an
 *    SSH session that can never exist.
 *  - `ssh` parses `ssh opts destination command` — destination comes before
 *    the remote command, always.
 *  - The cloud-init seed is an HTTP server (NoCloud via the SMBIOS serial),
 *    not a fabricated CIDATA ISO.
 *
 * Everything binds to loopback; nothing is exposed to the LAN.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawn, spawnSync } from 'node:child_process';

import { NODE_MAJOR, QEMU_EXE, QEMU_IMG, ROOTS, imageFile } from '../config.mjs';
import { t } from '../i18n/index.mjs';
import {
  cpuFor,
  killTree,
  machineFor,
  pidAlive,
  probeHypervisor,
  qemuArchFor,
  resolveBinary,
  sleepSyncMs,
} from '../platform.mjs';
import { isPortOpen, parseCopySpec, remoteCommand } from '../util.mjs';
import {
  buildLinuxVisualScript,
  buildWindowsVisualScript,
  extractBase64Png,
  qmpCommand,
  qmpScreendump,
} from '../visual.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Pristine-snapshot tag: captured at the first clean stop after a
 * boot, restored by reset() instead of reprovisioning from scratch. */
export const SNAPSHOT_NAME = 'pristine';

/**
 * Parse `qemu-img snapshot -l` output into snapshot tag names.
 * Rows are "<id> <tag> <vm-size> <date> ..." — the tag is column 2.
 */
export function parseSnapshotList(text) {
  const names = [];
  for (const line of String(text).split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    if (cols.length >= 2 && /^\d+$/.test(cols[0]) && cols[1] !== 'TAG') {
      names.push(cols[1]);
    }
  }
  return names;
}

/**
 * Build the QEMU backend bound to one instance's directory layout.
 * Selection between backends lives in ./index.mjs — nothing here knows
 * about Docker.
 */
export function buildQemuBackend(instance, entryScript, dir, instanceKey) {
  const P = {
    dir,
    disk: path.join(dir, 'disk.qcow2'),
    key: path.join(dir, 'id_ed25519'),
    knownHosts: path.join(dir, 'known_hosts'),
    bootLog: path.join(dir, 'boot.log'),
    serveLog: path.join(dir, 'serve.log'),
    state: path.join(dir, 'vm-state.json'),
    userData: path.join(dir, 'user-data'),
    metaData: path.join(dir, 'meta-data'),
    pidFile: path.join(dir, 'qemu.pid'),
  };
  const baseImage = imageFile(instance.image);
  const label = instance.name;

  const log = (msg) => process.stdout.write(`[${label}] ${msg}\n`);
  const die = (msg) => {
    process.stderr.write(`[${label}] ERROR: ${msg}\n`);
    process.exit(1);
  };

  const readState = () => {
    try {
      return JSON.parse(fs.readFileSync(P.state, 'utf8'));
    } catch {
      return null;
    }
  };

  const extraQemuDirs = ROOTS.qemuDir ? [ROOTS.qemuDir] : [];
  const findQemuExe = () => resolveBinary(QEMU_EXE, { extraDirs: extraQemuDirs });
  const findQemuImg = () => resolveBinary(QEMU_IMG, { extraDirs: extraQemuDirs });

  const snapshotList = () => {
    const imgBin = findQemuImg();
    if (!imgBin) return [];
    try {
      const out = execFileSync(imgBin, ['snapshot', '-l', P.disk], { encoding: 'utf8' });
      return parseSnapshotList(out);
    } catch {
      return [];
    }
  };

  const hasSnapshot = () => snapshotList().includes(SNAPSHOT_NAME);

  /** Capture the pristine snapshot on a quiescent (powered-off) disk. */
  const captureSnapshot = () => {
    const imgBin = findQemuImg();
    if (!imgBin) return;
    try {
      execFileSync(imgBin, ['snapshot', '-c', SNAPSHOT_NAME, P.disk], { stdio: 'ignore' });
      log(t('qemu-snapshot-created'));
    } catch {
      /* snapshot is best-effort — reset falls back to a fresh disk */
    }
  };

  /**
   * OpenSSH on POSIX refuses private keys whose mode exposes group/other
   * bits (common when `instancesDir` lives on an NTFS/exFAT volume). Mirror
   * the key to a 0600 copy in the OS temp dir only when permissions are loose.
   */
  const usableKeyPath = () => {
    if (process.platform === 'win32') return P.key;
    try {
      const mode = fs.statSync(P.key).mode & 0o777;
      if ((mode & 0o077) === 0) return P.key;
      const keyDir = path.join(os.tmpdir(), 'xplat-keys');
      fs.mkdirSync(keyDir, { recursive: true, mode: 0o700 });
      const staged = path.join(keyDir, `${instance.name}.id_ed25519`);
      fs.writeFileSync(staged, fs.readFileSync(P.key), { mode: 0o600 });
      fs.chmodSync(staged, 0o600);
      return staged;
    } catch {
      return P.key;
    }
  };

  const sshArgs = (extra = []) => [
    '-p', String(instance.sshPort),
    '-i', usableKeyPath(),
    '-o', `UserKnownHostsFile=${P.knownHosts}`,
    '-o', 'StrictHostKeyChecking=accept-new',
    '-o', 'ConnectTimeout=5',
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3',
    '-o', 'BatchMode=yes',
    // Destination BEFORE the remote command — ssh parses `ssh opts dest cmd`.
    `${instance.user}@127.0.0.1`,
    ...extra,
  ];

  function generateKey() {
    if (fs.existsSync(P.key) && fs.existsSync(`${P.key}.pub`)) return;
    log(t('qemu-generating-key'));
    execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', label, '-f', P.key]);
  }

  function writeSeedFiles() {
    const pubkey = fs.readFileSync(`${P.key}.pub`, 'utf8').trim();
    const userData = `#cloud-config
# ${label} — first-boot provisioning. Bump instanceId in src/config.mjs to
# re-run this on an existing disk.
hostname: ${instance.name}
manage_etc_hosts: true
users:
  - name: ${instance.user}
    gecos: Test user
    groups: [adm, sudo]
    shell: /bin/bash
    sudo: ALL=(ALL) NOPASSWD:ALL
    lock_passwd: true
    ssh_authorized_keys:
      - ${pubkey}
ssh_pwauth: false
package_update: true
write_files:
  - path: /usr/local/sbin/provision-xplat.sh
    permissions: '0755'
    content: |
      #!/bin/bash
      set -euo pipefail
      # 2 GB swap: the host has 4 GB RAM total, guests get 1.5 GB.
      if [ ! -f /swapfile ]; then
        fallocate -l 2G /swapfile
        chmod 600 /swapfile
        mkswap /swapfile
        swapon /swapfile
        grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
      fi
      # Node.js (same major as the host) — the test suites run in this guest.
      if ! command -v node >/dev/null 2>&1; then
        curl -fsSL https://deb.nodesource.com/setup_${NODE_MAJOR}.x | bash -
        apt-get install -y nodejs
      fi
      # Headless visual testing stack (Xvfb + scrot) for screenshot snapshots.
      if command -v apt-get >/dev/null 2>&1; then
        DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends xvfb scrot dbus-x11 || true
      elif command -v dnf >/dev/null 2>&1; then
        dnf install -y xorg-x11-server-Xvfb scrot dbus-x11 || true
      fi
      {
        node --version
        npm --version
        swapon --show
      } > /var/tmp/xplat-provisioned
runcmd:
  - [/usr/local/sbin/provision-xplat.sh]
`;
    const metaData = `instance-id: ${instance.instanceId}\nlocal-hostname: ${instance.name}\n`;
    fs.writeFileSync(P.userData, userData);
    fs.writeFileSync(P.metaData, metaData);
    log(t('qemu-seed-written'));
  }

  return {
    kind: 'qemu',
    dir: P.dir,
    sshPort: instance.sshPort,

    create() {
      // The instance directory must exist before ssh-keygen writes into it.
      fs.mkdirSync(P.dir, { recursive: true });
      const qemuExe = findQemuExe();
      const qemuImg = findQemuImg();
      if (!qemuExe) die(t('qemu-need-qemu', { path: QEMU_EXE }));
      if (!qemuImg) die(t('qemu-need-img', { path: QEMU_IMG }));
      if (instance.guestOs === 'windows') {
        if (!fs.existsSync(baseImage)) {
          die(
            `Windows base image not found: ${baseImage} — place a prepared Windows qcow2 (with OpenSSH server enabled) at that path, then re-run create.`
          );
        }
        generateKey();
      } else {
        if (!fs.existsSync(baseImage)) die(t('qemu-need-image', { path: baseImage }));
        generateKey();
        writeSeedFiles();
      }
      if (fs.existsSync(P.disk)) {
        log(t('qemu-disk-exists', { path: P.disk }));
        return;
      }
      log(t('qemu-creating-disk'));
      spawnSync(
        qemuImg,
        ['create', '-f', 'qcow2', '-b', baseImage, '-F', 'qcow2', P.disk, instance.diskVirtualSize],
        { stdio: 'inherit' }
      );
      log(t('qemu-created'));
    },

    /** Internal: the cloud-init seed server, spawned detached by start(). */
    serve() {
      const files = { '/user-data': P.userData, '/meta-data': P.metaData, '/vendor-data': null };
      const server = http.createServer((req, res) => {
        const url = (req.url ?? '/').split('?')[0];
        const target = files[url];
        process.stdout.write(`[serve] ${req.method} ${url}\n`);
        if (target === undefined) return void res.writeHead(404).end();
        if (target === null) return void res.writeHead(200, { 'content-type': 'text/plain' }).end('');
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.end(fs.readFileSync(target));
      });
      // Loopback only: the guest reaches this via QEMU's NAT at 10.0.2.2.
      server.listen(instance.seedPort, '127.0.0.1', () => {
        process.stdout.write(`[serve] listening on 127.0.0.1:${instance.seedPort}\n`);
      });
    },

    async start() {
      if (!fs.existsSync(P.disk)) die(t('qemu-no-disk'));
      const qemuExe = findQemuExe();
      if (!qemuExe) die(t('qemu-need-qemu', { path: QEMU_EXE }));

      const existing = readState();
      if (existing) {
        if (pidAlive(existing.qemuPid)) {
          log(t('qemu-already-running', { qemuPid: existing.qemuPid }));
          return;
        }
        log(t('qemu-stale-cleaned', { qemuPid: existing.qemuPid ?? 0 }));
        fs.rmSync(P.state, { force: true });
        fs.rmSync(P.pidFile, { force: true });
      }

      const isWindows = instance.guestOs === 'windows';
      let servePid = null;
      if (!isWindows) {
        const serveLogFd = fs.openSync(P.serveLog, 'a');
        const serve = spawn(
          process.execPath,
          [entryScript, 'serve', '--instance', instanceKey],
          { detached: true, stdio: ['ignore', serveLogFd, serveLogFd] }
        );
        serve.unref();
        servePid = serve.pid;
      }

      const hv = probeHypervisor();
      const accel = hv.accel;
      if (accel === 'tcg') log(hv.detail);
      const args = [
        '-name', instance.name,
        '-machine', machineFor(),
        '-accel', accel,
        '-cpu', cpuFor(accel, qemuArchFor(process.arch)),
        '-smp', String(instance.cpus),
        '-m', String(instance.ramMb),
        '-drive', `file=${P.disk},if=${isWindows ? 'ide' : 'virtio'},format=qcow2`,
        '-netdev', `user,id=n0,hostfwd=tcp:127.0.0.1:${instance.sshPort}-:22`,
        '-device', `${isWindows ? 'e1000' : 'virtio-net-pci'},netdev=n0`,
        ...(isWindows
          ? []
          : ['-smbios', `type=1,serial=ds=nocloud;s=http://10.0.2.2:${instance.seedPort}/`]),
        ...(isWindows ? ['-vga', 'std'] : []),
        '-display', 'none',
        ...(instance.qmpPort
          ? ['-qmp', `tcp:127.0.0.1:${instance.qmpPort},server=on,wait=off`]
          : []),
        '-chardev', `file,id=ser0,path=${P.bootLog}`,
        '-serial', 'chardev:ser0', // file only — see header (stdio discards on Windows)
        '-monitor', 'none',
        '-pidfile', P.pidFile,
        '-no-reboot',
      ];

      log(t('qemu-booting', { name: instance.name, ram: instance.ramMb, cpus: instance.cpus }));
      fs.appendFileSync(P.bootLog, `\n===== start ${new Date().toISOString()} =====\n`);
      const qemu = spawn(qemuExe, args, {
        detached: true,
        stdio: ['ignore', 'inherit', 'inherit'],
      });
      qemu.unref();

      await sleep(2000); // fast-fail window
      if (!pidAlive(qemu.pid)) {
        if (servePid) killTree(servePid);
        die(t('qemu-exited-at-startup', { log: P.bootLog }));
      }
      if (servePid && !pidAlive(servePid)) {
        killTree(qemu.pid);
        die(t('qemu-serve-died', { log: P.serveLog }));
      }

      fs.writeFileSync(
        P.state,
        JSON.stringify(
          { qemuPid: qemu.pid, servePid, startedAt: new Date().toISOString() },
          null,
          2
        )
      );
      log(t('qemu-started', { qemuPid: qemu.pid, servePid: servePid ?? 0 }));
    },

    async wait(timeoutSec = 420) {
      const deadline = Date.now() + timeoutSec * 1000;
      log(t('qemu-waiting-ssh', { port: instance.sshPort, timeout: timeoutSec }));
      let lastError = '';
      while (Date.now() < deadline) {
        // Fail loud and early if the seed server died: without it the guest
        // can never provision, and waiting out the full timeout would hide
        // a dead process behind a wall of SSH banner noise.
        const st = readState();
        if (st?.servePid) {
          if (!pidAlive(st.servePid)) {
            process.stdout.write('\n');
            let tail = '';
            try {
              tail = fs.readFileSync(P.serveLog, 'utf8').trim().split('\n').filter(Boolean).slice(-3).join('\n');
            } catch { /* log not readable — the path in the message is enough */ }
            die(t('qemu-serve-died', { log: P.serveLog }) + (tail ? `\n${tail}` : ''));
          }
        }
        const portOpen = await isPortOpen(instance.sshPort);
        if (portOpen) {
          // Port open is not proof — require a real authenticated session.
          // Probe output is captured, not inherited: banner-exchange noise
          // from a half-booted sshd is expected, not an error to show.
          // Quiet progress dots instead; only a real timeout surfaces the
          // last SSH error.
          const probe = spawnSync('ssh', sshArgs(['echo', 'xplat ready']), {
            stdio: ['ignore', 'pipe', 'pipe'],
            timeout: 30000,
          });
          if (probe.status === 0) {
            process.stdout.write('\n');
            log(t('qemu-ssh-up'));
            return;
          }
          lastError =
            (probe.stderr?.toString() ?? '').trim().split('\n').filter(Boolean).pop() ?? '';
        }
        process.stdout.write('.');
        await sleep(portOpen ? 2000 : 5000);
      }
      process.stdout.write('\n');
      die(
        t('qemu-ssh-timeout', { timeout: timeoutSec, log: P.bootLog }) +
          (lastError ? `\n${t('qemu-ssh-last-error', { error: lastError })}` : '')
      );
    },

    async status() {
      const state = readState();
      if (!state) {
        log(t('qemu-not-started'));
        return;
      }
      if (!pidAlive(state.qemuPid)) {
        log(t('qemu-status-stale', { qemuPid: state.qemuPid ?? 0 }));
        return;
      }
      log(
        t('qemu-status-started', {
          time: state.startedAt,
          qemuPid: state.qemuPid,
          servePid: state.servePid ?? 0,
        })
      );
      const up = await isPortOpen(instance.sshPort);
      log(up ? t('qemu-ssh-reachable') : t('qemu-ssh-unreachable'));
    },

    async stop() {
      const state = readState();
      if (!state) {
        // State lost but QEMU wrote a pidfile — don't orphan the VM.
        let pid = null;
        try {
          pid = Number(fs.readFileSync(P.pidFile, 'utf8').trim()) || null;
        } catch {
          /* no pidfile either */
        }
        if (pid && pidAlive(pid)) {
          log(t('qemu-stopping'));
          killTree(pid);
        } else {
          log(t('qemu-not-running'));
        }
        return;
      }
      log(t('qemu-stopping'));
      const isWindows = instance.guestOs === 'windows';
      const shutdownCmd = isWindows ? ['shutdown', '/s', '/t', '0'] : ['sudo', 'poweroff'];
      const sshRes = spawnSync('ssh', sshArgs(shutdownCmd), { stdio: 'inherit', timeout: 15000 });
      if (sshRes.status !== 0 && instance.qmpPort && (await isPortOpen(instance.qmpPort))) {
        try {
          await qmpCommand(instance.qmpPort, 'system_powerdown', {}, 5000);
        } catch {
          /* fall through to wait + killTree */
        }
      }

      const deadline = Date.now() + 30000;
      while (Date.now() < deadline) {
        if (!pidAlive(state.qemuPid)) break;
        sleepSyncMs(2000);
      }

      for (const pid of [state.qemuPid, state.servePid]) {
        killTree(pid);
      }
      // First clean stop on a powered-off disk: capture the pristine
      // snapshot so reset() can roll back instead of reprovisioning.
      // (A VM stopped mid-first-boot snapshots a half-provisioned disk;
      // delete it with `qemu-img snapshot -d pristine` to recapture.)
      if (fs.existsSync(P.disk) && !pidAlive(state.qemuPid) && !hasSnapshot()) {
        captureSnapshot();
      }
      fs.rmSync(P.state, { force: true });
      fs.rmSync(P.pidFile, { force: true });
      log(t('qemu-stopped'));
    },

    async reset() {
      await this.stop();
      const qemuImg = findQemuImg();
      if (qemuImg && hasSnapshot()) {
        try {
          execFileSync(qemuImg, ['snapshot', '-a', SNAPSHOT_NAME, P.disk], { stdio: 'ignore' });
          log(t('qemu-snapshot-restored'));
          return;
        } catch {
          /* fall through to a fresh disk */
        }
      }
      fs.rmSync(P.disk, { force: true });
      log(t('qemu-reset'));
    },

    run(argv) {
      // `--cwd <dir>` runs the command in a guest directory; the `cd … && …`
      // is assembled here — host-shell quoting makes compound commands unsafe.
      let cwd = null;
      const cwdIdx = argv.indexOf('--cwd');
      if (cwdIdx !== -1) {
        cwd = argv[cwdIdx + 1];
        if (!cwd) die(t('qemu-cwd-requires'));
        argv = [...argv.slice(0, cwdIdx), ...argv.slice(cwdIdx + 2)];
      }
      if (argv.length === 0) die(t('qemu-usage-run'));
      const command = cwd ? `cd ${cwd} && ${remoteCommand(argv)}` : remoteCommand(argv);
      const res = spawnSync('ssh', sshArgs([command]), { stdio: 'inherit', timeout: 600000 });
      return res.status ?? 1;
    },

    ssh() {
      return spawnSync('ssh', sshArgs(), { stdio: 'inherit' }).status ?? 1;
    },

    copy(src, dst) {
      const { direction, hostPath, guestPath } = parseCopySpec(src, dst);
      const scpBin = resolveBinary('scp') ?? 'scp';
      const isDir = direction === 'from-guest' || (fs.existsSync(hostPath) && fs.statSync(hostPath).isDirectory());
      const args = [
        '-P', String(instance.sshPort),
        '-i', usableKeyPath(),
        '-o', `UserKnownHostsFile=${P.knownHosts}`,
        '-o', 'StrictHostKeyChecking=accept-new',
        '-o', 'BatchMode=yes',
        ...(isDir ? ['-r'] : []),
        ...(direction === 'to-guest'
          ? [hostPath, `${instance.user}@127.0.0.1:${guestPath}`]
          : [`${instance.user}@127.0.0.1:${guestPath}`, hostPath]),
      ];
      return spawnSync(scpBin, args, { stdio: 'inherit', timeout: 600_000 }).status ?? 1;
    },

    async screenshot(outPath, opts = {}) {
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      const isWindows = instance.guestOs === 'windows';
      if (opts.framebuffer || (isWindows && !opts.sshCapture && instance.qmpPort)) {
        if (!instance.qmpPort) die('QMP port not configured for this instance');
        if (opts.command) {
          this.run(isWindows ? ['powershell', '-NoProfile', '-Command', opts.command] : ['sh', '-lc', opts.command]);
          const delayMs = Math.max(0, Number(opts.delaySec ?? 4) * 1000);
          if (delayMs > 0) await sleep(delayMs);
        }
        await qmpScreendump(instance.qmpPort, outPath);
        const bytes = fs.statSync(outPath).size;
        log(t('visual-saved', { path: outPath, bytes }));
        return 0;
      }

      const script = isWindows
        ? buildWindowsVisualScript({ command: opts.command, delaySec: opts.delaySec })
        : buildLinuxVisualScript({
            command: opts.command,
            display: opts.display,
            geometry: opts.geometry,
            delaySec: opts.delaySec,
          });
      const remoteCmd = isWindows
        ? ['powershell', '-NoProfile', '-Command', script]
        : ['bash', '-lc', script];
      const res = spawnSync('ssh', sshArgs(remoteCmd), {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
        timeout: 300_000,
      });
      if (res.status !== 0) {
        process.stderr.write(res.stderr || '');
        die(`headless screenshot failed (exit ${res.status ?? 1})`);
      }
      const png = extractBase64Png(res.stdout);
      if (!png) die('guest did not emit a valid PNG snapshot payload');
      fs.writeFileSync(outPath, png);
      log(t('visual-saved', { path: outPath, bytes: png.length }));
      return 0;
    },
  };
}
