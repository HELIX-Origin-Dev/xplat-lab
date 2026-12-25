/**
 * xplat-lab frame adapter — maps localized VM state to @helix-origin-dev/helix-tui's
 * canonical `renderThreePane()`. Row/width primitives are re-exported unchanged.
 */
import {
  G,
  S,
  fit,
  renderThreePane,
  row,
  rowPadded,
  visible,
} from '@helix-origin-dev/helix-tui';
import { VERSION } from '../config.mjs';
import { ACTIONS } from './state.mjs';

export { fit, row, rowPadded, visible };

const WORDS = {
  state: { running: 'status-running', stopped: 'status-stopped', working: 'status-working' },
  ssh: { reachable: 'ssh-reachable', unreachable: 'ssh-unreachable' },
  image: { cached: 'image-cached', missing: 'image-missing' },
};

const word = (t, kind, value) => t(WORDS[kind][value] ?? 'status-unknown');
const stateWord = (t, value) => word(t, 'state', value);
const sshWord = (t, value) => word(t, 'ssh', value);
const imageWord = (t, value) => word(t, 'image', value);

/**
 * @param {object} state see state.mjs initialState()
 * @param {number} width terminal columns
 * @param {number} height terminal rows
 * @param {(id: string, args?: Record<string, unknown>) => string} t translator
 */
export function renderFrame(state, width, height, t) {
  const st = state.status;
  const stateLabel = state.busy ? t('status-working') : stateWord(t, st.state);
  const actions = ACTIONS.map((a) => ({
    key: a.key,
    label: t(a.labelId),
    description: t(a.descId),
  }));
  const detailRows = [
    { label: t('kv-instance'), value: state.instance, style: S.text },
    {
      label: t('kv-backend'),
      value: state.backend,
      style: state.backend === 'qemu' ? S.accent2 : S.warn,
    },
    {
      label: t('kv-state'),
      value: stateWord(t, st.state),
      style: st.state === 'running' ? S.ok : st.state === 'stopped' ? S.muted : S.warn,
    },
    {
      label: t('kv-ssh'),
      value: sshWord(t, st.ssh),
      style: st.ssh === 'reachable' ? S.ok : st.ssh === 'unreachable' ? S.err : S.muted,
    },
    {
      label: t('kv-image'),
      value: imageWord(t, st.image),
      style: st.image === 'cached' ? S.ok : S.warn,
    },
    {
      label: t('kv-output'),
      value: t('output-lines', { count: state.output.lines.length }),
      style: S.muted,
    },
  ];
  const promptText = state.prompt
    ? `${t(state.prompt.labelId)} › ${state.prompt.value}${G.ptr}  ${t('prompt-hint')}`
    : '';

  return renderThreePane(
    {
      titleLeft: `XPL ${VERSION} — ${state.instance}`,
      titleRight: `${state.backend} · ${stateLabel}`,
      actionsTitle: t('pane-actions'),
      actions,
      cursor: state.cursor,
      detailsTitle: t('pane-details'),
      detailRows,
      consoleTitle: t('pane-console'),
      consoleEmpty: t('console-empty'),
      outputLines: state.output.lines,
      outputScroll: state.output.scroll,
      hintText: t('hints-nav'),
      promptText,
      flashText: state.flash,
    },
    width,
    height
  );
}
