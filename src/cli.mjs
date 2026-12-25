/**
 * Command-line dispatch for xplat-lab — the test VM harness.
 *
 * One tool, two axes:
 *   --instance ubuntu|debian|…   which VM (the optional multi-VM structure)
 *   --backend  qemu|docker       which executor (qemu is ground truth)
 *
 * Commands:
 *   fetch      download + checksum-verify cloud images (none live in the repo)
 *   images     show what is cached
 *   create     prepare an instance (keys, seed, disk overlay / container)
 *   start      boot it           wait     block until it answers
 *   status     is it up?         stop     graceful shutdown
 *   reset      discard the instance state (re-provisions on next create)
 *   run        run a command inside it (--cwd <dir> supported)
 *   cp|copy    copy files between host and guest (guest:<path>)
 *   ssh        interactive shell
 *   screenshot capture headless PNG snapshot
 *   doctor     inspect host OS, hypervisor, and backend tools
 *   serve      internal: the cloud-init seed server (spawned by start)
 */
import path from 'node:path';

import { DEFAULT_INSTANCE, INSTANCES } from './config.mjs';
import { fetchImage, listImages } from './images.mjs';
import { createBackend } from './backends/index.mjs';
import { runDoctor } from './doctor.mjs';
import { t } from './i18n/index.mjs';

export async function main(argv, entryScript) {
  const args = [...argv];

  const takeFlag = (name) => {
    const idx = args.indexOf(name);
    if (idx === -1) return undefined;
    const value = args[idx + 1];
    if (!value) throw new Error(`${name} requires a value`);
    args.splice(idx, 2);
    return value;
  };

  const instanceName = takeFlag('--instance') ?? DEFAULT_INSTANCE;
  const backendName = takeFlag('--backend');
  const command = args.shift() ?? '';

  switch (command) {
    case 'fetch': {
      // `fetch <image>` or `fetch` for every catalog entry.
      const names = args.length ? args : Object.keys((await import('./config.mjs')).IMAGES);
      for (const name of names) fetchImage(name);
      return 0;
    }

    case 'images':
      listImages();
      return 0;

    case 'serve': {
      // Internal: run the seed server in the foreground for this instance.
      // Must never resolve — main()'s caller exits the process when the
      // returned promise settles, which would kill the HTTP server the
      // guest is about to fetch cloud-init data from.
      const backend = createBackend(instanceName, 'qemu', entryScript);
      backend.serve();
      return new Promise(() => {});
    }

    case 'create':
    case 'start':
    case 'wait':
    case 'status':
    case 'stop':
    case 'reset': {
      const backend = createBackend(instanceName, backendName, entryScript);
      const result = backend[command](command === 'wait' ? Number(args[0]) || 420 : undefined);
      if (result instanceof Promise) await result;
      return 0;
    }

    case 'run': {
      const backend = createBackend(instanceName, backendName, entryScript);
      return backend.run(args);
    }

    case 'doctor': {
      const jsonIdx = args.indexOf('--json');
      const json = jsonIdx !== -1;
      if (json) args.splice(jsonIdx, 1);
      return runDoctor({ json });
    }

    case 'cp':
    case 'copy': {
      if (args.length < 2) {
        throw new Error('usage: cp <local> guest:<remote>  OR  cp guest:<remote> <local>');
      }
      const backend = createBackend(instanceName, backendName, entryScript);
      return backend.copy(args[0], args[1]);
    }

    case 'ssh': {
      const backend = createBackend(instanceName, backendName, entryScript);
      return backend.ssh();
    }

    case 'screenshot':
    case 'snapshot': {
      const cmd = takeFlag('--cmd');
      const display = takeFlag('--display') ?? ':99';
      const geometry = takeFlag('--geometry') ?? '1280x800x24';
      const delaySec = Number(takeFlag('--delay') ?? 6);
      const fbIdx = args.indexOf('--framebuffer');
      const framebuffer = fbIdx !== -1;
      if (framebuffer) args.splice(fbIdx, 1);
      const sshIdx = args.indexOf('--ssh');
      const sshCapture = sshIdx !== -1;
      if (sshCapture) args.splice(sshIdx, 1);
      const outPath = args[0];
      if (!outPath) throw new Error('usage: screenshot <output.png> [--cmd <app>] [--delay <s>] [--geometry WxHxD] [--framebuffer]');
      const backend = createBackend(instanceName, backendName, entryScript);
      return await backend.screenshot(outPath, {
        command: cmd,
        display,
        geometry,
        delaySec,
        framebuffer,
        sshCapture,
      });
    }

    default:
      process.stdout.write(
        [
          t('cli-help-title', { entry: path.basename(entryScript) }),
          '',
          t('cli-help-commands'),
          '',
          t('cli-help-flags', {
            instances: Object.keys(INSTANCES).join(' | '),
            backends: t('cli-backends-list'),
          }),
          '',
        ].join('\n')
      );
      return command ? 1 : 0;
  }
}
