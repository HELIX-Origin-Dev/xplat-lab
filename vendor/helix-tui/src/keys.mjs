/**
 * Key decoding — raw terminal chunks in, semantic key events out.
 *
 * Pure and host-neutral. Partial escape sequences are held back in `rest`
 * so the caller can concatenate the next chunk or pass `final = true` after
 * a short timeout to resolve a dangling Escape keypress.
 */

const SEQUENCES = new Map([
  // CSI sequences
  ['\x1b[A', { type: 'up' }],
  ['\x1b[B', { type: 'down' }],
  ['\x1b[C', { type: 'right' }],
  ['\x1b[D', { type: 'left' }],
  ['\x1b[5~', { type: 'pageup' }],
  ['\x1b[6~', { type: 'pagedown' }],
  ['\x1b[H', { type: 'home' }],
  ['\x1b[F', { type: 'end' }],
  ['\x1b[1~', { type: 'home' }],
  ['\x1b[4~', { type: 'end' }],
  ['\x1b[3~', { type: 'delete' }],
  // SS3 application-cursor sequences
  ['\x1bOA', { type: 'up' }],
  ['\x1bOB', { type: 'down' }],
  ['\x1bOC', { type: 'right' }],
  ['\x1bOD', { type: 'left' }],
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
    for (const [seq, ev] of SEQUENCES) {
      if (rest.startsWith(seq)) {
        events.push(ev);
        rest = rest.slice(seq.length);
        continue outer;
      }
    }

    if (rest[0] === '\x1b') {
      const isPrefix = [...SEQUENCES.keys()].some((s) => s.startsWith(rest));
      if (isPrefix && !final) break outer;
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

    rest = rest.slice(1);
  }

  return { events, rest };
}
