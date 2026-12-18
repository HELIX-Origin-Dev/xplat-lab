/**
 * TUI state model — pure transitions, no I/O.
 *
 * The terminal loop (app.mjs) owns a state value and replaces it on every
 * transition; render.mjs turns it into a frame. Nothing here touches a
 * terminal, a socket or a child process, so all of it is unit-testable.
 */

/** Ring-buffer cap: the output pane never grows without bound. */
export const OUTPUT_CAP = 500;

/**
 * The action list (left pane). Keys 1-9 fire the same actions as Enter on
 * the cursor. Labels/descriptions are message ids resolved through the
 * injected translator at render time — this module stays locale-agnostic.
 */
export const ACTIONS = [
  { id: 'fetch', key: '1', labelId: 'action-fetch-label', descId: 'action-fetch-desc' },
  { id: 'create', key: '2', labelId: 'action-create-label', descId: 'action-create-desc' },
  { id: 'start', key: '3', labelId: 'action-start-label', descId: 'action-start-desc' },
  { id: 'wait', key: '4', labelId: 'action-wait-label', descId: 'action-wait-desc' },
  { id: 'status', key: '5', labelId: 'action-status-label', descId: 'action-status-desc' },
  { id: 'stop', key: '6', labelId: 'action-stop-label', descId: 'action-stop-desc' },
  { id: 'reset', key: '7', labelId: 'action-reset-label', descId: 'action-reset-desc' },
  { id: 'run', key: '8', labelId: 'action-run-label', descId: 'action-run-desc' },
  { id: 'shell', key: '9', labelId: 'action-shell-label', descId: 'action-shell-desc' },
];

const wrap = (n, len) => ((n % len) + len) % len;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export function initialState({ instances, instance, backend }) {
  return {
    instances: [...instances],
    instance: instance ?? instances[0],
    backend: backend ?? 'qemu',
    cursor: 0,
    busy: false,
    prompt: null, // { kind: 'run' | 'confirm-reset', label, value }
    flash: '', // one-line footer message
    status: {
      state: 'unknown', // 'running' | 'stopped' | 'unknown'
      ssh: 'unknown', // 'reachable' | 'unreachable' | 'unknown'
      image: 'unknown', // 'cached' | 'missing' | 'unknown'
      pid: null,
    },
    output: { lines: [], scroll: 0 }, // scroll = lines up from the bottom
  };
}

export function setCursor(state, index) {
  return { ...state, cursor: clamp(index, 0, ACTIONS.length - 1) };
}

export function moveCursor(state, delta) {
  return { ...state, cursor: wrap(state.cursor + delta, ACTIONS.length) };
}

/**
 * Action-list paging: when more actions exist than fit the viewport,
 * the list splits into pages of `pageSize` rows. The visible page is
 * always the one containing the cursor, so plain arrow navigation
 * pages through oversized lists on its own.
 */
export function pageCount(pageSize) {
  if (!pageSize || pageSize < 1) return 1;
  return Math.max(1, Math.ceil(ACTIONS.length / pageSize));
}

export function pageOf(cursor, pageSize) {
  if (!pageSize || pageSize < 1) return 0;
  return Math.min(Math.floor(cursor / pageSize), pageCount(pageSize) - 1);
}

export function switchInstance(state, delta) {
  const idx = state.instances.indexOf(state.instance);
  return { ...state, instance: state.instances[wrap(idx + delta, state.instances.length)] };
}

const BACKEND_CYCLE = ['qemu', 'docker', 'podman'];

export function toggleBackend(state) {
  const i = BACKEND_CYCLE.indexOf(state.backend);
  return { ...state, backend: BACKEND_CYCLE[(i + 1) % BACKEND_CYCLE.length] };
}

/** Scroll the output pane: positive = up into history. */
export function scrollOutput(state, delta) {
  const max = Math.max(0, state.output.lines.length - 1);
  const scroll = clamp(state.output.scroll + delta, 0, max);
  return { ...state, output: { ...state.output, scroll } };
}

/**
 * Append output lines (strings), capping the buffer at OUTPUT_CAP.
 * When the user is scrolled up, the scroll offset grows with the appended
 * lines so their viewport does not shift under them.
 */
export function appendOutput(state, lines) {
  const added = lines.filter((l) => typeof l === 'string');
  if (added.length === 0) return state;
  let all = [...state.output.lines, ...added];
  let overflow = 0;
  if (all.length > OUTPUT_CAP) {
    overflow = all.length - OUTPUT_CAP;
    all = all.slice(overflow);
  }
  const scroll = clamp(state.output.scroll + added.length - overflow, 0, Math.max(0, all.length - 1));
  return { ...state, output: { lines: all, scroll: state.output.scroll === 0 ? 0 : scroll } };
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

export function setStatus(state, patch) {
  return { ...state, status: { ...state.status, ...patch } };
}

/**
 * Edit the active prompt from a key event. Returns the next state and —
 * when the user submitted — the submitted value (with the prompt closed).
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
