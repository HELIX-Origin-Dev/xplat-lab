/**
 * The interactive xplat-lab TUI — thin controller over @helix-origin-dev/helix-tui's
 * `runThreePaneApp()`. Terminal lifecycle (alternate screen, raw mode, escape
 * coalescing, resize, polling ticks, suspend/resume) lives in the shared engine;
 * this module owns only status probes, `scripts/vm.mjs` child processes, and
 * xplat-lab keybindings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { runThreePaneApp } from '@helix-origin-dev/helix-tui';

import {
  DEFAULT_BACKEND,
  DEFAULT_INSTANCE,
  INSTANCES,
  imageFile,
  instanceDir,
} from '../config.mjs';
import { killTree, pidAlive, resolveBinary } from '../platform.mjs';
import { isPortOpen } from '../util.mjs';
import { resolveAndroidTool } from '../backends/android.mjs';
import {
  ACTIONS,
  appendOutput,
  initialState,
  moveCursor,
  promptEdit,
  scrollOutput,
  setBusy,
  setCursor,
  setFlash,
  setPrompt,
  setStatus,
  switchInstance,
  toggleBackend,
} from './state.mjs';
import { renderFrame } from './render.mjs';
import { t } from '../i18n/index.mjs';

export function startTui(vmScript) {
  const instances = Object.keys(INSTANCES);
  let st = initialState({
    instances,
    instance: instances.includes(DEFAULT_INSTANCE) ? DEFAULT_INSTANCE : instances[0],
    backend: DEFAULT_BACKEND,
  });
  st = appendOutput(st, [t('banner-line'), t('banner-help')]);

  let child = null;
  let remainder = '';
  let ctrl = null;

  function scheduleDraw() {
    ctrl?.scheduleDraw();
  }

  function cancelChild() {
    if (!child) return false;
    killTree(child.pid);
    st = appendOutput(st, [t('flash-cancelled')]);
    st = setFlash(st, '');
    scheduleDraw();
    return true;
  }

  function quit() {
    if (child) {
      st = setFlash(st, t('flash-cancel'));
      scheduleDraw();
      return;
    }
    ctrl?.exit(0);
  }

  // ── status probing (in-process; no child per poll) ──────────────────────

  function probe() {
    const inst = INSTANCES[st.instance];
    const cached = fs.existsSync(imageFile(inst.image));
    const dir = instanceDir(st.instance);

    if (st.backend === 'android') {
      let pid = null;
      try {
        const s = JSON.parse(fs.readFileSync(path.join(dir, 'avd-state.json'), 'utf8'));
        pid = s.emulatorPid ?? null;
      } catch {
        // No state file — not started.
      }
      const alive = Boolean(pid && pidAlive(pid));
      st = setStatus(st, {
        image: cached ? 'cached' : 'missing',
        ssh: 'unknown',
        pid: alive ? pid : null,
        state: alive ? 'running' : 'stopped',
      });
      scheduleDraw();
      const adb = resolveAndroidTool('adb');
      const serial = `emulator-${inst.adbPort}`;
      const res = spawn(adb, ['-s', serial, 'get-state'], {
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      let buf = '';
      res.stdout?.on('data', (d) => {
        buf += d.toString();
      });
      res.on('exit', (code) => {
        const up = code === 0 && buf.trim() === 'device';
        st = setStatus(st, {
          state: up || alive ? 'running' : 'stopped',
          ssh: up ? 'reachable' : 'unreachable',
        });
        scheduleDraw();
      });
      res.on('error', () => {
        st = setStatus(st, { ssh: 'unknown', state: alive ? 'running' : 'unknown' });
        scheduleDraw();
      });
      return;
    }

    if (st.backend !== 'qemu') {
      st = setStatus(st, {
        image: cached ? 'cached' : 'missing',
        ssh: 'unknown',
        pid: null,
        state: 'unknown',
      });
      scheduleDraw();
      const bin = resolveBinary(st.backend) ?? st.backend;
      const res = spawn(bin, ['inspect', '-f', '{{.State.Running}}', inst.name], {
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      let buf = '';
      res.stdout?.on('data', (d) => {
        buf += d.toString();
      });
      res.on('exit', (code) => {
        st = setStatus(st, { state: code === 0 && buf.trim() === 'true' ? 'running' : 'stopped' });
        scheduleDraw();
      });
      res.on('error', () => {
        st = setStatus(st, { state: 'unknown' });
        scheduleDraw();
      });
      return;
    }

    let pid = null;
    try {
      const s = JSON.parse(fs.readFileSync(path.join(dir, 'vm-state.json'), 'utf8'));
      pid = s.qemuPid ?? null;
    } catch {
      // No state file — not started.
    }
    const running = Boolean(pid && pidAlive(pid));
    st = setStatus(st, {
      image: cached ? 'cached' : 'missing',
      state: running ? 'running' : 'stopped',
      pid: running ? pid : null,
      ssh: 'unknown',
    });
    scheduleDraw();
    if (running && inst.sshPort) {
      isPortOpen(inst.sshPort).then((ok) => {
        st = setStatus(st, { ssh: ok ? 'reachable' : 'unreachable' });
        scheduleDraw();
      });
    }
  }

  // ── actions ────────────────────────────────────────────────────────────

  function runChild(args, opts = {}) {
    if (child) return;
    st = setBusy(st, true);
    st = setFlash(st, '');
    remainder = '';
    if (opts.suspend) ctrl?.suspend();

    const c = spawn(
      process.execPath,
      [vmScript, '--instance', st.instance, '--backend', st.backend, ...args],
      { stdio: opts.suspend ? 'inherit' : ['ignore', 'pipe', 'pipe'] }
    );
    child = c;

    if (!opts.suspend) {
      const onChunk = (d) => {
        remainder += d.toString();
        const parts = remainder.split(/\r?\n/);
        remainder = parts.pop() ?? '';
        if (parts.length) {
          st = appendOutput(st, parts);
          scheduleDraw();
        }
      };
      c.stdout?.on('data', onChunk);
      c.stderr?.on('data', onChunk);
    }

    const finish = (code) => {
      child = null;
      st = setBusy(st, false);
      const tail = remainder.trim() ? [remainder.trim()] : [];
      remainder = '';
      st = appendOutput(st, [...tail, t('done-exit', { code: code ?? 1 })]);
      if (opts.suspend) ctrl?.resume();
      probe();
      ctrl?.draw();
    };
    c.on('exit', (code) => finish(code));
    c.on('error', (err) => {
      child = null;
      st = setBusy(st, false);
      st = appendOutput(st, [t('spawn-failed', { error: err.message })]);
      if (opts.suspend) ctrl?.resume();
      ctrl?.draw();
    });
  }

  function childArgsFor(id, value) {
    const inst = INSTANCES[st.instance];
    switch (id) {
      case 'fetch':
        return ['fetch', inst.image];
      case 'run':
        return ['run', 'bash', '-lc', value];
      case 'screenshot':
        return ['screenshot', value];
      case 'doctor':
        return ['doctor'];
      case 'shell':
        return ['ssh'];
      default:
        return [id];
    }
  }

  function execute(id) {
    if (child) {
      st = setFlash(st, t('flash-busy'));
      scheduleDraw();
      return;
    }
    if (id === 'reset') {
      st = setPrompt(st, { kind: 'confirm-reset', labelId: 'prompt-reset-label', value: '' });
      scheduleDraw();
      return;
    }
    if (id === 'run') {
      st = setPrompt(st, { kind: 'run', labelId: 'prompt-run-label', value: '' });
      scheduleDraw();
      return;
    }
    if (id === 'screenshot') {
      st = setPrompt(st, {
        kind: 'screenshot',
        labelId: 'prompt-screenshot-label',
        value: path.join(instanceDir(st.instance), 'snapshot.png'),
      });
      scheduleDraw();
      return;
    }
    runChild(childArgsFor(id), { suspend: id === 'shell' });
  }

  // ── key handling ───────────────────────────────────────────────────────

  function handleKey(ev) {
    if (ev.type === 'ctrl-c') {
      if (cancelChild()) return;
      quit();
      return;
    }

    if (st.prompt) {
      const kind = st.prompt.kind;
      const { state: next, submit } = promptEdit(st, ev);
      st = next;
      if (submit !== null) {
        if (kind === 'run' && submit.trim()) runChild(childArgsFor('run', submit.trim()));
        if (kind === 'screenshot' && submit.trim()) {
          runChild(childArgsFor('screenshot', submit.trim()));
        }
        if (kind === 'confirm-reset' && /^y(es)?$/i.test(submit.trim())) {
          runChild(childArgsFor('reset'));
        }
      }
      return;
    }

    switch (ev.type) {
      case 'up':
        st = moveCursor(st, -1);
        break;
      case 'down':
        st = moveCursor(st, 1);
        break;
      case 'left':
      case 'tab':
        st = switchInstance(st, ev.type === 'left' ? -1 : 1, INSTANCES);
        probe();
        break;
      case 'right':
        st = switchInstance(st, 1, INSTANCES);
        probe();
        break;
      case 'pageup':
        st = scrollOutput(st, 10);
        break;
      case 'pagedown':
        st = scrollOutput(st, -10);
        break;
      case 'home':
        st = setCursor(st, 0);
        break;
      case 'end':
        st = setCursor(st, ACTIONS.length - 1);
        break;
      case 'enter':
        execute(ACTIONS[st.cursor].id);
        break;
      case 'escape':
        if (cancelChild()) return;
        quit();
        return;
      case 'char':
        if (ev.value === 'q' || ev.value === 'Q') {
          quit();
          return;
        }
        if (ev.value === 'r' || ev.value === 'R') {
          probe();
          break;
        }
        if (ev.value === 'b' || ev.value === 'B') {
          st = toggleBackend(st);
          probe();
          break;
        }
        {
          const key = ev.value.toLowerCase();
          const idx = ACTIONS.findIndex((a) => a.key === key);
          if (idx !== -1) {
            st = setCursor(st, idx);
            execute(ACTIONS[idx].id);
          }
        }
        break;
      default:
        break;
    }
  }

  ctrl = runThreePaneApp({
    render: (width, height) => renderFrame(st, width, height, t),
    onKey: handleKey,
    onTick: probe,
    tickMs: 3000,
  });
}
