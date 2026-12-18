/**
 * Frame composition — pure: (state, width, height) → one ANSI frame string.
 *
 * One unified rounded frame around both panes (not the nested-box look):
 *
 *   ╭─ xplat-lab ── ubuntu · qemu · stopped ─────────────────╮
 *   │ ACTIONS            │ DETAILS & STATUS                  │
 *   │ ❯ [1] Fetch images │ Instance : ubuntu                 │
 *   │   …                │ …                                 │
 *   ├────────────────────┴───────────────────────────────────┤
 *   │ [Up/Dn] Move  [Enter] Run  [Tab] Instance  [Q]uit      │
 *   ╰────────────────────────────────────────────────────────╯
 *
 * Everything is measured in visible columns (ANSI stripped), so tests can
 * assert the frame is exactly `width` columns wide at any size.
 */
import { G, S, paint } from './theme.mjs';
import { ACTIONS } from './state.mjs';

const ANSI = /\x1b\[[0-9;]*m/g;

/** Visible width of a string with ANSI styling. */
export const visible = (s) => String(s).replace(ANSI, '');

/**
 * Compose styled segments into one row exactly `width` visible columns:
 * segments are appended (truncated with an ellipsis when they overflow) and
 * the remainder is padding (optionally styled — the cursor row highlights
 * all the way across).
 */
export function row(segments, width, padStyle) {
  const w = Math.max(0, width);
  let out = '';
  let used = 0;
  for (const seg of segments) {
    const room = w - used;
    if (room <= 0) break;
    const t = visible(seg.t);
    const cut =
      t.length > room
        ? room === 1
          ? G.ellipsis
          : t.slice(0, room - 1) + G.ellipsis
        : t;
    used += cut.length;
    out += seg.style ? paint(seg.style, cut) : cut;
  }
  if (used < w) out += paint(padStyle, ' '.repeat(w - used));
  return out;
}

/** Row with the standard right padding column reserved: content is
 * truncated to `width - 1` so at least one blank column always sits
 * before the right border (left padding is carried by the segments'
 * leading space). Total visible width stays exactly `width`. */
export function rowPadded(segments, width, padStyle) {
  return row(segments, Math.max(0, width - 1), padStyle) + ' ';
}

/** Fit plain text to exactly `width` visible columns (truncate + pad). */
export function fit(text, width) {
  return row([{ t: text }], width);
}

const kvRow = (label, value, valueStyle, width) =>
  rowPadded(
    [
      { t: ' ' + label.padEnd(8) + ' : ', style: S.muted },
      { t: value, style: valueStyle ?? S.text },
    ],
    width
  );

/**
 * @param {object} state see state.mjs initialState()
 * @param {number} width terminal columns
 * @param {number} height terminal rows
 * @param {(id: string, args?: Record<string, unknown>) => string} t translator
 */
export function renderFrame(state, width, height, t) {
  const W = Math.max(40, Math.trunc(width) || 0);
  const H = Math.max(10, Math.trunc(height) || 0);
  const leftInner = clamp(Math.floor((W - 3) * 0.44), 20, W - 3 - 16);
  const rightInner = W - 3 - leftInner;
  const bodyRows = H - 5; // top + pane headers + separator + hints + bottom

  // ── top border with the title ───────────────────────────────────────────
  const stateLabel = state.busy
    ? t('status-working')
    : stateWord(t, state.status.state);
  const titleText = ` ${G.h} ${t('title-brand')} ${G.h}${G.h} ${state.instance} · ${state.backend} · ${stateLabel} `;
  const titlePad = G.h.repeat(Math.max(0, W - 2 - visible(titleText).length));
  const top =
    paint(S.accent + S.bold, G.tl + titleText) + paint(S.accent, titlePad + G.tr);

  // ── pane headers ────────────────────────────────────────────────────────
  const headers =
    paint(S.accent2, G.v) +
    rowPadded([{ t: ' ' + t('pane-actions'), style: S.accent + S.bold }], leftInner) +
    paint(S.accent2, G.v) +
    rowPadded([{ t: ' ' + t('pane-details'), style: S.accent2 + S.bold }], rightInner) +
    paint(S.accent2, G.v);

  // ── left pane: the action list ──────────────────────────────────────────
  const leftRows = [];
  for (let i = 0; i < bodyRows; i += 1) {
    const a = ACTIONS[i];
    if (!a) {
      leftRows.push(row([], leftInner));
      continue;
    }
    const isCur = i === state.cursor;
    const segs = [
      { t: ` ${isCur ? G.ptr : ' '} [${a.key}] `, style: isCur ? null : S.accent },
      { t: t(a.labelId), style: isCur ? null : S.text },
    ];
    const used = visible(segs.map((s) => s.t).join('')).length;
    const descRoom = leftInner - used - 4; // borders + left/right padding
    if (descRoom >= 8) segs.push({ t: ` ${G.dash} ${t(a.descId)}`, style: isCur ? null : S.muted });
    leftRows.push(
      isCur ? paint(S.inverse + S.bold, rowPadded(segs, leftInner)) : rowPadded(segs, leftInner)
    );
  }

  // ── right pane: live details + output tail ──────────────────────────────
  const st = state.status;
  const detailRows = [
    kvRow(t('kv-instance'), state.instance, S.text, rightInner),
    kvRow(t('kv-backend'), state.backend, state.backend === 'qemu' ? S.accent2 : S.warn, rightInner),
    kvRow(
      t('kv-state'),
      stateWord(t, st.state),
      st.state === 'running' ? S.ok : st.state === 'stopped' ? S.muted : S.warn,
      rightInner
    ),
    kvRow(
      t('kv-ssh'),
      sshWord(t, st.ssh),
      st.ssh === 'reachable' ? S.ok : st.ssh === 'unreachable' ? S.err : S.muted,
      rightInner
    ),
    kvRow(t('kv-image'), imageWord(t, st.image), st.image === 'cached' ? S.ok : S.warn, rightInner),
    kvRow(t('kv-output'), t('output-lines', { count: state.output.lines.length }), S.muted, rightInner),
    row([{ t: ' ' + G.dash.repeat(Math.max(0, rightInner - 2)), style: S.dim }], rightInner),
  ];

  const tailRows = Math.max(0, bodyRows - detailRows.length);
  const lines = state.output.lines;
  const end = Math.max(0, lines.length - state.output.scroll);
  const start = Math.max(0, end - tailRows);
  const view = lines.slice(start, end);
  const blank = tailRows - view.length;
  const rightRows = [
    ...detailRows,
    ...Array.from({ length: Math.max(0, blank) }, () => row([], rightInner)),
    ...view.map((l) => rowPadded([{ t: ' ' + l, style: S.muted }], rightInner)),
  ].slice(0, bodyRows);

  const body = leftRows
    .map(
      (lr, i) =>
        paint(S.accent2, G.v) +
        lr +
        paint(S.accent2, G.v) +
        (rightRows[i] ?? row([], rightInner)) +
        paint(S.accent2, G.v)
    )
    .join('\n');

  // ── separator + hints + bottom ──────────────────────────────────────────
  const separator =
    paint(S.accent2, G.lt + G.h.repeat(leftInner)) +
    paint(S.accent2, G.tt) +
    paint(S.accent2, G.h.repeat(rightInner) + G.rt);

  const hints = state.prompt
    ? ` ${t(state.prompt.labelId)} › ${state.prompt.value}${G.ptr}  ${t('prompt-hint')}`
    : ` ${t('hints-nav')}`;
  const hintRow =
    paint(S.accent2, G.v) +
    rowPadded(
      [{ t: state.flash ? ` ${state.flash}` : hints, style: state.flash ? S.warn : S.muted }],
      W - 2
    ) +
    paint(S.accent2, G.v);

  const bottom = paint(S.accent2, G.bl + G.h.repeat(W - 2) + G.br);

  return [top, headers, body, separator, hintRow, bottom].join('\n');
}

function clamp(n, lo, hi) {
  return Math.min(Math.max(lo, n), Math.max(lo, hi));
}

// ── localized status vocabulary ──────────────────────────────────────────
const WORDS = {
  state: { running: 'status-running', stopped: 'status-stopped', working: 'status-working' },
  ssh: { reachable: 'ssh-reachable', unreachable: 'ssh-unreachable' },
  image: { cached: 'image-cached', missing: 'image-missing' },
};

const word = (t, kind, value) => t(WORDS[kind][value] ?? 'status-unknown');
const stateWord = (t, value) => word(t, 'state', value);
const sshWord = (t, value) => word(t, 'ssh', value);
const imageWord = (t, value) => word(t, 'image', value);
