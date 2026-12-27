'use strict';

const UNICODE = {
  h: '─', dash: '╌', v: '│', tl: '┌', tr: '┐', bl: '└', br: '┘',
  down: '┬', up: '┴', right: '├', left: '┤', cross: '┼', headR: '▶', headL: '◀',
};
const ASCII = {
  h: '-', dash: '.', v: '|', tl: '+', tr: '+', bl: '+', br: '+',
  down: '+', up: '+', right: '|', left: '|', cross: '|', headR: '>', headL: '<',
};

// Emoji and East Asian characters normally fill two terminal cells.
const WIDE = /\p{Emoji_Presentation}|[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/u;
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Split text into grid cells; a wide character is followed by an empty cell. */
function cells(text) {
  const out = [];
  for (const { segment } of segmenter.segment(text)) {
    out.push(segment);
    if (WIDE.test(segment)) out.push('');
  }
  return out;
}
const width = (text) => cells(text).length;

// Half-width of a box around `text`, as drawn from its centre column.
const half = (text) => Math.ceil((width(text) + 3) / 2);

/** Choose a centre column for every participant so that nothing overlaps. */
function layout({ participants, steps }) {
  const n = participants.length;
  const gaps = []; // each entry means: x[b] - x[a] >= min
  const need = (a, b, min) => gaps.push({ a, b, min });
  let left = half(participants[0].label);

  for (let i = 1; i < n; i++) {
    need(i - 1, i, half(participants[i - 1].label) + half(participants[i].label) + 4);
  }
  for (const s of steps) {
    const len = width(s.text);
    const lo = Math.min(s.from, s.to);
    const hi = Math.max(s.from, s.to);
    if (s.type === 'message' && lo !== hi) {
      need(lo, hi, len + 4);
    } else if (s.type === 'message') {
      if (lo + 1 < n) need(lo, lo + 1, len + 6); // self-message sits to the right
    } else if (lo !== hi) {
      need(lo, hi, len - 1);
    } else {
      const h = half(s.text);
      if (lo > 0) need(lo - 1, lo, h + 2);
      if (lo + 1 < n) need(lo, lo + 1, h + 2);
      if (lo === 0) left = Math.max(left, h);
    }
  }

  // Every gap points rightwards, so one left-to-right pass satisfies them all.
  const x = [];
  for (let i = 0; i < n; i++) {
    x[i] = i === 0 ? left : 0;
    for (const g of gaps) if (g.b === i) x[i] = Math.max(x[i], x[g.a] + g.min);
  }
  return x;
}

/** Draw a parsed diagram. Options: ascii (bool), footer (bool, default true). */
function render(diagram, { ascii = false, footer = true } = {}) {
  const g = ascii ? ASCII : UNICODE;
  const { title, participants, steps } = diagram;
  const x = layout(diagram);
  const rows = [];

  const put = (row, col, text) => cells(text).forEach((c, i) => { row[col + i] = c; });
  const blank = () => { const row = []; rows.push(row); return row; };
  const lifelines = () => { const row = blank(); x.forEach((c) => { row[c] = g.v; }); return row; };
  const centred = (row, from, to, text) =>
    put(row, from + Math.floor((to - from + 1 - width(text)) / 2), text);

  // Draw a three-row box between two columns.
  const box = ([top, mid, bottom], from, to, text) => {
    const line = g.h.repeat(to - from - 1);
    put(top, from, g.tl + line + g.tr);
    put(mid, from, g.v + ' '.repeat(to - from - 1) + g.v);
    centred(mid, from + 1, to - 1, text);
    put(bottom, from, g.bl + line + g.br);
  };
  const heads = (isFooter) => {
    const trio = [blank(), blank(), blank()];
    participants.forEach((p, i) => {
      const h = half(p.label);
      box(trio, x[i] - h, x[i] + h, p.label);
      if (isFooter) trio[0][x[i]] = g.up;
      else trio[2][x[i]] = g.down;
    });
  };

  heads(false);
  for (const s of steps) {
    lifelines();
    const a = x[s.from];
    const b = x[s.to];
    if (s.type === 'note') {
      const pad = s.from === s.to ? half(s.text) : 2;
      box([lifelines(), lifelines(), lifelines()], a - pad, b + pad, s.text);
      continue;
    }
    const stroke = s.dashed ? g.dash : g.h;
    if (a === b) {
      put(lifelines(), a, g.right + stroke.repeat(2) + g.tr);
      const mid = lifelines();
      mid[a + 3] = g.v;
      put(mid, a + 5, s.text);
      put(lifelines(), a + 1, g.headL + stroke + g.br);
      continue;
    }
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (s.text) centred(lifelines(), lo + 1, hi - 1, s.text);
    const row = lifelines();
    for (let c = lo + 1; c < hi; c++) row[c] = row[c] === g.v ? g.cross : stroke;
    row[a] = a < b ? g.right : g.left;
    if (a < b) row[b - 1] = g.headR;
    else row[b + 1] = g.headL;
  }
  lifelines();
  if (footer) heads(true);

  // Unset cells are spaces; '' marks the second half of a wide character.
  const lines = rows.map((r) => Array.from(r, (c) => (c === undefined ? ' ' : c)).join('').trimEnd());
  if (title) {
    const total = Math.max(...rows.map((r) => r.length));
    lines.unshift(' '.repeat(Math.max(0, Math.floor((total - width(title)) / 2))) + title, '');
  }
  return lines.join('\n') + '\n';
}

module.exports = { render, layout, width };
