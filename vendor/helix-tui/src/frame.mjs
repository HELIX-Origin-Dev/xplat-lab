/**
 * Canonical HELIX three-pane ANSI frame composer — pure: (model, W, H) → frame.
 *
 * Geometry mirrors the PowerShell engine:
 *   - 1-column outer margin
 *   - 3-row title bar (left title + right status/privilege slot)
 *   - upper panes: ACTIONS (left, ~38%) + 1-col gap + DETAILS & STATUS (right)
 *   - 1 blank separator row
 *   - full-width CONSOLE pane (~H/4 clamped 5..12)
 *   - 3-row hint/prompt/flash bar
 *   - trailing blank row (avoids scrolling when writing the final cell)
 */
import { G, S, paint, resolveGlyphs, row, rowPadded, wrapText } from './theme.mjs';
import { pageCount, pageOf } from './state.mjs';

function clamp(n, lo, hi) {
  return Math.min(Math.max(lo, n), Math.max(lo, hi));
}

/** Vertical split matching the canonical HELIX pane layout formula. */
export function paneLayout(H) {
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

/** Box top border with optional overlaid title at column 2. */
export function boxTop(title, width, style, glyphs = G) {
  if (!title) {
    return paint(style, glyphs.tl + glyphs.h.repeat(Math.max(0, width - 2)) + glyphs.tr);
  }
  let plain =
    glyphs.tl + glyphs.h + ` ${title} ` + glyphs.h.repeat(Math.max(0, width)) + glyphs.tr;
  if (plain.length > width) plain = plain.slice(0, Math.max(0, width - 1)) + glyphs.tr;
  return paint(style, plain);
}

/** Box bottom border. */
export function boxBottom(width, style, glyphs = G) {
  return paint(style, glyphs.bl + glyphs.h.repeat(Math.max(0, width - 2)) + glyphs.br);
}

/** Complete bordered pane box from pre-rendered interior rows (`width - 2` wide). */
export function paneBox(title, interiorRows, width, style, glyphs = G) {
  return [
    boxTop(title, width, style, glyphs),
    ...interiorRows.map((r) => paint(style, glyphs.v) + r + paint(style, glyphs.v)),
    boxBottom(width, style, glyphs),
  ];
}

/** Framed bar interior row with left text and optional right-aligned segment. */
export function barRow(left, right, width, style, textStyle, glyphs = G) {
  const inner = Math.max(1, width - 2);
  const rightStr = right ? right + ' ' : ' ';
  const leftW = Math.max(1, inner - rightStr.length);
  const leftStr = row([{ t: ' ' + left, style: textStyle }], leftW, textStyle, glyphs);
  return (
    paint(style, glyphs.v) +
    leftStr +
    paint(textStyle, rightStr) +
    paint(style, glyphs.v)
  );
}

/** Key/value interior row for the DETAILS pane. */
export function kvRow(label, value, valueStyle, innerW, labelWidth = 8, glyphs = G) {
  return rowPadded(
    [
      { t: ' ' + String(label).padEnd(labelWidth) + ' : ', style: S.muted },
      { t: String(value ?? ''), style: valueStyle ?? S.text },
    ],
    innerW,
    undefined,
    glyphs
  );
}

/**
 * Render a full three-pane ANSI frame guaranteed to be `max(40, width)` visible
 * columns wide and `max(10, height)` lines tall.
 */
export function renderThreePane(model, width, height, opts = {}) {
  const glyphs = resolveGlyphs(opts.glyphMode);
  const listRatio = Number.isFinite(opts.listRatio)
    ? clamp(opts.listRatio, 0.1, 0.9)
    : 0.38;

  const W = Math.max(40, Math.trunc(width) || 0);
  const H = Math.max(10, Math.trunc(height) || 0);
  const contentW = Math.max(10, W - 2);
  const listW = Math.max(28, Math.floor(contentW * listRatio));
  const detailW = Math.max(10, contentW - listW - 1);
  const { upperH, consoleH } = paneLayout(H);
  const upperInner = Math.max(0, upperH - 2);
  const consoleInner = Math.max(0, consoleH - 2);
  const listInnerW = Math.max(1, listW - 2);
  const detailInnerW = Math.max(1, detailW - 2);
  const consoleInnerW = Math.max(1, contentW - 2);

  // Title bar
  const titleBar = [
    boxTop('', contentW, S.accent, glyphs),
    barRow(model.titleLeft ?? '', model.titleRight ?? '', contentW, S.accent, S.accent, glyphs),
    boxBottom(contentW, S.accent, glyphs),
  ];

  // Left pane: actions (cursor-following pagination)
  const actions = Array.isArray(model.actions) ? model.actions : [];
  const cursor = clamp(model.cursor ?? 0, 0, Math.max(0, actions.length - 1));
  const pages = pageCount(actions.length, upperInner);
  const page = pageOf(cursor, actions.length, upperInner);
  const baseActionsTitle = model.actionsTitle ?? 'ACTIONS';
  const actionsTitle = pages > 1 ? `${baseActionsTitle} ${page + 1}/${pages}` : baseActionsTitle;
  const leftInterior = [];
  for (let i = 0; i < upperInner; i += 1) {
    const idx = page * upperInner + i;
    const action = actions[idx];
    if (!action) {
      leftInterior.push(row([], listInnerW, undefined, glyphs));
      continue;
    }
    const isCur = idx === cursor;
    const keyTag = action.key !== undefined && action.key !== null ? `[${action.key}] ` : '';
    const segs = isCur
      ? [{ t: ` ${glyphs.ptr} ${keyTag}${action.label}` }]
      : [
          { t: `   ${keyTag}`, style: S.accent },
          { t: action.label, style: S.text },
        ];
    leftInterior.push(
      isCur
        ? paint(S.inverse + S.bold, rowPadded(segs, listInnerW, undefined, glyphs))
        : rowPadded(segs, listInnerW, undefined, glyphs)
    );
  }
  const leftBox = paneBox(actionsTitle, leftInterior, listW, S.accent, glyphs);

  // Right pane: details & status + optional selected-action description
  const detailItems = Array.isArray(model.detailRows) ? model.detailRows : [];
  const renderedDetails = detailItems.map((item) =>
    kvRow(item.label, item.value, item.style, detailInnerW, item.labelWidth ?? 8, glyphs)
  );
  const desc = model.detailDescription ?? actions[cursor]?.description ?? '';
  if (desc && upperInner > renderedDetails.length) {
    renderedDetails.push(
      row(
        [{ t: ' ' + glyphs.dash.repeat(Math.max(0, detailInnerW - 2)), style: S.dim }],
        detailInnerW,
        undefined,
        glyphs
      )
    );
    for (const line of wrapText(desc, Math.max(1, detailInnerW - 2))) {
      renderedDetails.push(rowPadded([{ t: ' ' + line, style: S.muted }], detailInnerW, undefined, glyphs));
    }
  }
  const detailInterior = [];
  for (let i = 0; i < upperInner; i += 1) {
    detailInterior.push(renderedDetails[i] ?? row([], detailInnerW, undefined, glyphs));
  }
  const rightBox = paneBox(model.detailsTitle ?? 'DETAILS & STATUS', detailInterior, detailW, S.muted, glyphs);

  // Console pane (tail mode, scroll-aware)
  const outputLines = Array.isArray(model.outputLines) ? model.outputLines : [];
  const scroll = Math.max(0, model.outputScroll ?? 0);
  const end = Math.max(0, outputLines.length - scroll);
  const start = Math.max(0, end - consoleInner);
  const view = outputLines.slice(start, end);
  const consoleTexts =
    view.length > 0 ? view : [model.consoleEmpty ?? '(no output yet)'];
  const consoleInterior = [];
  for (let i = 0; i < consoleInner; i += 1) {
    const text = consoleTexts[consoleTexts.length - consoleInner + i] ?? '';
    consoleInterior.push(
      text
        ? rowPadded([{ t: ' ' + text, style: S.muted }], consoleInnerW, undefined, glyphs)
        : row([], consoleInnerW, undefined, glyphs)
    );
  }
  const consoleBox = paneBox(model.consoleTitle ?? 'CONSOLE', consoleInterior, contentW, S.muted, glyphs);

  // Bottom bar (flash > prompt > hints)
  const footerText = model.flashText || model.promptText || model.hintText || '';
  const footerStyle = model.flashText ? S.warn : S.muted;
  const bottomBar = [
    boxTop('', contentW, S.accent, glyphs),
    barRow(footerText, '', contentW, S.accent, footerStyle, glyphs),
    boxBottom(contentW, S.accent, glyphs),
  ];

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
