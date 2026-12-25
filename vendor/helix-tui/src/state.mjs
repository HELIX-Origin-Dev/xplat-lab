/**
 * Pure TUI state helpers — zero I/O, reusable across any three-pane app.
 */

/** Default ring-buffer cap for streamed console output. */
export const OUTPUT_CAP = 500;

const wrap = (n, len) => (len > 0 ? ((n % len) + len) % len : 0);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** Create base TUI state merged with any app-specific fields. */
export function createTuiState(extra = {}) {
  return {
    cursor: 0,
    busy: false,
    prompt: null,
    flash: '',
    output: { lines: [], scroll: 0 },
    ...extra,
  };
}

/** Clamp an absolute cursor index into `[0, max(0, count - 1)]`. */
export function setCursor(state, index, count) {
  return { ...state, cursor: clamp(index, 0, Math.max(0, count - 1)) };
}

/** Move the cursor cyclically by `delta` across `count` items. */
export function moveCursor(state, delta, count) {
  return { ...state, cursor: wrap(state.cursor + delta, count) };
}

/** Number of pages required for `count` items at `pageSize` rows per page. */
export function pageCount(count, pageSize) {
  if (!pageSize || pageSize < 1) return 1;
  return Math.max(1, Math.ceil(count / pageSize));
}

/** Active page index containing `cursor` (clamped to valid pages). */
export function pageOf(cursor, count, pageSize) {
  if (!pageSize || pageSize < 1) return 0;
  return Math.min(Math.floor(cursor / pageSize), pageCount(count, pageSize) - 1);
}

/** Scroll the output pane: positive delta moves up into history. */
export function scrollOutput(state, delta) {
  const max = Math.max(0, state.output.lines.length - 1);
  const scroll = clamp(state.output.scroll + delta, 0, max);
  return { ...state, output: { ...state.output, scroll } };
}

/**
 * Append string lines to the output ring buffer, preserving the user's
 * scroll viewport when scrolled up above the bottom.
 */
export function appendOutput(state, lines, cap = OUTPUT_CAP) {
  const added = lines.filter((l) => typeof l === 'string');
  if (added.length === 0) return state;
  let all = [...state.output.lines, ...added];
  let overflow = 0;
  if (all.length > cap) {
    overflow = all.length - cap;
    all = all.slice(overflow);
  }
  const scroll = clamp(
    state.output.scroll + added.length - overflow,
    0,
    Math.max(0, all.length - 1)
  );
  return {
    ...state,
    output: { lines: all, scroll: state.output.scroll === 0 ? 0 : scroll },
  };
}

export function setBusy(state, busy) {
  return { ...state, busy: Boolean(busy) };
}

export function setFlash(state, flash) {
  return { ...state, flash: flash ?? '' };
}

export function setPrompt(state, prompt) {
  return { ...state, prompt: prompt ? { value: '', ...prompt } : null };
}

/**
 * Apply a key event to the active footer prompt. Returns the updated state
 * and — on Enter — the submitted string value with the prompt closed.
 */
export function promptEdit(state, ev) {
  const p = state.prompt;
  if (!p) return { state, submit: null };
  if (ev.type === 'escape') return { state: { ...state, prompt: null }, submit: null };
  if (ev.type === 'enter') return { state: { ...state, prompt: null }, submit: p.value };
  if (ev.type === 'backspace') {
    return { state: { ...state, prompt: { ...p, value: p.value.slice(0, -1) } }, submit: null };
  }
  if (ev.type === 'char') {
    return { state: { ...state, prompt: { ...p, value: p.value + ev.value } }, submit: null };
  }
  return { state, submit: null };
}
