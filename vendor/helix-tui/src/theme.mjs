/**
 * Terminal glyphs, basic 16-color SGR styles, and visible-width row helpers.
 * Zero runtime dependencies — works from Windows Terminal to the Linux console.
 */

export const GLYPHS = {
  rounded: {
    h: '─',
    v: '│',
    tl: '╭',
    tr: '╮',
    bl: '╰',
    br: '╯',
    lt: '├',
    rt: '┤',
    tt: '┬',
    bt: '┴',
    ptr: '❯',
    ellipsis: '…',
    dash: '─',
  },
  square: {
    h: '─',
    v: '│',
    tl: '┌',
    tr: '┐',
    bl: '└',
    br: '┘',
    lt: '├',
    rt: '┤',
    tt: '┬',
    bt: '┴',
    ptr: '>',
    ellipsis: '…',
    dash: '─',
  },
  ascii: {
    h: '-',
    v: '|',
    tl: '+',
    tr: '+',
    bl: '+',
    br: '+',
    lt: '+',
    rt: '+',
    tt: '+',
    bt: '+',
    ptr: '>',
    ellipsis: '.',
    dash: '-',
  },
};

/** Default rounded box-drawing glyphs. */
export const G = GLYPHS.rounded;

/** Resolve a glyph set by mode name (defaults to `rounded`). */
export function resolveGlyphs(mode = 'rounded') {
  return GLYPHS[mode] ?? GLYPHS.rounded;
}

/** Basic 16-color SGR styles. */
export const S = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  inverse: '\x1b[7m',
  accent: '\x1b[96m',
  accent2: '\x1b[94m',
  text: '\x1b[97m',
  muted: '\x1b[90m',
  ok: '\x1b[92m',
  warn: '\x1b[93m',
  err: '\x1b[91m',
};

const ANSI = /\x1b\[[0-9;]*m/g;

/** Wrap text in an ANSI style (empty style passes text through untouched). */
export function paint(style, text) {
  return style ? style + text + S.reset : text;
}

/** Strip ANSI SGR sequences so strings can be measured in visible columns. */
export const visible = (s) => String(s).replace(ANSI, '');

/**
 * Compose styled segments into one row exactly `width` visible columns.
 * Overflowing segments truncate with the active glyph ellipsis; remaining
 * columns are padded (optionally styled across the full row).
 */
export function row(segments, width, padStyle, glyphs = G) {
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
          ? glyphs.ellipsis
          : t.slice(0, room - 1) + glyphs.ellipsis
        : t;
    used += cut.length;
    out += seg.style ? paint(seg.style, cut) : cut;
  }
  if (used < w) out += paint(padStyle, ' '.repeat(w - used));
  return out;
}

/**
 * Row with the standard right padding column reserved: content is truncated
 * to `width - 1` so at least one blank column sits before the right border.
 */
export function rowPadded(segments, width, padStyle, glyphs = G) {
  return row(segments, Math.max(0, width - 1), padStyle, glyphs) + ' ';
}

/** Fit plain text to exactly `width` visible columns (truncate + pad). */
export function fit(text, width, glyphs = G) {
  return row([{ t: text }], width, undefined, glyphs);
}

/** Greedy word wrap to a column width (used for details-pane descriptions). */
export function wrapText(text, width) {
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
