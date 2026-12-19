// Renders the floating panel inside a closed-off Shadow DOM so Amazon's CSS
// can't break it and it can't break Amazon. Builds DOM nodes with
// textContent only (no innerHTML with page text).

import { S, SIGNAL_TEXT } from './strings.js';
import { snippet } from './text.js';
import { clampPosition } from './placement.js';
import { themeCss, defaultTheme } from './theme.js';

const HOST_ID = 'fivestarsift-host';
// A custom tag, not a <div>, so the page's generic div styles can't touch it.
const HOST_TAG = 'fivestarsift-root';

const CSS = `
:host { all: initial; }
.panel, .pill { font-family: var(--fss-font); color: var(--fss-text); -webkit-font-smoothing: antialiased; }
.panel { position: fixed; left: 16px; bottom: 56px; z-index: 2147483647; width: 300px; max-width: calc(100vw - 32px); max-height: 70vh; box-sizing: border-box;
  overflow: auto; background: var(--fss-bg); border: 1px solid var(--fss-border); border-radius: var(--fss-radius);
  box-shadow: var(--fss-shadow); font-size: 13px; line-height: 1.45; }
.panel *, .pill * { box-sizing: border-box; }
button { font: inherit; color: inherit; }
:focus-visible { outline: 2px solid var(--fss-accent); outline-offset: 2px; }
.head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 6px 6px 12px;
  border-bottom: 1px solid var(--fss-border); position: sticky; top: 0; z-index: 1; background: var(--fss-bg);
  cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; }
.panel.dragging .head { cursor: grabbing; }
.head:focus-visible { outline-offset: -3px; }
.mark { display: inline-flex; align-items: center; gap: 7px; font-weight: 700; letter-spacing: .2px; }
.mark svg { width: 18px; height: 18px; flex: none; display: block; }
.mark .m-bg { fill: var(--fss-mark-bg); } .mark .m-star { fill: var(--fss-mark-fg); } .mark .m-cut { stroke: var(--fss-mark-bg); stroke-width: 1; }
.hide { border: 0; background: none; cursor: pointer; color: var(--fss-accent); font-weight: 600; padding: 3px 8px;
  border-radius: calc(var(--fss-radius) * .6); }
.hide:hover { background: var(--fss-bg2); }
.body { padding: 8px 12px 10px; }
.stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.tile { background: var(--fss-bg2); border: 1px solid transparent; border-radius: calc(var(--fss-radius) * .75); padding: 5px 8px 6px; min-width: 0; }
.tile-main { display: flex; align-items: baseline; gap: 4px; min-width: 0; white-space: nowrap; }
.tile-label { font-size: 11px; color: var(--fss-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tile-value { font-size: 17px; font-weight: 700; line-height: 1.3; font-variant-numeric: tabular-nums; }
.tile-sub { font-size: 11px; color: var(--fss-muted); overflow: hidden; text-overflow: ellipsis; }
.tile.hit { background: var(--fss-amber-tint); border-color: var(--fss-amber-edge); }
.tile.hit .tile-label, .tile.hit .tile-value, .tile.hit .tile-sub { color: var(--fss-amber-text); }
.tile[data-tile="confidence"] .tile-value { font-size: 15px; line-height: 1.2; }
.meter { display: flex; gap: 3px; margin-top: 3px; }
.seg { flex: 1; height: 4px; border-radius: 2px; background: var(--fss-border); }
.seg.on { background: var(--fss-text); }
.verdict { margin: 7px 0 0; font-size: 12.5px; font-weight: 600; line-height: 1.4; }
.source { margin-top: 6px; display: flex; gap: 7px; align-items: flex-start; font-size: 12px; color: var(--fss-muted); }
.lang-note { margin-top: 6px; border-radius: calc(var(--fss-radius) * .75); background: var(--fss-bg2); font-size: 12px; }
.lang-row { display: flex; gap: 6px; align-items: center; width: 100%; padding: 4px 6px 4px 8px; border: 0; background: none; text-align: left; cursor: pointer; line-height: 1.35; font-size: 11.5px; }
.lang-row span { flex: 1; min-width: 0; }
.lang-note svg.ic { flex: none; width: 14px; height: 14px; }
.lang-detail { padding: 0 8px 6px; color: var(--fss-muted); }
.lang-detail[hidden] { display: none; }
h3 { font-size: 11px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; color: var(--fss-muted); margin: 9px 0 4px; }
ul { margin: 0; padding: 0; list-style: none; }
.checks { border: 1px solid var(--fss-border); border-radius: calc(var(--fss-radius) * .75); overflow: hidden; }
.check + .check { border-top: 1px solid var(--fss-border); }
.check.hit { box-shadow: inset 3px 0 0 var(--fss-amber-icon); }
.check-row { display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 9px; background: none; border: 0; text-align: left; min-height: 29px; line-height: 1.35; }
button.check-row { cursor: pointer; }
button.check-row:hover { background: var(--fss-bg2); }
.check-row svg.ic { width: 16px; height: 16px; flex: none; }
.check-label { flex: 1; min-width: 0; }
.check.hit .check-label { font-weight: 600; }
.check-status { font-size: 12px; color: var(--fss-muted); white-space: nowrap; }
.badge { font-size: 11.5px; font-weight: 700; white-space: nowrap; color: var(--fss-amber-text); background: var(--fss-amber-tint);
  border: 1px solid var(--fss-amber-edge); border-radius: 999px; padding: 0 7px; line-height: 18px; }
.chev { width: 14px; height: 14px; flex: none; transition: transform .15s; }
.chev path { fill: none; stroke: var(--fss-muted); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
[aria-expanded="true"] .chev { transform: rotate(180deg); }
.check-detail { padding: 0 10px 8px 33px; font-size: 12.5px; }
.check-detail[hidden] { display: none; }
.check-reason { padding: 0 10px 5px 33px; font-size: 11.5px; line-height: 1.35; color: var(--fss-muted); margin-top: -2px; }
.tag { font-size: 11.5px; margin-top: 4px; font-weight: 600; }
.tag.info { color: var(--fss-muted); font-weight: 500; }
.ex { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.ex .ex-label { font-size: 11.5px; color: var(--fss-muted); }
.ex button, .ex .chip { font-size: 12px; border: 1px solid var(--fss-border); background: var(--fss-bg2); border-radius: calc(var(--fss-radius) * .6);
  padding: 1px 7px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fss-text); }
.ex button { cursor: pointer; }
.ex button:hover { border-color: var(--fss-accent); }
.ex .chip { border-style: dashed; }
svg.ic .c-hit { fill: var(--fss-amber-icon); } svg.ic .g-hit { stroke: var(--fss-bg); fill: var(--fss-bg); }
svg.ic .c-line { fill: none; stroke: var(--fss-muted); stroke-width: 1.5; }
svg.ic .c-skip { fill: none; stroke: var(--fss-muted); stroke-width: 1.5; stroke-dasharray: 2.2 2.4; }
svg.ic .c-danger { fill: var(--fss-danger-icon); } svg.ic .g-danger { stroke: var(--fss-danger-tint); fill: var(--fss-danger-tint); }
.rating-block { margin-top: 8px; padding-top: 7px; border-top: 1px solid var(--fss-border); line-height: 1.4; }
.unchanged { font-weight: 700; }
.rating { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
.big { font-size: 24px; font-weight: 700; }
.muted { color: var(--fss-muted); }
.label { font-size: 12px; color: var(--fss-muted); }
.notes li, .na li { font-size: 11.5px; line-height: 1.4; color: var(--fss-muted); margin-bottom: 2px; }
.state { display: flex; gap: 10px; align-items: flex-start; padding: 10px; border-radius: calc(var(--fss-radius) * .75);
  background: var(--fss-bg2); border: 1px solid var(--fss-border); }
.state svg.ic { width: 20px; height: 20px; flex: none; margin-top: 1px; }
.state-title { font-weight: 700; margin-bottom: 2px; }
.state .muted { font-size: 12px; margin-top: 4px; }
.state.danger { background: var(--fss-danger-tint); border-color: var(--fss-danger-edge); color: var(--fss-danger-text); }
.state.danger .muted { color: var(--fss-danger-text); }
.foot { margin-top: 7px; font-size: 11px; line-height: 1.4; color: var(--fss-muted); border-top: 1px solid var(--fss-border); padding-top: 6px; }
.foot + .foot { border-top: 0; margin-top: 4px; padding-top: 0; }
.pill { position: fixed; left: 16px; bottom: 16px; z-index: 2147483647; display: inline-flex; align-items: center; gap: 7px;
  max-width: calc(100vw - 32px); border: 1px solid var(--fss-border); background: var(--fss-bg); border-radius: 999px;
  padding: 5px 12px 5px 7px; font-size: 13px; font-weight: 600; line-height: 20px; cursor: pointer; box-shadow: var(--fss-shadow); }
.pill .mark svg { width: 18px; height: 18px; }
.pill-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pill .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--fss-amber-icon); flex: none; }
.pill.warn { background: var(--fss-danger-tint); border-color: var(--fss-danger-edge); color: var(--fss-danger-text); }
@media (max-width: 480px) { .panel { font-size: 14px; } .hide { padding: 8px 10px; } .ex button { padding: 4px 8px; } .check-row { min-height: 42px; } }
@media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
`;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'onclick') node.addEventListener('click', v);
    else node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

export function highlightReview(target) {
  if (!target) return;
  const prev = { outline: target.style.outline, outlineOffset: target.style.outlineOffset };
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.style.outline = '3px solid #d98b00';
  target.style.outlineOffset = '4px';
  setTimeout(() => {
    target.style.outline = prev.outline;
    target.style.outlineOffset = prev.outlineOffset;
  }, 2500);
}

function exampleButtons(ids, reviewsById, elements, max = 5) {
  return ids.slice(0, max).map((id) => {
    const r = reviewsById.get(id);
    const label = `${'★'.repeat(r.stars)} ${snippet(r.title || r.body, 38)}`;
    // Reviews read from JSON-LD have no element on the page to scroll to.
    if (!elements.has(id)) return el('span', { class: 'chip', title: snippet(r.body, 200) }, label);
    return el('button', { type: 'button', title: snippet(r.body, 200), onclick: () => highlightReview(elements.get(id)) }, label);
  });
}

function confidenceLine(a) {
  if (a.confidence === 'low') return S.lowConfidence(a.n);
  if (a.confidence === 'medium') return S.mediumConfidence(a.n);
  return S.higherConfidence(a.n);
}

// --- Icons (inline SVG, coloured by classes in CSS, hidden from screen readers)
const SVG_NS = 'http://www.w3.org/2000/svg';
function svg(viewBox, cls, parts) {
  const root = document.createElementNS(SVG_NS, 'svg');
  root.setAttribute('viewBox', viewBox);
  root.setAttribute('aria-hidden', 'true');
  root.setAttribute('focusable', 'false');
  if (cls) root.setAttribute('class', cls);
  for (const [tag, attrs] of parts) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    root.append(node);
  }
  return root;
}
// The FiveStarSift mark: a star cut by two sieve lines, in fixed colours.
const STAR = 'M10 4.4L11.55 8.37L15.75 8.62L12.5 11.3L13.57 15.4L10 13.12L6.43 15.4L7.5 11.3L4.25 8.62L8.45 8.37Z';
export const markIcon = () => svg('0 0 20 20', null, [
  ['rect', { class: 'm-bg', x: '0', y: '0', width: '20', height: '20', rx: '5' }],
  ['path', { class: 'm-star', d: STAR }],
  ['path', { class: 'm-cut', d: 'M3 11.9H17M3 13.9H17' }],
]);
const ICONS = {
  hit: () => svg('0 0 20 20', 'ic', [['circle', { class: 'c-hit', cx: '10', cy: '10', r: '8' }],
    ['path', { class: 'g-hit', d: 'M10 5.6V11', 'stroke-width': '2', 'stroke-linecap': 'round' }], ['circle', { class: 'g-hit', cx: '10', cy: '14.2', r: '1.2' }]]),
  clean: () => svg('0 0 20 20', 'ic', [['circle', { class: 'c-line', cx: '10', cy: '10', r: '7' }], ['path', { class: 'c-line', d: 'M7 10H13' }]]),
  skipped: () => svg('0 0 20 20', 'ic', [['circle', { class: 'c-skip', cx: '10', cy: '10', r: '7' }]]),
  danger: () => svg('0 0 20 20', 'ic', [['path', { class: 'c-danger', d: 'M10 1.8L19 17.6H1Z', 'stroke-linejoin': 'round' }],
    ['path', { class: 'g-danger', d: 'M10 7.4V12', 'stroke-width': '2', 'stroke-linecap': 'round' }], ['circle', { class: 'g-danger', cx: '10', cy: '14.8', r: '1.1' }]]),
  info: () => svg('0 0 20 20', 'ic', [['circle', { class: 'c-line', cx: '10', cy: '10', r: '8' }], ['path', { class: 'c-line', d: 'M10 9V14.2' }], ['circle', { cx: '10', cy: '6.4', r: '1', style: 'fill: currentColor' }]]),
  empty: () => svg('0 0 20 20', 'ic', [['path', { class: 'c-line', d: 'M3.5 4.5H16.5V13H9L5.5 16V13H3.5Z', 'stroke-linejoin': 'round' }]]),
  chevron: () => svg('0 0 20 20', 'chev', [['path', { d: 'M5.5 8L10 12.5L14.5 8' }]]),
};

// The order of the checklist: the wording checks first, then the others.
export const CHECK_ORDER = ['duplicate', 'incentive', 'mismatch', 'shortGeneric', 'burst', 'unverified'];

// "k of n" for a check that fired: n is what that check actually looked at.
export function hitCount(s, state) {
  const english = state.n - (state.nonEnglish || 0);
  const k = s.flaggedIds.length;
  switch (s.id) {
    case 'burst': return S.countOf(s.detail.count, s.detail.n);
    case 'mismatch': return S.countOf(k, s.detail.judged);
    case 'unverified': return S.countOfFiveStar(k, s.detail.n5);
    case 'shortGeneric': return S.countOf(k, s.detail.n);
    default: return S.countOf(k, english);
  }
}

function notApplicableText(s) {
  const t = SIGNAL_TEXT[s.id];
  const msg = t && t.notApplicable ? t.notApplicable[s.reasonKey] : null;
  return typeof msg === 'function' ? msg(s.detail.spanDays) : msg || null;
}

function tile(kind, label, value, sub, extra = {}) {
  return el('div', { class: extra.hit ? 'tile hit' : 'tile', 'data-tile': kind, ...(extra.attrs || {}) },
    el('div', { class: 'tile-label' }, label),
    el('div', { class: 'tile-main' }, el('span', { class: 'tile-value' }, value), sub ? el('span', { class: 'tile-sub' }, sub) : null),
    extra.children || null);
}

function statTiles(state, fired) {
  const levels = { low: 1, medium: 2, higher: 3 };
  const level = levels[state.confidence] || 1;
  const word = S.confidenceLevel[state.confidence] || S.confidenceLevel.low;
  const meter = el('div', { class: 'meter', role: 'img', 'aria-label': S.confidenceMeter(word, state.n), 'data-level': String(level) },
    [1, 2, 3].map((i) => el('span', { class: i <= level ? 'seg on' : 'seg' })));
  return el('div', { class: 'stats', 'data-part': 'stats' },
    tile('reviews', S.statReviews, String(state.n), S.statVisible),
    tile('signals', S.statSignals, String(fired.length), null, { hit: fired.length > 0 }),
    tile('confidence', S.statConfidence, word, null, { attrs: { title: confidenceLine(state) }, children: meter }));
}

// ui.isOpen(id) / ui.setOpen(id, open): which hit rows are expanded, kept by
// the panel across redraws.
function checklist(state, reviewsById, elements, ui) {
  const known = CHECK_ORDER.filter((id) => state.signals.some((s) => s.id === id));
  const others = state.signals.map((s) => s.id).filter((id) => !CHECK_ORDER.includes(id));
  const ordered = [...known, ...others].map((id) => state.signals.find((s) => s.id === id));
  return el('ul', { class: 'checks', 'data-part': 'checks' }, ordered.map((s) => {
    const t = SIGNAL_TEXT[s.id] || { label: s.id, name: s.id, explain: () => '' };
    const label = t.label || t.name;
    if (s.status === 'fired') {
      const detailId = `fss-check-${s.id}`;
      const open = ui.isOpen(s.id);
      const detail = el('div', { class: 'check-detail', id: detailId },
        el('div', {}, t.explain(s)),
        el('div', { class: s.weight > 0 ? 'tag lowers' : 'tag info' }, s.weight > 0 ? S.lowersRating : S.infoOnly),
        s.flaggedIds.length ? el('div', { class: 'ex' }, el('span', { class: 'ex-label' }, S.examples), exampleButtons(s.flaggedIds, reviewsById, elements)) : null);
      if (!open) detail.hidden = true;
      const row = el('button', { type: 'button', class: 'check-row', 'aria-expanded': String(open), 'aria-controls': detailId },
        ICONS.hit(), el('span', { class: 'check-label' }, label), el('span', { class: 'badge' }, hitCount(s, state)), ICONS.chevron());
      row.addEventListener('click', () => {
        const next = row.getAttribute('aria-expanded') !== 'true';
        row.setAttribute('aria-expanded', String(next));
        detail.hidden = !next;
        ui.setOpen(s.id, next);
      });
      return el('li', { class: 'check hit', 'data-signal': s.id, 'data-status': 'fired' }, row, detail);
    }
    if (s.status === 'not-applicable') {
      const why = notApplicableText(s);
      return el('li', { class: 'check skipped', 'data-signal': s.id, 'data-status': 'not-applicable' },
        el('div', { class: 'check-row' }, ICONS.skipped(), el('span', { class: 'check-label' }, label), el('span', { class: 'check-status' }, S.checkSkipped)),
        why ? el('div', { class: 'check-reason' }, why) : null);
    }
    return el('li', { class: 'check clean', 'data-signal': s.id, 'data-status': 'clear' },
      el('div', { class: 'check-row' }, ICONS.clean(), el('span', { class: 'check-label' }, label), el('span', { class: 'check-status' }, S.checkNone)));
  }));
}

function stateCard(kind, title, ...lines) {
  return el('div', { class: kind === 'danger' ? 'state danger' : 'state', 'data-part': 'state', 'data-state': kind, ...(kind === 'danger' ? { role: 'alert' } : {}) },
    ICONS[kind === 'danger' ? 'danger' : kind === 'empty' ? 'empty' : 'info'](),
    el('div', {}, title ? el('div', { class: 'state-title' }, title) : null, lines.filter(Boolean)));
}

const footer = () => el('div', { class: 'foot', 'data-part': 'footer' }, S.footer);

const localUi = () => { const open = new Set(); return { isOpen: (id) => open.has(id), setOpen: (id, v) => (v ? open.add(id) : open.delete(id)) }; };

export function renderContent(state, elements = new Map(), ui = localUi()) {
  const body = el('div', { class: 'body' });
  if (state.status === 'looking') {
    body.append(stateCard('info', null, el('div', {}, S.looking)));
    return body;
  }
  if (state.status === 'no-reviews') {
    body.append(stateCard('empty', S.noReviewsTitle, el('div', {}, S.noReviews)), footer());
    return body;
  }
  if (state.status === 'no-schema') {
    body.append(stateCard('info', S.noSchema, el('div', { class: 'muted' }, S.noSchemaBody)), footer());
    body.querySelector('.state-title').classList.add('verdict', 'neutral');
    body.querySelector('.state-title').setAttribute('data-part', 'verdict');
    return body;
  }
  if (state.status === 'aggregate-only') {
    const a = state.aggregate || {};
    body.append(stateCard('info', S.noSchema, el('div', { class: 'muted' }, S.aggregateOnly(a.average != null ? a.average : null, a.total || null))), footer());
    body.querySelector('.state-title').setAttribute('data-part', 'verdict');
    return body;
  }
  if (state.status === 'cant-run') {
    body.append(stateCard('info', null, el('div', {}, S.cantRunHere)));
    return body;
  }
  if (state.status !== 'ok') {
    body.append(stateCard('danger', S.cantReadTitle, el('div', {}, S.cantReadBody), state.reason ? el('div', { class: 'muted' }, state.reason) : null), footer());
    body.querySelector('.state').classList.add('fail');
    return body;
  }

  const reviewsById = new Map(state.reviews.map((r) => [r.id, r]));
  const fired = state.signals.filter((s) => s.status === 'fired');
  body.append(statTiles(state, fired));

  // One-line summary under the tiles. With low confidence the confidence is
  // part of it and the styling stays neutral, so "no signals" can't read as
  // "safe to buy". Nothing is ever shown in green.
  const nonEnglish = state.nonEnglish || 0;
  // Some reviews not in English: the summary says how many had their wording checked.
  const partly = nonEnglish && nonEnglish < state.n ? S.wordingChecked(state.n - nonEnglish, state.n) : '';
  let summary;
  if (nonEnglish && nonEnglish === state.n && !fired.length) summary = el('div', { class: 'verdict neutral', 'data-part': 'verdict', 'data-confidence': state.confidence }, S.verdictNoEnglish(state.n));
  else if (state.confidence === 'low') summary = el('div', { class: 'verdict neutral', 'data-part': 'verdict', 'data-confidence': 'low' }, S.verdictLow(state.n, fired.length) + partly);
  else summary = el('div', { class: fired.length ? 'verdict some' : 'verdict neutral', 'data-part': 'verdict', 'data-confidence': state.confidence }, (fired.length ? S.verdictSome(fired.length) : S.verdictNone(state.n)) + partly);
  body.append(summary);
  // Said up front, not buried in the checklist.
  if (nonEnglish) {
    // One line; the full explanation expands from it (kept open across redraws).
    const open = ui.isOpen('language');
    const detail = el('div', { class: 'lang-detail', id: 'fss-lang-detail', 'data-part': 'language-detail' },
      nonEnglish === state.n ? S.notEnglishAll(state.n) : S.notEnglishSome(nonEnglish, state.n));
    detail.hidden = !open;
    const row = el('button', {
      type: 'button', class: 'lang-row', 'aria-expanded': String(open), 'aria-controls': 'fss-lang-detail', title: S.notEnglishMore,
      onclick: () => { const now = detail.hidden; detail.hidden = !now; row.setAttribute('aria-expanded', String(now)); ui.setOpen('language', now); },
    }, el('span', { 'data-part': 'language-summary' }, S.notEnglishShort(nonEnglish, state.n)), ICONS.chevron());
    body.append(el('div', { class: 'lang-note', 'data-part': 'language' }, row, detail));
  }
  if (state.pageType === 'schema') body.append(el('div', { class: 'source', 'data-part': 'source' }, S.schemaSource(state.n)));

  body.append(el('h3', {}, S.checksHeading), checklist(state, reviewsById, elements, ui));

  // Problems reading the page (the checks that couldn't run say why in their own row).
  if (state.problems && state.problems.length) {
    body.append(el('h3', {}, S.notCheckedHeading));
    body.append(el('ul', { class: 'na', 'data-part': 'problems' }, [...new Set(state.problems)].map((m) => el('li', {}, m))));
  }
  if (state.vineCount) {
    body.append(el('h3', {}, S.disclosedHeading));
    body.append(el('ul', { class: 'notes' }, el('li', {}, S.vineNote(state.vineCount))));
  }

  // Rating: shown only when it differs from Amazon's by 0.1 or more.
  const amazonAvg = state.histogram && state.histogram.average != null ? state.histogram.average : null;
  const baselineNote = amazonAvg == null ? S.visibleShows(state.rating.baseline)
    : state.pageType === 'schema' ? S.pageShows(amazonAvg) : S.amazonShows(amazonAvg);
  if (state.rating.changed) {
    body.append(el('div', { class: 'rating-block', 'data-part': 'rating' },
      el('div', { class: 'label' }, S.adjustedLabel),
      el('div', { class: 'rating' }, el('span', { class: 'big' }, `${state.rating.value.toFixed(1)} ★`), el('span', { class: 'muted' }, baselineNote))));
  } else {
    // Did any review actually weigh less? Then say the shift was too small,
    // so "Counts toward the adjusted rating" above doesn't contradict this.
    const counted = Object.values(state.rating.weights || {}).some((w) => w < 1);
    body.append(el('div', { class: 'rating-block', 'data-part': 'rating', 'data-counted': String(counted) },
      el('span', { class: 'unchanged' }, counted ? S.ratingUnchangedSmall : S.ratingUnchanged), el('span', { class: 'muted' }, `${S.ratingSeparator}${baselineNote}`)));
  }
  if (state.pageType === 'product') body.append(el('div', { class: 'foot' }, S.moreReviewsHint));
  body.append(footer());
  return body;
}

export function pillLabel(state) {
  if (state.status === 'ok') {
    const k = state.signals.filter((x) => x.status === 'fired').length;
    if (!k && state.nonEnglish && state.nonEnglish === state.n) return S.pillNoEnglish;
    const base = k ? S.pillSignals(k) : S.pillNone;
    return state.confidence === 'low' ? `${base}, ${S.pillLow}` : base;
  }
  if (state.status === 'no-reviews') return S.pillNoReviews;
  if (state.status === 'no-schema' || state.status === 'aggregate-only') return S.pillNoSchema;
  if (state.status === 'cant-run') return S.pillLooking;
  if (state.status === 'not-found' || state.status === 'unreadable') return S.pillCantRead;
  return S.pillLooking;
}

// Moving the panel by hand: arrow keys move it this far (Shift: further), and
// a pointer must travel DRAG_THRESHOLD px before a press on the title bar
// becomes a drag (so clicks and double-clicks don't move it).
export const MOVE_STEP = 10;
export const MOVE_STEP_BIG = 50;
export const DRAG_THRESHOLD = 3;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// Starts COLLAPSED (a small pill at the bottom left) so it never covers the
// price or the Add to Cart button. content.js decides when to expand. The pill
// stays on screen while the panel is open, and the panel sits above it.
//
// The user can move the expanded panel by its title bar (pointer events, so
// mouse, touch and pen) or with the arrow keys. A moved panel stays where the
// user put it, kept inside the window, until they double-click the title bar
// (onReset) or leave the page. The position lives only in this closure: it is
// never stored or sent anywhere.
//
// theme: from theme.js (siteTheme); a neutral default if none is given.
export function mountPanel(doc = document, { onHide = () => {}, onPillClick = () => {}, onReset = () => {}, theme: initialTheme = null } = {}) {
  let host = doc.getElementById(HOST_ID);
  if (!host) {
    host = doc.createElement(HOST_TAG);
    host.id = HOST_ID;
  }
  // Attached to <html>, after <body>: painted last, and Amazon re-rendering
  // the body (or transforming it) can't remove or move it.
  const attach = () => { if (!host.isConnected) doc.documentElement.append(host); };
  attach();
  const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
  let expanded = false;
  let lastState = { status: 'looking' };
  let lastElements = new Map();
  let placement = null;
  let lift = 0; // extra px above the bottom edge, if something covers the corner
  let manual = null; // { left, top } once the user has moved the panel
  let drag = null; // the pointer press on the title bar, while it lasts
  let theme = initialTheme || defaultTheme('light', 'no theme given');
  const openChecks = new Set(); // checklist rows the user expanded, kept across redraws
  const ui = { isOpen: (id) => openChecks.has(id), setOpen: (id, open) => (open ? openChecks.add(id) : openChecks.delete(id)) };
  const win = doc.defaultView || window;

  // The window minus its scrollbars (clientWidth/Height), so a moved panel
  // never covers the page's scrollbar.
  function visibleArea() {
    const de = doc.documentElement;
    const pick = (inner, client, fallback) => (inner && client ? Math.min(inner, client) : inner || client || fallback);
    return { width: pick(win.innerWidth, de.clientWidth, 1280), height: pick(win.innerHeight, de.clientHeight, 800) };
  }
  const panelNode = () => shadow.querySelector('.panel');

  // Puts a moved panel at `manual`, clamped to the visible area.
  function applyManual(node = panelNode()) {
    if (!node || !manual) return;
    const r = node.getBoundingClientRect();
    const area = visibleArea();
    manual = clampPosition({ left: manual.left, top: manual.top, width: r.width, height: r.height }, area.width, area.height);
    node.style.left = `${manual.left}px`;
    node.style.top = `${manual.top}px`;
    node.style.bottom = 'auto';
    node.setAttribute('data-side', 'moved');
  }
  function moveTo(left, top) {
    manual = { left, top };
    applyManual();
  }
  function currentTopLeft() {
    if (manual) return manual;
    const r = panelNode().getBoundingClientRect();
    return { left: r.left, top: r.top };
  }
  const onButton = (e) => Boolean(e.target && e.target.closest && e.target.closest('button'));

  function wireTitleBar(head) {
    head.addEventListener('pointerdown', (e) => {
      // The Hide button (and any other button) never starts a drag; only the
      // primary button of a mouse, or a touch or pen contact.
      if (onButton(e) || e.isPrimary === false || (e.button !== undefined && e.button !== 0)) return;
      const { left, top } = currentTopLeft();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left, top, moving: false };
      try { if (head.setPointerCapture && e.pointerId !== undefined) head.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    });
    head.addEventListener('dblclick', (e) => {
      if (onButton(e) || !manual) return;
      manual = null;
      draw();
      onReset();
    });
    head.addEventListener('keydown', (e) => {
      const dir = ARROWS[e.key];
      if (!dir || e.target !== head || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); // don't scroll the page
      const step = e.shiftKey ? MOVE_STEP_BIG : MOVE_STEP;
      const { left, top } = currentTopLeft();
      moveTo(left + dir[0] * step, top + dir[1] * step);
    });
  }
  // On the window, not the title bar: the panel is redrawn when the page's
  // reviews change, and a drag must survive that.
  win.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moving && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moving) { drag.moving = true; const n = panelNode(); if (n) n.classList.add('dragging'); }
    e.preventDefault();
    moveTo(drag.left + dx, drag.top + dy);
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    const n = panelNode();
    if (n) n.classList.remove('dragging');
  };
  win.addEventListener('pointerup', endDrag);
  win.addEventListener('pointercancel', endDrag);

  function draw() {
    const active = shadow.activeElement;
    const refocus = active && active.classList && active.classList.contains('head');
    shadow.replaceChildren(el('style', {}, CSS + themeCss(theme)));
    const warn = lastState.status === 'not-found' || lastState.status === 'unreadable';
    const signals = lastState.status === 'ok' && lastState.signals.some((x) => x.status === 'fired');
    const pill = el('button', {
      class: warn ? 'pill warn' : 'pill', type: 'button', 'aria-expanded': String(expanded), 'data-part': 'pill', 'data-mode': theme.mode,
      onclick: () => {
        // Opening via the pill; closing via the pill is for this page only (Hide remembers).
        if (expanded) { expanded = false; draw(); return; }
        expanded = true; draw(); onPillClick();
      },
    }, el('span', { class: 'mark' }, markIcon()), signals ? el('span', { class: 'dot', 'aria-hidden': 'true' }) : null, el('span', { class: 'pill-text' }, pillLabel(lastState)));
    if (lift) pill.style.bottom = `${16 + lift}px`;
    shadow.append(pill);
    if (!expanded) return;
    const head = el('div', { class: 'head', tabindex: '0', role: 'group', 'aria-label': S.moveHint, 'data-part': 'title-bar' },
      el('span', { class: 'mark brand' }, markIcon(), el('span', {}, S.appName)),
      el('button', { type: 'button', class: 'hide', onclick: () => { expanded = false; draw(); onHide(); } }, S.collapse));
    wireTitleBar(head);
    const panel = el('div', {
      class: drag && drag.moving ? 'panel dragging' : 'panel', role: 'complementary', 'aria-label': S.appName,
      'data-side': manual ? 'moved' : placement ? placement.side : 'corner', 'data-mode': theme.mode,
    }, head, renderContent(lastState, lastElements, ui));
    if (placement && placement.side !== 'blocked') {
      panel.style.left = `${Math.round(placement.left)}px`;
      panel.style.width = `${Math.round(placement.width)}px`;
      // The pill may have been lifted above something at the bottom; the panel
      // moves up with it, so it gets that much shorter to keep its top where
      // the placement allowed.
      if (placement.maxHeight) panel.style.maxHeight = `${Math.max(0, Math.round(placement.maxHeight - lift))}px`;
    }
    panel.style.bottom = `${(placement && placement.bottom ? placement.bottom : 56) + lift}px`;
    shadow.append(panel);
    if (manual) applyManual(panel);
    if (refocus) head.focus();
  }

  draw();
  return {
    update(state, elements) {
      lastState = state;
      lastElements = elements || new Map();
      draw();
    },
    expand() { if (!expanded) { expanded = true; draw(); } },
    collapse() { if (expanded) { expanded = false; draw(); } },
    isExpanded: () => expanded,
    setPlacement(p) { placement = p; if (expanded) draw(); },
    // True once the user has moved the panel on this page (until a reset).
    isMoved: () => manual !== null,
    // After a window resize: pull a moved panel back inside the window.
    keepOnScreen() { applyManual(); },
    setLift(px) { if (px !== lift) { lift = px; draw(); } },
    // The page switched light/dark (or its styles finished loading).
    setTheme(t) { if (t) { theme = t; draw(); } },
    getTheme: () => theme,
    getLift: () => lift,
    pill: () => shadow.querySelector('.pill'),
    attach,
    host,
    shadow,
  };
}
