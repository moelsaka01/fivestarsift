// Content script entry. Runs only on the Amazon product and all-reviews URLs
// listed in manifest.json, i.e. pages the user opened. It reads the DOM that
// is already there and makes no network requests.
//
// Panel behaviour:
//   - starts collapsed as a small pill (bottom left), so it never covers the
//     price or the Add to Cart button;
//   - expands by itself only when the reviews section scrolls into view
//     (IntersectionObserver), and only if the page has reviews to show
//     (never on "no reviews" pages);
//   - "Hide" is remembered for the rest of the browser session (see prefs.js);
//     clicking the pill expands it and turns auto-expand back on;
//   - when expanded it sits beside the reviews column (see placement.js).

import { parsePage } from './parser.js';
import { analyze } from './analyze.js';
import { mountPanel } from './panel.js';
import { createPrefs } from './prefs.js';
import { choosePlacement, BUY_BOX_SELECTORS } from './placement.js';

const GIVE_UP_MS = 10000; // how long to wait for a lazily loaded reviews section
const DEBOUNCE_MS = 600;
const AUTO_EXPAND_STATUSES = new Set(['ok', 'unreadable']);

export function start(doc = document, win = window, { prefs = createPrefs() } = {}) {
  if (win.__fivestarsiftStarted) return null;
  win.__fivestarsiftStarted = true;

  const startedAt = Date.now();
  let lastSignature = null;
  let timer = null;
  let parsed = null;
  let status = 'looking';
  let sessionHidden = null; // unknown until prefs answer
  let hiddenOnThisPage = false;
  let autoExpanded = false;
  let sectionVisible = false;
  let io = null;
  let observed = null;

  function place() {
    const rects = parsed ? Array.from(parsed.elements.values()).map((e) => e.getBoundingClientRect()) : [];
    const avoid = Array.from(doc.querySelectorAll(BUY_BOX_SELECTORS.join(','))).map((e) => e.getBoundingClientRect());
    const placement = choosePlacement(rects, win.innerWidth || doc.documentElement.clientWidth || 1280, {
      viewportHeight: win.innerHeight || doc.documentElement.clientHeight || 800, avoid,
    });
    panel.setPlacement(placement);
    return placement;
  }

  const panel = mountPanel(doc, {
    onHide: () => {
      hiddenOnThisPage = true;
      sessionHidden = true;
      prefs.setHidden(true);
    },
    onPillClick: () => {
      sessionHidden = false;
      prefs.setHidden(false);
      place();
    },
  });

  function maybeAutoExpand() {
    if (autoExpanded || hiddenOnThisPage || sessionHidden !== false) return;
    if (!sectionVisible || !AUTO_EXPAND_STATUSES.has(status) || panel.isExpanded()) return;
    // Would it cover the price or Add to Cart? Then stay a pill and try again on scroll.
    if (place().side === 'blocked') return;
    autoExpanded = true;
    panel.expand();
  }

  function watchSection(el) {
    if (el === observed) return;
    if (io) io.disconnect();
    io = null;
    observed = el;
    sectionVisible = false;
    if (!el || typeof win.IntersectionObserver !== 'function') return;
    io = new win.IntersectionObserver((entries) => {
      sectionVisible = entries.some((e) => e.isIntersecting);
      maybeAutoExpand();
    }, { threshold: 0 });
    io.observe(el);
  }

  function run() {
    const p = parsePage(doc);
    const waiting = p.status === 'not-found' && Date.now() - startedAt < GIVE_UP_MS;
    const signature = waiting ? 'waiting' : `${p.status}|${p.reviews.map((r) => r.id).join(',')}|${p.histogram ? p.histogram.average : ''}`;
    if (signature === lastSignature) return;
    lastSignature = signature;
    if (waiting) {
      panel.update({ status: 'looking' });
      return;
    }
    parsed = p;
    status = p.status;
    panel.update(analyze(p), p.elements);
    if (panel.isExpanded()) place();
    watchSection(AUTO_EXPAND_STATUSES.has(status) ? p.sectionEl : null);
    maybeAutoExpand();
  }

  prefs.getHidden().then((hidden) => {
    if (sessionHidden === null) sessionHidden = hidden;
    maybeAutoExpand();
  });

  run();
  const observer = new win.MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(run, DEBOUNCE_MS);
  });
  observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
  win.addEventListener('resize', () => { if (panel.isExpanded()) place(); });
  win.addEventListener('scroll', () => { if (sectionVisible && !autoExpanded) maybeAutoExpand(); }, { passive: true });
  // Make sure "couldn't read reviews" is shown even if the page never changes again.
  setTimeout(run, GIVE_UP_MS + 50);
  return { run, observer, panel, get io() { return io; } };
}

if (typeof window !== 'undefined' && !window.__FIVESTARSIFT_NO_AUTOSTART__) start();
