// Renders the floating panel inside a closed-off Shadow DOM so Amazon's CSS
// can't break it and it can't break Amazon. Builds DOM nodes with
// textContent only (no innerHTML with page text).

import { S, SIGNAL_TEXT } from './strings.js';
import { snippet } from './text.js';

const HOST_ID = 'fivestarsift-host';
// A custom tag, not a <div>, so the page's generic div styles can't touch it.
const HOST_TAG = 'fivestarsift-root';

const CSS = `
:host { all: initial; }
.panel { position: fixed; left: 16px; bottom: 56px; z-index: 2147483647; width: 300px; max-height: 70vh; box-sizing: border-box;
  overflow: auto; background: #fff; color: #1d2327; border: 1px solid #c9cdd2; border-radius: 10px;
  box-shadow: 0 6px 24px rgba(0,0,0,.18); font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.head { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid #eceef0;
  position: sticky; top: 0; background: #fff; }
.brand { font-weight: 700; letter-spacing: .2px; }
.head button { border: 0; background: none; cursor: pointer; color: #50575e; font: inherit; padding: 2px 6px; border-radius: 4px; }
.head button:hover { background: #f0f1f2; }
.body { padding: 10px 12px 12px; }
.verdict { font-size: 15px; font-weight: 700; margin-bottom: 4px; }
.verdict.some { color: #8a4b00; }
.verdict.neutral { color: #1d2327; }
ul.signals { margin-top: 10px; }
.rating-block { margin-top: 10px; padding-top: 8px; border-top: 1px solid #eceef0; }
.unchanged { font-weight: 600; }
.rating { display: flex; align-items: baseline; gap: 8px; }
.big { font-size: 26px; font-weight: 700; }
.muted { color: #646970; }
.label { font-size: 12px; color: #50575e; }
.conf { margin: 6px 0 0; padding: 4px 8px; border-radius: 6px; font-size: 12px; display: inline-block; }
.conf.medium, .conf.higher { background: #f0f1f2; color: #3c434a; }
h3 { font-size: 13px; margin: 12px 0 6px; }
ul { margin: 0; padding: 0; list-style: none; }
li.sig { border-left: 3px solid #d98b00; padding: 4px 0 6px 8px; margin-bottom: 8px; }
.sig-name { font-weight: 600; }
.tag { font-size: 11px; margin-top: 2px; }
.tag.lowers { color: #8a4b00; font-weight: 600; }
.tag.info { color: #646970; }
li.sig.info-only { border-left-color: #a7aaad; }
.ex { margin-top: 4px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.ex button { font: 12px system-ui, sans-serif; border: 1px solid #c9cdd2; background: #f6f7f7; border-radius: 4px; padding: 1px 6px;
  cursor: pointer; color: #1d2327; max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ex button:hover { background: #eceef0; }
.na li, .notes li { font-size: 12px; color: #50575e; margin-bottom: 3px; }
.fail { border-left: 3px solid #b32d2e; padding-left: 8px; }
.fail-title { font-weight: 700; color: #8a2424; }
.foot { margin-top: 10px; font-size: 11px; color: #646970; border-top: 1px solid #eceef0; padding-top: 8px; }
.pill { position: fixed; left: 16px; bottom: 16px; z-index: 2147483647; border: 1px solid #c9cdd2; background: #fff;
  border-radius: 999px; padding: 6px 12px; font: 600 13px system-ui, sans-serif; cursor: pointer; box-shadow: 0 3px 12px rgba(0,0,0,.15); color: #1d2327; }
.pill.warn { border-color: #b32d2e; color: #8a2424; }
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
    return el('button', { type: 'button', title: snippet(r.body, 200), onclick: () => highlightReview(elements.get(id)) }, label);
  });
}

function confidenceLine(a) {
  if (a.confidence === 'low') return S.lowConfidence(a.n);
  if (a.confidence === 'medium') return S.mediumConfidence(a.n);
  return S.higherConfidence(a.n);
}

export function renderContent(state, elements = new Map()) {
  const body = el('div', { class: 'body' });
  if (state.status === 'looking') {
    body.append(el('div', { class: 'muted' }, S.looking));
    return body;
  }
  if (state.status === 'no-reviews') {
    body.append(el('div', { class: 'muted' }, S.noReviews));
    return body;
  }
  if (state.status !== 'ok') {
    body.append(el('div', { class: 'fail', role: 'alert' },
      el('div', { class: 'fail-title' }, S.cantReadTitle),
      el('div', {}, S.cantReadBody),
      state.reason ? el('div', { class: 'muted' }, state.reason) : null));
    body.append(el('div', { class: 'foot' }, S.footer));
    return body;
  }

  const reviewsById = new Map(state.reviews.map((r) => [r.id, r]));
  const fired = state.signals.filter((s) => s.status === 'fired');

  // Lead: one-line verdict. With low confidence the confidence is part of the
  // headline and the styling stays neutral, so "no signals" can't read as
  // "safe to buy". Nothing is ever shown in green.
  if (state.confidence === 'low') {
    body.append(el('div', { class: 'verdict neutral', 'data-part': 'verdict', 'data-confidence': 'low' }, S.verdictLow(state.n, fired.length)));
  } else {
    body.append(el('div', { class: fired.length ? 'verdict some' : 'verdict neutral', 'data-part': 'verdict', 'data-confidence': state.confidence },
      fired.length ? S.verdictSome(fired.length) : S.verdictNone(state.n)));
    body.append(el('div', { class: `conf ${state.confidence}` }, confidenceLine(state)));
  }

  if (fired.length) {
    body.append(el('ul', { class: 'signals' }, fired.map((s) => {
      const t = SIGNAL_TEXT[s.id];
      return el('li', { class: s.weight > 0 ? 'sig' : 'sig info-only', 'data-signal': s.id },
        el('div', { class: 'sig-name' }, t.name),
        el('div', {}, t.explain(s)),
        el('div', { class: s.weight > 0 ? 'tag lowers' : 'tag info' }, s.weight > 0 ? S.lowersRating : S.infoOnly),
        el('div', { class: 'ex' }, el('span', { class: 'muted' }, S.examples), exampleButtons(s.flaggedIds, reviewsById, elements)));
    })));
  }

  // Rating: shown only when it differs from Amazon's by 0.1 or more.
  const amazonAvg = state.histogram && state.histogram.average != null ? state.histogram.average : null;
  const baselineNote = amazonAvg != null ? S.amazonShows(amazonAvg) : S.visibleShows(state.rating.baseline);
  if (state.rating.changed) {
    body.append(el('div', { class: 'rating-block', 'data-part': 'rating' },
      el('div', { class: 'label' }, S.adjustedLabel),
      el('div', { class: 'rating' }, el('span', { class: 'big' }, `${state.rating.value.toFixed(1)} ★`), el('span', { class: 'muted' }, baselineNote))));
  } else {
    body.append(el('div', { class: 'rating-block', 'data-part': 'rating' },
      el('span', { class: 'unchanged' }, S.ratingUnchanged), ' ', amazonAvg != null ? el('span', { class: 'muted' }, `(${baselineNote})`) : null));
  }

  if (state.vineCount) {
    body.append(el('h3', {}, S.disclosedHeading));
    body.append(el('ul', { class: 'notes' }, el('li', {}, S.vineNote(state.vineCount))));
  }

  const na = state.signals.filter((s) => s.status === 'not-applicable');
  const notes = [...na.map((s) => {
    const msg = SIGNAL_TEXT[s.id].notApplicable[s.reasonKey];
    return typeof msg === 'function' ? msg(s.detail.spanDays) : msg;
  }).filter(Boolean), ...state.problems];
  if (notes.length) {
    body.append(el('h3', {}, S.notCheckedHeading));
    body.append(el('ul', { class: 'na' }, [...new Set(notes)].map((m) => el('li', {}, m))));
  }
  if (state.pageType === 'product') body.append(el('div', { class: 'foot' }, S.moreReviewsHint));
  body.append(el('div', { class: 'foot' }, S.footer));
  return body;
}

export function pillLabel(state) {
  if (state.status === 'ok') {
    const k = state.signals.filter((x) => x.status === 'fired').length;
    const base = k ? S.pillSignals(k) : S.pillNone;
    return state.confidence === 'low' ? `${base}, ${S.pillLow}` : base;
  }
  if (state.status === 'no-reviews') return S.pillNoReviews;
  if (state.status === 'not-found' || state.status === 'unreadable') return S.pillCantRead;
  return S.pillLooking;
}

// Starts COLLAPSED (a small pill at the bottom left) so it never covers the
// price or the Add to Cart button. content.js decides when to expand. The pill
// stays on screen while the panel is open, and the panel sits above it.
export function mountPanel(doc = document, { onHide = () => {}, onPillClick = () => {} } = {}) {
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

  function draw() {
    shadow.replaceChildren(el('style', {}, CSS));
    const warn = lastState.status === 'not-found' || lastState.status === 'unreadable';
    const pill = el('button', {
      class: warn ? 'pill warn' : 'pill', type: 'button', 'aria-expanded': String(expanded), 'data-part': 'pill',
      onclick: () => {
        // Opening via the pill; closing via the pill is for this page only (Hide remembers).
        if (expanded) { expanded = false; draw(); return; }
        expanded = true; draw(); onPillClick();
      },
    }, pillLabel(lastState));
    if (lift) pill.style.bottom = `${16 + lift}px`;
    shadow.append(pill);
    if (!expanded) return;
    const panel = el('div', { class: 'panel', role: 'complementary', 'aria-label': S.appName, 'data-side': placement ? placement.side : 'corner' },
      el('div', { class: 'head' },
        el('span', { class: 'brand' }, S.appName),
        el('button', { type: 'button', onclick: () => { expanded = false; draw(); onHide(); } }, S.collapse)),
      renderContent(lastState, lastElements));
    if (placement && placement.side !== 'blocked') {
      panel.style.left = `${Math.round(placement.left)}px`;
      panel.style.width = `${Math.round(placement.width)}px`;
      if (placement.maxHeight) panel.style.maxHeight = `${Math.round(placement.maxHeight)}px`;
    }
    panel.style.bottom = `${(placement && placement.bottom ? placement.bottom : 56) + lift}px`;
    shadow.append(panel);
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
    setLift(px) { if (px !== lift) { lift = px; draw(); } },
    getLift: () => lift,
    pill: () => shadow.querySelector('.pill'),
    attach,
    host,
    shadow,
  };
}
