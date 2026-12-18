/**
 * TUI theme — xplat-lab's terminal identity.
 *
 * The org three-pane box design (title bar, pane boxes, console pane,
 * hint bar) drawn with this stack's ANSI framework: sky-cyan for the
 * actions side, indigo for the details side. Basic 16-color SGR —
 * readable in every terminal, from Windows Terminal to the Linux console.
 */

/** Box-drawing glyphs (rounded corners, single strokes). */
export const G = {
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
};

/** SGR styles. */
export const S = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  inverse: '\x1b[7m',
  accent: '\x1b[96m', // sky cyan — the actions side
  accent2: '\x1b[94m', // indigo blue — the details side
  text: '\x1b[97m',
  muted: '\x1b[90m',
  ok: '\x1b[92m',
  warn: '\x1b[93m',
  err: '\x1b[91m',
};

/** Wrap text in a style (empty style passes text through untouched). */
export function paint(style, text) {
  return style ? style + text + S.reset : text;
}
