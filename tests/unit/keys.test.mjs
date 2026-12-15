import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { decodeKeys } from '../../src/tui/keys.mjs';

describe('decodeKeys — sequences', () => {
  it('decodes arrow keys in one chunk', () => {
    const { events, rest } = decodeKeys('\x1b[A\x1b[B\x1b[C\x1b[D');
    assert.deepEqual(
      events.map((e) => e.type),
      ['up', 'down', 'right', 'left']
    );
    assert.equal(rest, '');
  });

  it('decodes page up/down and home/end', () => {
    const { events } = decodeKeys('\x1b[5~\x1b[6~\x1b[H\x1b[F');
    assert.deepEqual(
      events.map((e) => e.type),
      ['pageup', 'pagedown', 'home', 'end']
    );
  });

  it('holds a partial sequence back for the next chunk', () => {
    const first = decodeKeys('\x1b[');
    assert.deepEqual(first.events, []);
    assert.equal(first.rest, '\x1b[');

    const second = decodeKeys(first.rest + 'A');
    assert.deepEqual(
      second.events.map((e) => e.type),
      ['up']
    );
    assert.equal(second.rest, '');
  });
});

describe('decodeKeys — simple keys', () => {
  it('maps Enter, Tab and Backspace', () => {
    const { events } = decodeKeys('\r\n\t\x7f');
    assert.deepEqual(
      events.map((e) => e.type),
      ['enter', 'enter', 'tab', 'backspace']
    );
  });

  it('maps Ctrl-C and Ctrl-D to ctrl-c', () => {
    const { events } = decodeKeys('\x03\x04');
    assert.deepEqual(
      events.map((e) => e.type),
      ['ctrl-c', 'ctrl-c']
    );
  });

  it('emits printable characters including digits and spaces', () => {
    const { events } = decodeKeys('a1 b');
    assert.deepEqual(events, [
      { type: 'char', value: 'a' },
      { type: 'char', value: '1' },
      { type: 'char', value: ' ' },
      { type: 'char', value: 'b' },
    ]);
  });

  it('interleaves characters and sequences', () => {
    const { events } = decodeKeys('a\x1b[Ca');
    assert.deepEqual(
      events.map((e) => e.type),
      ['char', 'right', 'char']
    );
  });
});

describe('decodeKeys — the Escape key', () => {
  it('resolves a dangling escape only when final', () => {
    const pending = decodeKeys('\x1b');
    assert.deepEqual(pending.events, []);
    assert.equal(pending.rest, '\x1b');

    const resolved = decodeKeys(pending.rest, true);
    assert.deepEqual(resolved.events.map((e) => e.type), ['escape']);
    assert.equal(resolved.rest, '');
  });

  it('ignores stray control bytes', () => {
    const { events, rest } = decodeKeys('\x00\x01a');
    assert.deepEqual(events, [{ type: 'char', value: 'a' }]);
    assert.equal(rest, '');
  });
});
