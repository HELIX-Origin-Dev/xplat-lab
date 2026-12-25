/**
 * xplat-lab TUI state model — thin domain wrapper over @helix-origin-dev/helix-tui.
 * Generic cursor, paging, prompt, and output ring-buffer logic comes directly
 * from the shared HELIX TUI package; only xplat-lab actions, instance cycling,
 * backend selection, and status patching live here.
 */
import {
  OUTPUT_CAP,
  appendOutput,
  createTuiState,
  moveCursor as moveCursorRaw,
  pageCount as pageCountRaw,
  pageOf as pageOfRaw,
  promptEdit,
  scrollOutput,
  setBusy,
  setCursor as setCursorRaw,
  setFlash,
  setPrompt,
} from '@helix-origin-dev/helix-tui';

export { OUTPUT_CAP, appendOutput, promptEdit, scrollOutput, setBusy, setFlash, setPrompt };

/**
 * The action list (left pane). Keys 0-9 and D fire the same actions as Enter
 * on the cursor. Labels/descriptions are message ids resolved through the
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
  { id: 'screenshot', key: '0', labelId: 'action-screenshot-label', descId: 'action-screenshot-desc' },
  { id: 'doctor', key: 'd', labelId: 'action-doctor-label', descId: 'action-doctor-desc' },
];

const wrap = (n, len) => ((n % len) + len) % len;

export function initialState({ instances, instance, backend }) {
  return createTuiState({
    instances: [...instances],
    instance: instance ?? instances[0],
    backend: backend ?? 'qemu',
    status: {
      state: 'unknown', // 'running' | 'stopped' | 'unknown'
      ssh: 'unknown', // 'reachable' | 'unreachable' | 'unknown'
      image: 'unknown', // 'cached' | 'missing' | 'unknown'
      pid: null,
    },
  });
}

export function setCursor(state, index) {
  return setCursorRaw(state, index, ACTIONS.length);
}

export function moveCursor(state, delta) {
  return moveCursorRaw(state, delta, ACTIONS.length);
}

export function pageCount(pageSize) {
  return pageCountRaw(ACTIONS.length, pageSize);
}

export function pageOf(cursor, pageSize) {
  return pageOfRaw(cursor, ACTIONS.length, pageSize);
}

export function switchInstance(state, delta, instancesMap = null) {
  const idx = state.instances.indexOf(state.instance);
  const nextInstance = state.instances[wrap(idx + delta, state.instances.length)];
  let nextBackend = state.backend;
  if (instancesMap) {
    const prevMeta = instancesMap[state.instance];
    const nextMeta = instancesMap[nextInstance];
    if (nextMeta?.defaultBackend) {
      nextBackend = nextMeta.defaultBackend;
    } else if (prevMeta?.defaultBackend === 'android' && nextBackend === 'android') {
      nextBackend = 'qemu';
    }
  }
  return { ...state, instance: nextInstance, backend: nextBackend };
}

const BACKEND_CYCLE = ['qemu', 'docker', 'podman', 'android'];

export function toggleBackend(state) {
  const i = BACKEND_CYCLE.indexOf(state.backend);
  return { ...state, backend: BACKEND_CYCLE[(i + 1) % BACKEND_CYCLE.length] };
}

export function setStatus(state, patch) {
  return { ...state, status: { ...state.status, ...patch } };
}
