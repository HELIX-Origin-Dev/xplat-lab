/**
 * Android headless emulator backend — drives an Android Virtual Device
 * (AVD) completely headlessly (`-no-window -no-audio -gpu swiftshader_indirect`)
 * and captures visual test screenshots via `adb exec-out screencap -p`.
 *
 * Uses the host's Android SDK (`ANDROID_HOME` or `ANDROID_SDK_ROOT` or PATH).
 * Hardware KVM acceleration is used automatically on Linux when `/dev/kvm`
 * is accessible.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';

import { t } from '../i18n/index.mjs';
import { killTree, pidAlive, resolveBinary, sleepSyncMs } from '../platform.mjs';
import { parseCopySpec } from '../util.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function resolveAndroidSdkRoot(env = process.env) {
  return env.ANDROID_HOME || env.ANDROID_SDK_ROOT || null;
}

export function resolveAndroidTool(name, env = process.env, platform = process.platform) {
  const ext = platform === 'win32' ? (name === 'avdmanager' || name === 'sdkmanager' ? '.bat' : '.exe') : '';
  const root = resolveAndroidSdkRoot(env);
  if (root) {
    const candidates = [
      path.join(root, 'platform-tools', `${name}${ext}`),
      path.join(root, 'emulator', `${name}${ext}`),
      path.join(root, 'cmdline-tools', 'latest', 'bin', `${name}${ext}`),
      path.join(root, 'tools', 'bin', `${name}${ext}`),
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  }
  return resolveBinary(name, { platform, env }) ?? `${name}${ext}`;
}

export function buildAndroidArgs(instance) {
  return [
    '-avd', instance.avdName,
    '-port', String(instance.adbPort),
    '-memory', String(instance.ramMb),
    '-cores', String(instance.cpus),
    '-no-window',
    '-no-audio',
    '-no-boot-anim',
    '-no-snapshot-save',
    '-gpu', 'swiftshader_indirect',
  ];
}

export function buildAndroidBackend(instance, dir) {
  const P = {
    dir,
    state: path.join(dir, 'avd-state.json'),
    bootLog: path.join(dir, 'emulator.log'),
  };
  const label = instance.name;
  const serial = `emulator-${instance.adbPort}`;
  const adb = resolveAndroidTool('adb');
  const emulator = resolveAndroidTool('emulator');
  const avdmanager = resolveAndroidTool('avdmanager');
  const sdkmanager = resolveAndroidTool('sdkmanager');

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

  const adbRunning = () => {
    const res = spawnSync(adb, ['-s', serial, 'get-state'], { encoding: 'utf8' });
    return res.status === 0 && res.stdout.trim() === 'device';
  };

  return {
    kind: 'android',
    dir: P.dir,
    sshPort: instance.adbPort,

    create() {
      fs.mkdirSync(P.dir, { recursive: true });
      const checkSdk = spawnSync(avdmanager, ['list', 'avd'], { encoding: 'utf8' });
      if (checkSdk.error) {
        die(
          `Android SDK command-line tools not found (set ANDROID_HOME and install platform-tools, emulator, and "${instance.systemImage}").`
        );
      }
      if (checkSdk.stdout.includes(`Name: ${instance.avdName}`)) {
        log(`AVD already exists: ${instance.avdName}`);
        return;
      }
      log(`installing system image ${instance.systemImage}…`);
      spawnSync(sdkmanager, ['--install', instance.systemImage], {
        stdio: 'inherit',
        input: 'y\n',
      });
      log(`creating AVD ${instance.avdName}…`);
      const res = spawnSync(
        avdmanager,
        ['create', 'avd', '--force', '-n', instance.avdName, '-k', instance.systemImage, '-d', 'pixel_6'],
        { input: 'no\n', stdio: ['pipe', 'inherit', 'inherit'] }
      );
      if (res.status !== 0) die(`avdmanager failed to create ${instance.avdName}`);
      log(t('generic-created'));
    },

    async start() {
      fs.mkdirSync(P.dir, { recursive: true });
      const existing = readState();
      if (existing && !pidAlive(existing.emulatorPid)) {
        fs.rmSync(P.state, { force: true });
      }
      if (adbRunning()) {
        log(`emulator already running (${serial})`);
        return;
      }
      const logFd = fs.openSync(P.bootLog, 'a');
      const args = buildAndroidArgs(instance);
      log(`booting headless Android AVD ${instance.avdName} (${serial}, ${instance.ramMb} MB)…`);
      const child = spawn(emulator, args, {
        detached: true,
        stdio: ['ignore', logFd, logFd],
      });
      child.unref();
      await sleep(2000);
      if (!pidAlive(child.pid)) {
        die(`Android emulator exited at startup — see ${P.bootLog}`);
      }
      fs.writeFileSync(
        P.state,
        JSON.stringify({ emulatorPid: child.pid, serial, startedAt: new Date().toISOString() }, null, 2)
      );
      log(`started (pid ${child.pid}, serial ${serial})`);
    },

    async wait(timeoutSec = 240) {
      const deadline = Date.now() + timeoutSec * 1000;
      log(`waiting for ${serial} boot completion (timeout ${timeoutSec}s)…`);
      while (Date.now() < deadline) {
        const res = spawnSync(adb, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed'], {
          encoding: 'utf8',
          timeout: 10_000,
        });
        if (res.status === 0 && res.stdout.trim() === '1') {
          process.stdout.write('\n');
          log(`Android guest ${serial} is ready.`);
          return;
        }
        process.stdout.write('.');
        await sleep(3000);
      }
      process.stdout.write('\n');
      die(`Android emulator did not finish booting within ${timeoutSec}s — see ${P.bootLog}`);
    },

    async status() {
      const st = readState();
      const alive = Boolean(st?.emulatorPid && pidAlive(st.emulatorPid));
      if (st && !alive) {
        fs.rmSync(P.state, { force: true });
      }
      const up = adbRunning();
      const stateLabel = up || alive ? t('status-running') : t('status-stopped');
      log(`android: ${instance.avdName} (${serial}) — ${stateLabel}${alive ? ` (pid ${st.emulatorPid})` : ''}`);
    },

    stop() {
      if (adbRunning()) {
        log(`stopping ${serial}…`);
        spawnSync(adb, ['-s', serial, 'emu', 'kill'], { stdio: 'ignore', timeout: 10_000 });
      }
      const st = readState();
      if (st?.emulatorPid) {
        const deadline = Date.now() + 15_000;
        while (Date.now() < deadline && pidAlive(st.emulatorPid)) sleepSyncMs(1000);
        killTree(st.emulatorPid);
      }
      fs.rmSync(P.state, { force: true });
      log(t('qemu-stopped'));
    },

    reset() {
      this.stop();
      log(`wiping AVD user data on next boot (${instance.avdName})`);
      spawnSync(emulator, ['-avd', instance.avdName, '-wipe-data', '-no-window', '-no-audio', '-quit-after-boot', '1'], {
        stdio: 'ignore',
      });
    },

    run(argv) {
      if (argv.length === 0) die('usage: run <android shell command…>');
      const res = spawnSync(adb, ['-s', serial, 'shell', ...argv], { stdio: 'inherit', timeout: 600_000 });
      return res.status ?? 1;
    },

    ssh() {
      return spawnSync(adb, ['-s', serial, 'shell'], { stdio: 'inherit' }).status ?? 1;
    },

    copy(src, dst) {
      const { direction, hostPath, guestPath } = parseCopySpec(src, dst);
      const args =
        direction === 'to-guest'
          ? ['-s', serial, 'push', hostPath, guestPath]
          : ['-s', serial, 'pull', guestPath, hostPath];
      return spawnSync(adb, args, { stdio: 'inherit', timeout: 600_000 }).status ?? 1;
    },

    async screenshot(outPath, opts = {}) {
      if (!adbRunning()) die(`Android emulator ${serial} is not running — run: start && wait`);
      if (opts.command) {
        spawnSync(adb, ['-s', serial, 'shell', opts.command], { stdio: 'inherit', timeout: 60_000 });
        const delayMs = Math.max(0, Number(opts.delaySec ?? 4) * 1000);
        if (delayMs > 0) await sleep(delayMs);
      }
      fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
      const png = execFileSync(adb, ['-s', serial, 'exec-out', 'screencap', '-p'], {
        maxBuffer: 32 * 1024 * 1024,
      });
      fs.writeFileSync(outPath, png);
      log(t('visual-saved', { path: outPath, bytes: png.length }));
      return 0;
    },
  };
}
