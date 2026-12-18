/**
 * The interactive TUI — terminal I/O around the pure state/render core.
 *
 * This module is the only impure part of src/tui/: raw-mode stdin, the
 * redraw timer, status probes (state file + TCP reachability, or `docker
 * inspect`) and child processes. Every action runs `scripts/vm.mjs` as a
 * child — the CLI stays the single execution path and the UI streams its
 * output instead of freezing.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';

import {
  DEFAULT_BACKEND,
  DEFAULT_INSTANCE,
  IMAGES,
  INSTANCES,
  imageFile,
  instanceDir,
} from '../config.mjs';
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
import { decodeKeys } from './keys.mjs';
import { t } from '../i18n/index.mjs';

export function startTui(vmScript) {
  const instances = Object.keys(INSTANCES);
  let st = initialState({
    instances,
    instance: instances.includes(DEFAULT_INSTANCE) ? DEFAULT_INSTANCE : instances[0],
    backend: DEFAULT_BACKEND,
  });
  st = appendOutput(st, [t('banner-line'), t('banner-help')]);

  const out = process.stdout;
  let child = null;
  let remainder = '';
  let redrawTimer = null;
  let partialTimer = null;
  let keyBuf = '';

  // ── terminal lifecycle ──────────────────────────────────────────────────

  function enter() {
    out.write('\x1b[?1049h\x1b[?25l'); // alternate screen, cursor hidden
  }

  function restore() {
    out.write('\x1b[?25h\x1b[?1049l'); // cursor back, leave alternate screen
    out.write('\x1b[0m');
  }

  function draw() {
    out.write('\x1b[H' + renderFrame(st, out.columns || 80, out.rows || 24, t) + '\x1b[J');
  }

  function scheduleDraw() {
    if (redrawTimer) return;
    redrawTimer = setTimeout(() => {
      redrawTimer = null;
      draw();
    }, 16);
  }

  function quit() {
    if (child) {
      st = setFlash(st, t('flash-cancel'));
      scheduleDraw();
      return;
    }
    restore();
    process.exit(0);
  }

  // ── status probing (in-process; no child per poll) ──────────────────────

  function isPortOpen(port) {
    return new Promise((resolve) => {
      const socket = net.connect({ port, host: '127.0.0.1' });
      const done = (value) => {
        socket.destroy();
        resolve(value);
      };
      socket.once('connect', () => done(true));
      socket.once('error', () => done(false));
      socket.setTimeout(1500, () => done(false));
    });
  }

  function probe() {
    const inst = INSTANCES[st.instance];
    const cached = fs.existsSync(imageFile(inst.image));
    let pid = null;
    try {
      const s = JSON.parse(
        fs.readFileSync(path.join(instanceDir(st.instance), 'vm-state.json'), 'utf8')
      );
      pid = s.qemuPid ?? null;
    } catch {
      // No state file — not started.
    }

    if (st.backend !== 'qemu') {
      // Container backends (docker/podman): liveness via engine inspect.
      st = setStatus(st, { image: cached ? 'cached' : 'missing', ssh: 'unknown', pid: null, state: 'unknown' });
      scheduleDraw();
      const res = spawn(st.backend, ['inspect', '-f', '{{.State.Running}}', inst.name], {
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

    const running = Boolean(pid);
    st = setStatus(st, {
      image: cached ? 'cached' : 'missing',
      state: running ? 'running' : 'stopped',
      pid,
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
    if (opts.suspend) restore();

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
      if (opts.suspend) enter();
      probe();
      draw();
    };
    c.on('exit', (code) => finish(code));
    c.on('error', (err) => {
      child = null;
      st = setBusy(st, false);
      st = appendOutput(st, [t('spawn-failed', { error: err.message })]);
      if (opts.suspend) enter();
      draw();
    });
  }

  function childArgsFor(id, value) {
    const inst = INSTANCES[st.instance];
    switch (id) {
      case 'fetch':
        return ['fetch', inst.image];
      case 'run':
        return ['run', 'bash', '-lc', value];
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
    runChild(childArgsFor(id), { suspend: id === 'shell' });
  }

  // ── key handling ───────────────────────────────────────────────────────

  function handleKey(ev) {
    if (ev.type === 'ctrl-c') return quit();

    if (st.prompt) {
      const kind = st.prompt.kind;
      const { state: next, submit } = promptEdit(st, ev);
      st = next;
      if (submit !== null) {
        if (kind === 'run' && submit.trim()) runChild(childArgsFor('run', submit.trim()));
        if (kind === 'confirm-reset' && /^y(es)?$/i.test(submit.trim())) {
          runChild(childArgsFor('reset'));
        }
      }
      scheduleDraw();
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
        st = switchInstance(st, ev.type === 'left' ? -1 : 1);
        probe();
        break;
      case 'right':
        st = switchInstance(st, 1);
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
        quit();
        break;
      case 'char':
        if (ev.value === 'q' || ev.value === 'Q') return quit();
        if (ev.value === 'r' || ev.value === 'R') {
          probe();
          break;
        }
        if (ev.value === 'b' || ev.value === 'B') {
          st = toggleBackend(st);
          probe();
          break;
        }
        if (ev.value >= '1' && ev.value <= '9') {
          const idx = ACTIONS.findIndex((a) => a.key === ev.value);
          if (idx !== -1) {
            st = setCursor(st, idx);
            execute(ACTIONS[idx].id);
          }
        }
        break;
      default:
        break;
    }
    scheduleDraw();
  }

  // ── wiring ─────────────────────────────────────────────────────────────

  const onSigint = () => quit();

  out.on('resize', scheduleDraw);
  process.on('SIGINT', onSigint);

  process.stdin.setEncoding('utf8');
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.on('data', (chunk) => {
    keyBuf += chunk.toString();
    const { events, rest } = decodeKeys(keyBuf);
    keyBuf = rest;
    for (const ev of events) handleKey(ev);
    if (keyBuf) {
      clearTimeout(partialTimer);
      partialTimer = setTimeout(() => {
        const flushed = decodeKeys(keyBuf, true);
        keyBuf = flushed.rest;
        for (const ev of flushed.events) handleKey(ev);
        scheduleDraw();
      }, 30);
    }
    scheduleDraw();
  });

  setInterval(probe, 3000);
  enter();
  draw();
  probe();
}
