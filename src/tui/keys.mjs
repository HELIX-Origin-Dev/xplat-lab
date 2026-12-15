/**
 * Key decoding — raw terminal chunks in, semantic key events out.
 *
 * Pure and host-neutral: no terminal access here, so the escape-sequence
 * handling is unit-testable. Escape arrives as the start of a longer
 * sequence almost as often as alone; a partial sequence is held back
 * (`rest`) and the caller re-decodes once the remainder lands — or passes
 * `final = true` (a short timeout) to force it to mean the Escape key.
 */

const SEQUENCES = new Map([
  ['\x1b[A', { type: 'up' }],
  ['\x1b[B', { type: 'down' }],
  ['\x1b[C', { type: 'right' }],
  ['\x1b[D', { type: 'left' }],
  ['\x1b[5~', { type: 'pageup' }],
  ['\x1b[6~', { type: 'pagedown' }],
  ['\x1b[H', { type: 'home' }],
  ['\x1b[F', { type: 'end' }],
]);

const SIMPLE = new Map([
  ['\r', { type: 'enter' }],
  ['\n', { type: 'enter' }],
  ['\t', { type: 'tab' }],
  ['\x7f', { type: 'backspace' }],
  ['\b', { type: 'backspace' }],
  ['\x03', { type: 'ctrl-c' }],
  ['\x04', { type: 'ctrl-c' }],
]);

/**
 * @param {string} buffer accumulated input not yet decoded
 * @param {boolean} final when true, a dangling Escape means the Escape key
 * @returns {{ events: Array<{type: string, value?: string}>, rest: string }}
 */
export function decodeKeys(buffer, final = false) {
  const events = [];
  let rest = buffer;

  outer: while (rest.length > 0) {
    // Known escape sequences first (longest-first map order is enough:
    // no entry is a strict prefix of another).
    for (const [seq, ev] of SEQUENCES) {
      if (rest.startsWith(seq)) {
        events.push(ev);
        rest = rest.slice(seq.length);
        continue outer;
      }
    }

    if (rest[0] === '\x1b') {
      const isPrefix = [...SEQUENCES.keys()].some((s) => s.startsWith(rest));
      if (isPrefix && !final) break outer; // sequence may still be arriving
      if (rest.length === 1 || isPrefix) {
        // Dangling escape: the Escape key itself.
        events.push({ type: 'escape' });
        rest = rest.slice(1);
        continue outer;
      }
      // Unknown multi-char sequence — swallow the escape, keep the rest.
      events.push({ type: 'escape' });
      rest = rest.slice(1);
      continue outer;
    }

    const simple = SIMPLE.get(rest[0]);
    if (simple) {
      events.push(simple);
      rest = rest.slice(1);
      continue outer;
    }

    if (rest[0] >= ' ') {
      events.push({ type: 'char', value: rest[0] });
      rest = rest.slice(1);
      continue outer;
    }

    // Other control bytes: ignored.
    rest = rest.slice(1);
  }

  return { events, rest };
}
