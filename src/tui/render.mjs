/**
 * Frame composition — pure: (state, width, height) → one ANSI frame string.
 *
 * The org three-pane TUI design (canonical geometry in the PowerShell
 * Frame modules), adapted to this stack's rendering framework
 * (alternate-screen coalesced repaint — see app.mjs; the DESIGN is
 * identical, only the way it is drawn differs):
 *
 *   ╭─ XPL 0.2.0 — ubuntu ───────── qemu · stopped ─╮   title bar (3 rows)
 *   ╭─ ACTIONS ───╮ ╭─ DETAILS & STATUS ─╮               upper panes
 *   │ ❯ [1] Fetch │ │ Instance : ubuntu  │               (38% list + 1 gap)
 *   ╰─────────────╯ ╰────────────────────╯
 *                                                          (1 blank row)
 *   ╭─ CONSOLE ─────────────────────────────────────╮      console pane
 *   │ …streamed output…                             │
 *   ╰───────────────────────────────────────────────╯
 *   ╭───────────────────────────────────────────────╮   hint bar (3 rows)
 *   │ [Up/Dn] Move …                                │
 *   ╰───────────────────────────────────────────────╯
 *   (last row blank — writing the final cell scrolls)
 *
 * 1-column outer margin; every pane is its own rounded box with the
 * title overlaid on the top border; interior text inset 1 on both
 * sides. Title bar = abbreviation + version + current view, with the
 * backend/state segment right-aligned (the PS privilege slot).
 * List panes show actions only — descriptions and full values live in
 * DETAILS. Vertical split mirrors the PS layout (console ≈ H/4 clamped
 * 5–12, upper panes take the rest; below the PS 60×18 floor the boxes
 * degrade gracefully instead of refusing to draw).
 *
 * Everything is measured in visible columns (ANSI stripped), so tests can
 * assert the frame is exactly `width` columns wide at any size.
 */
import { G, S, paint } from './theme.mjs';
import { VERSION } from '../config.mjs';
import { ACTIONS, pageCount, pageOf } from './state.mjs';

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

/** " Label   : value" interior row for a pane of the given interior width. */
const kvRow = (label, value, valueStyle, innerW) =>
  rowPadded(
    [
      { t: ' ' + label.padEnd(8) + ' : ', style: S.muted },
      { t: value, style: valueStyle ?? S.text },
    ],
    innerW
  );

/** Greedy word wrap to a column width (details-pane descriptions). */
function wrapText(text, width) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (cur && cur.length + 1 + w.length > width) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Box top border with the title overlaid at column 2 (PS Write-FrameBoxTop).
 * All glyphs are single-width, so plain composition + one paint is exact;
 * an overlong title truncates the border run, never the corner. */
function boxTop(title, width, style) {
  if (!title) {
    // Untitled bars (title/hint) are plain borders — no overlay gap.
    return paint(style, G.tl + G.h.repeat(Math.max(0, width - 2)) + G.tr);
  }
  let plain = G.tl + G.h + ` ${title} ` + G.h.repeat(Math.max(0, width)) + G.tr;
  if (plain.length > width) plain = plain.slice(0, Math.max(0, width - 1)) + G.tr;
  return paint(style, plain);
}

/** Box bottom border. */
const boxBottom = (width, style) =>
  paint(style, G.bl + G.h.repeat(Math.max(0, width - 2)) + G.br);

/**
 * A complete pane box from PRE-RENDERED interior rows (each exactly
 * `width - 2` visible columns, already inset): titled top border,
 * bordered interior, bottom border.
 */
function paneBox(title, interiorRows, width, style) {
  return [
    boxTop(title, width, style),
    ...interiorRows.map((r) => paint(style, G.v) + r + paint(style, G.v)),
    boxBottom(width, style),
  ];
}

/** Framed text-bar row (title/bottom bars): left text + right-aligned tail, inset 1. */
function barRow(left, right, width, style, textStyle) {
  const inner = Math.max(1, width - 2);
  const rightStr = right ? right + ' ' : ' ';
  const leftW = Math.max(1, inner - rightStr.length);
  const leftStr = row([{ t: ' ' + left, style: textStyle }], leftW, textStyle);
  return paint(style, G.v) + leftStr + paint(textStyle, rightStr) + paint(style, G.v);
}

function clamp(n, lo, hi) {
  return Math.min(Math.max(lo, n), Math.max(lo, hi));
}

/**
 * Vertical split (PS Get-PaneLayout): rows 0–2 title bar, upper panes,
 * 1 blank row, console pane, 3-row hint bar, last row blank.
 * At/above the PS 60×18 floor this is the canonical formula; below it
 * the boxes shrink gracefully instead of refusing to draw.
 */
function paneLayout(H) {
  if (H >= 18) {
    let consoleH = clamp(Math.floor(H / 4), 5, 12);
    let upperH = H - 8 - consoleH;
    if (upperH < 6) {
      upperH = 6;
      consoleH = Math.max(4, H - 14);
    }
    return { upperH, consoleH };
  }
  const budget = Math.max(2, H - 8);
  const consoleH = Math.max(2, Math.floor(budget / 3));
  return { upperH: Math.max(0, budget - consoleH), consoleH };
}

/**
 * @param {object} state see state.mjs initialState()
 * @param {number} width terminal columns
 * @param {number} height terminal rows
 * @param {(id: string, args?: Record<string, unknown>) => string} t translator
 */
export function renderFrame(state, width, height, t) {
  const W = Math.max(40, Math.trunc(width) || 0);
  const H = Math.max(10, Math.trunc(height) || 0);
  const contentW = Math.max(10, W - 2);
  const listW = Math.max(28, Math.floor(contentW * 0.38));
  const detailW = Math.max(10, contentW - listW - 1);
  const { upperH, consoleH } = paneLayout(H);
  const upperInner = Math.max(0, upperH - 2);
  const consoleInner = Math.max(0, consoleH - 2);
  const listInnerW = Math.max(1, listW - 2);
  const detailInnerW = Math.max(1, detailW - 2);
  const consoleInnerW = Math.max(1, contentW - 2);

  // ── title bar: abbreviation + version + view · backend/state ─────────────
  const stateLabel = state.busy ? t('status-working') : stateWord(t, state.status.state);
  const titleBar = [
    boxTop('', contentW, S.accent),
    barRow(`XPL ${VERSION} — ${state.instance}`, `${state.backend} · ${stateLabel}`, contentW, S.accent, S.accent),
    boxBottom(contentW, S.accent),
  ];

  // ── left pane: actions only, paged by viewport rows ──────────────────────
  const pages = pageCount(upperInner);
  const page = pageOf(state.cursor, upperInner);
  const actionsTitle =
    pages > 1 ? `${t('pane-actions')} ${page + 1}/${pages}` : t('pane-actions');
  const leftInterior = [];
  for (let i = 0; i < upperInner; i += 1) {
    const idx = page * upperInner + i;
    const a = ACTIONS[idx];
    if (!a) {
      leftInterior.push(row([], listInnerW));
      continue;
    }
    const isCur = idx === state.cursor;
    const segs = isCur
      ? [{ t: ` ${G.ptr} [${a.key}] ${t(a.labelId)}` }]
      : [
          { t: `   [${a.key}] `, style: S.accent },
          { t: t(a.labelId), style: S.text },
        ];
    leftInterior.push(
      isCur
        ? paint(S.inverse + S.bold, rowPadded(segs, listInnerW))
        : rowPadded(segs, listInnerW)
    );
  }
  const leftBox = paneBox(actionsTitle, leftInterior, listW, S.accent);

  // ── right pane: DETAILS & STATUS (full values + selected action) ─────────
  const st = state.status;
  const detailRows = [
    kvRow(t('kv-instance'), state.instance, S.text, detailInnerW),
    kvRow(t('kv-backend'), state.backend, state.backend === 'qemu' ? S.accent2 : S.warn, detailInnerW),
    kvRow(
      t('kv-state'),
      stateWord(t, st.state),
      st.state === 'running' ? S.ok : st.state === 'stopped' ? S.muted : S.warn,
      detailInnerW
    ),
    kvRow(
      t('kv-ssh'),
      sshWord(t, st.ssh),
      st.ssh === 'reachable' ? S.ok : st.ssh === 'unreachable' ? S.err : S.muted,
      detailInnerW
    ),
    kvRow(t('kv-image'), imageWord(t, st.image), st.image === 'cached' ? S.ok : S.warn, detailInnerW),
    kvRow(t('kv-output'), t('output-lines', { count: state.output.lines.length }), S.muted, detailInnerW),
  ];
  if (upperInner > detailRows.length) {
    const cur = ACTIONS[state.cursor];
    detailRows.push(row([{ t: ' ' + G.dash.repeat(Math.max(0, detailInnerW - 2)), style: S.dim }], detailInnerW));
    if (cur) {
      for (const line of wrapText(t(cur.descId), Math.max(1, detailInnerW - 2))) {
        detailRows.push(rowPadded([{ t: ' ' + line, style: S.muted }], detailInnerW));
      }
    }
  }
  const detailInterior = [];
  for (let i = 0; i < upperInner; i += 1) {
    detailInterior.push(detailRows[i] ?? row([], detailInnerW));
  }
  const rightBox = paneBox(t('pane-details'), detailInterior, detailW, S.muted);

  // ── console pane (tail mode, scroll-aware) ───────────────────────────────
  const lines = state.output.lines;
  const end = Math.max(0, lines.length - state.output.scroll);
  const start = Math.max(0, end - consoleInner);
  const view = lines.slice(start, end);
  const consoleTexts = view.length > 0 ? view : [t('console-empty')];
  const consoleInterior = [];
  for (let i = 0; i < consoleInner; i += 1) {
    const text = consoleTexts[consoleTexts.length - consoleInner + i] ?? '';
    consoleInterior.push(
      text ? rowPadded([{ t: ' ' + text, style: S.muted }], consoleInnerW) : row([], consoleInnerW)
    );
  }
  const consoleBox = paneBox(t('pane-console'), consoleInterior, contentW, S.muted);

  // ── hint bar ─────────────────────────────────────────────────────────────
  const hints = state.prompt
    ? `${t(state.prompt.labelId)} › ${state.prompt.value}${G.ptr}  ${t('prompt-hint')}`
    : t('hints-nav');
  const bottomBar = [
    boxTop('', contentW, S.accent),
    barRow(state.flash || hints, '', contentW, S.accent, state.flash ? S.warn : S.muted),
    boxBottom(contentW, S.accent),
  ];

  // ── assemble with 1-column outer margin; blank separator + last row ──────
  const framed = (s) => ' ' + s + ' ';
  const out = titleBar.map(framed);
  for (let i = 0; i < upperH; i += 1) {
    out.push(framed(leftBox[i] + ' ' + rightBox[i]));
  }
  out.push(' '.repeat(W));
  for (const line of consoleBox) out.push(framed(line));
  for (const line of bottomBar) out.push(framed(line));
  out.push(' '.repeat(W));
  return out.join('\n');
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
