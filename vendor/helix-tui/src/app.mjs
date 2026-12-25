/**
 * Terminal lifecycle runner for HELIX three-pane apps in Node.js.
 *
 * Owns alternate-screen enter/restore, raw-mode stdin decoding with
 * partial escape-sequence flushing, coalesced 16ms redraws, resize events,
 * periodic polling ticks, and clean suspend/resume for interactive shells.
 */
import { decodeKeys } from './keys.mjs';

export function runThreePaneApp({
  render,
  onKey,
  onTick,
  tickMs = 3000,
  stdin = process.stdin,
  stdout = process.stdout,
}) {
  let redrawTimer = null;
  let partialTimer = null;
  let tickTimer = null;
  let keyBuf = '';
  let closed = false;

  function enter() {
    stdout.write('\x1b[?1049h\x1b[?25l');
  }

  function restore() {
    stdout.write('\x1b[?25h\x1b[?1049l\x1b[0m');
  }

  function draw() {
    if (closed) return;
    const width = stdout.columns || 80;
    const height = stdout.rows || 24;
    stdout.write('\x1b[H' + render(width, height) + '\x1b[J');
  }

  function scheduleDraw() {
    if (closed || redrawTimer) return;
    redrawTimer = setTimeout(() => {
      redrawTimer = null;
      draw();
    }, 16);
  }

  function suspend() {
    if (stdin.isTTY) stdin.setRawMode(false);
    restore();
  }

  function resume() {
    if (closed) return;
    enter();
    if (stdin.isTTY) stdin.setRawMode(true);
    draw();
  }

  function cleanup() {
    if (closed) return;
    closed = true;
    clearTimeout(redrawTimer);
    clearTimeout(partialTimer);
    clearInterval(tickTimer);
    stdout.off('resize', scheduleDraw);
    process.off('SIGINT', onSigint);
    stdin.off('data', onData);
    if (stdin.isTTY) {
      try {
        stdin.setRawMode(false);
      } catch {
        /* ignore */
      }
    }
    restore();
  }

  function exit(code = 0) {
    cleanup();
    process.exit(code);
  }

  const ctrl = { draw, scheduleDraw, suspend, resume, cleanup, exit };

  function onData(chunk) {
    keyBuf += chunk.toString();
    const { events, rest } = decodeKeys(keyBuf);
    keyBuf = rest;
    for (const ev of events) {
      onKey?.(ev, ctrl);
      if (closed) return;
    }
    if (keyBuf) {
      clearTimeout(partialTimer);
      partialTimer = setTimeout(() => {
        if (closed) return;
        const flushed = decodeKeys(keyBuf, true);
        keyBuf = flushed.rest;
        for (const ev of flushed.events) {
          onKey?.(ev, ctrl);
          if (closed) return;
        }
        scheduleDraw();
      }, 30);
    }
    scheduleDraw();
  }

  function onSigint() {
    onKey?.({ type: 'ctrl-c' }, ctrl);
  }

  stdout.on('resize', scheduleDraw);
  process.on('SIGINT', onSigint);
  stdin.setEncoding('utf8');
  if (stdin.isTTY) stdin.setRawMode(true);
  stdin.resume();
  stdin.on('data', onData);

  if (typeof onTick === 'function' && tickMs > 0) {
    tickTimer = setInterval(() => {
      if (!closed) onTick(ctrl);
    }, tickMs);
  }

  enter();
  draw();
  if (typeof onTick === 'function') onTick(ctrl);
  return ctrl;
}
