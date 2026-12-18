import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { fit, renderFrame, row, visible } from '../../src/tui/render.mjs';
import { initialState, appendOutput, setPrompt } from '../../src/tui/state.mjs';
import { createTranslator } from '../../src/i18n/index.mjs';

const t = createTranslator(['en']);

function fixture(over = {}) {
  let st = initialState({ instances: ['ubuntu', 'debian'], instance: 'ubuntu', backend: 'qemu' });
  st = { ...st, status: { state: 'running', ssh: 'reachable', image: 'cached', pid: 42 } };
  return { ...st, ...over };
}

describe('row composition', () => {
  it('pads to exactly the requested width', () => {
    assert.equal(visible(row([{ t: 'abc' }], 10)).length, 10);
    assert.equal(visible(row([], 7)).length, 7);
  });

  it('truncates with an ellipsis', () => {
    assert.equal(visible(row([{ t: 'abcdefghij' }], 5)), 'abcd…');
    assert.equal(visible(row([{ t: 'ab' }], 1)), '…');
  });

  it('composes multiple styled segments into one width', () => {
    const line = row([{ t: 'a', style: '\x1b[96m' }, { t: 'bcd' }], 6);
    assert.equal(visible(line).length, 6);
    assert.match(line, /\x1b\[/); // styling survives
  });

  it('fit truncates and pads plain text', () => {
    assert.equal(visible(fit('hello', 8)).length, 8);
    assert.equal(visible(fit('hello world', 8)), 'hello w…');
  });
});

describe('frame geometry', () => {
  for (const [w, h] of [
    [80, 24],
    [100, 30],
    [120, 40],
    [60, 12],
  ]) {
    it(`is exactly ${w}×${h} of visible cells`, () => {
      const lines = renderFrame(fixture(), w, h, t).split('\n');
      assert.equal(lines.length, h);
      for (const line of lines) {
        assert.equal(visible(line).length, w, `line "${visible(line)}" is not ${w} wide`);
      }
    });
  }

  it('carries the pane titles and the first action', () => {
    const plain = visible(renderFrame(fixture(), 80, 24, t));
    assert.match(plain, /ACTIONS/);
    assert.match(plain, /DETAILS & STATUS/);
    assert.match(plain, /Fetch images/);
  });

  it('marks the cursor row with the pointer and inverse video', () => {
    const frame = renderFrame(fixture(), 80, 24, t);
    assert.ok(frame.includes('❯'));
    assert.ok(frame.includes('\x1b[7m'), 'cursor row must be inverse');
    assert.match(visible(frame), /\[1\]/);
  });

  it('renders live details from the status model', () => {
    const st = appendOutput(fixture(), ['one', 'two']);
    const plain = visible(renderFrame(st, 80, 24, t));
    assert.match(plain, /running/);
    assert.match(plain, /reachable/);
    assert.match(plain, /cached/);
    assert.match(plain, /2 lines/);
  });

  it('streams the newest output lines at the bottom of the details pane', () => {
    let st = fixture();
    st = appendOutput(st, ['boot line one', 'boot line two']);
    const plain = visible(renderFrame(st, 80, 24, t));
    assert.match(plain, /boot line one/);
    assert.match(plain, /boot line two/);
  });

  it('keeps a right padding column before the border on truncated rows', () => {
    const st = appendOutput(fixture(), ['x'.repeat(200)]);
    const plain = visible(renderFrame(st, 80, 24, t));
    for (const line of plain.split('\n')) {
      if (line.includes('xxx')) assert.ok(line.endsWith(' │'), `truncated row rides the right border: ${line}`);
    }
  });

  it('shows the prompt line when one is open', () => {
    const st = setPrompt(fixture(), { kind: 'run', labelId: 'prompt-run-label', value: 'uname -a' });
    const plain = visible(renderFrame(st, 80, 24, t));
    assert.match(plain, /Run in instance/);
    assert.match(plain, /uname -a/);
    assert.match(plain, /\[Esc\] Cancel/);
  });

  it('localizes the frame when given another translator', () => {
    const de = createTranslator(['de']);
    const st = appendOutput(fixture(), ['one', 'two']);
    const plain = visible(renderFrame(st, 80, 24, de));
    assert.match(plain, /AKTIONEN/);
    assert.match(plain, /Images laden/);
    assert.match(plain, /2 Zeilen/);
  });
});
