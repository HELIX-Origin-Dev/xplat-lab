import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTIONS,
  OUTPUT_CAP,
  appendOutput,
  initialState,
  moveCursor,
  promptEdit,
  scrollOutput,
  setBusy,
  setCursor,
  setFlash,
  pageCount,
  pageOf,
  setPrompt,
  setStatus,
  switchInstance,
  toggleBackend,
} from '../../src/tui/state.mjs';

const base = () =>
  initialState({ instances: ['ubuntu', 'debian'], instance: 'ubuntu', backend: 'qemu' });

describe('cursor and selection', () => {
  it('wraps the action cursor in both directions', () => {
    assert.equal(moveCursor(base(), -1).cursor, ACTIONS.length - 1);
    assert.equal(moveCursor({ ...base(), cursor: ACTIONS.length - 1 }, 1).cursor, 0);
  });

  it('pages oversized lists by viewport rows (cursor-following)', () => {
    assert.equal(pageCount(11), 1);
    assert.equal(pageCount(9), 2);
    assert.equal(pageCount(3), 4);
    assert.equal(pageCount(0), 1);
    assert.equal(pageOf(0, 3), 0);
    assert.equal(pageOf(2, 3), 0);
    assert.equal(pageOf(3, 3), 1);
    assert.equal(pageOf(ACTIONS.length - 1, 3), 3);
    assert.equal(pageOf(5, 0), 0);
  });

  it('clamps absolute cursor moves', () => {
    assert.equal(setCursor(base(), 99).cursor, ACTIONS.length - 1);
    assert.equal(setCursor(base(), -5).cursor, 0);
  });

  it('switches instances cyclically and honors defaultBackend', () => {
    assert.equal(switchInstance(base(), 1).instance, 'debian');
    assert.equal(switchInstance(base(), -1).instance, 'debian');
    assert.equal(switchInstance({ ...base(), instance: 'debian' }, 1).instance, 'ubuntu');

    const map = {
      ubuntu: { guestOs: 'linux' },
      android: { guestOs: 'android', defaultBackend: 'android' },
    };
    const st = initialState({ instances: ['ubuntu', 'android'], instance: 'ubuntu', backend: 'qemu' });
    const toAndroid = switchInstance(st, 1, map);
    assert.equal(toAndroid.instance, 'android');
    assert.equal(toAndroid.backend, 'android');
    const backToUbuntu = switchInstance(toAndroid, 1, map);
    assert.equal(backToUbuntu.instance, 'ubuntu');
    assert.equal(backToUbuntu.backend, 'qemu');
  });

  it('cycles the backend through qemu → docker → podman → android', () => {
    assert.equal(toggleBackend(base()).backend, 'docker');
    assert.equal(toggleBackend(toggleBackend(base())).backend, 'podman');
    assert.equal(toggleBackend(toggleBackend(toggleBackend(base()))).backend, 'android');
    assert.equal(toggleBackend(toggleBackend(toggleBackend(toggleBackend(base())))).backend, 'qemu');
    assert.equal(toggleBackend({ ...base(), backend: 'bogus' }).backend, 'qemu');
  });
});

describe('output buffer', () => {
  it('caps growth at OUTPUT_CAP keeping the newest lines', () => {
    const many = Array.from({ length: OUTPUT_CAP + 100 }, (_, i) => `line ${i}`);
    const st = appendOutput(base(), many);
    assert.equal(st.output.lines.length, OUTPUT_CAP);
    assert.equal(st.output.lines.at(-1), `line ${OUTPUT_CAP + 99}`);
    assert.equal(st.output.lines[0], 'line 100');
  });

  it('stays pinned to the bottom when scroll is zero', () => {
    let st = appendOutput(base(), ['a', 'b']);
    st = appendOutput(st, ['c']);
    assert.equal(st.output.scroll, 0);
  });

  it('keeps a scrolled-up viewport stable while lines arrive', () => {
    let st = appendOutput(base(), ['a', 'b', 'c']);
    st = scrollOutput(st, 2); // viewing older lines
    st = appendOutput(st, ['d']);
    assert.equal(st.output.scroll, 3);
  });

  it('clamps scrolling to the buffer', () => {
    let st = appendOutput(base(), ['a', 'b', 'c']);
    assert.equal(scrollOutput(st, -5).output.scroll, 0);
    assert.equal(scrollOutput(st, 99).output.scroll, 2);
    assert.equal(scrollOutput(st, 2).output.scroll, 2);
  });
});

describe('prompts', () => {
  const withPrompt = () => setPrompt(base(), { kind: 'run', labelId: 'prompt-run-label' });

  it('accumulates characters into the value', () => {
    let st = withPrompt();
    for (const ch of 'uname') {
      st = promptEdit(st, { type: 'char', value: ch }).state;
    }
    assert.equal(st.prompt.value, 'uname');
  });

  it('backspaces the last character', () => {
    let st = withPrompt();
    st = promptEdit(st, { type: 'char', value: 'a' }).state;
    st = promptEdit(st, { type: 'char', value: 'b' }).state;
    st = promptEdit(st, { type: 'backspace' }).state;
    assert.equal(st.prompt.value, 'a');
  });

  it('submits on Enter and closes the prompt', () => {
    let st = withPrompt();
    st = promptEdit(st, { type: 'char', value: 'x' }).state;
    const { state: next, submit } = promptEdit(st, { type: 'enter' });
    assert.equal(submit, 'x');
    assert.equal(next.prompt, null);
  });

  it('cancels on Escape without submitting', () => {
    const { state: next, submit } = promptEdit(withPrompt(), { type: 'escape' });
    assert.equal(submit, null);
    assert.equal(next.prompt, null);
  });

  it('ignores edits when no prompt is open', () => {
    const { state, submit } = promptEdit(base(), { type: 'char', value: 'x' });
    assert.equal(submit, null);
    assert.equal(state.prompt, null);
  });
});

describe('status and flags', () => {
  it('merges status patches', () => {
    const st = setStatus(base(), { state: 'running', pid: 42 });
    assert.equal(st.status.state, 'running');
    assert.equal(st.status.pid, 42);
    assert.equal(st.status.ssh, 'unknown');
  });

  it('tracks busy and flash independently', () => {
    let st = setBusy(base(), true);
    st = setFlash(st, 'hello');
    assert.equal(st.busy, true);
    assert.equal(st.flash, 'hello');
    assert.equal(setFlash(st, '').flash, '');
  });
});
