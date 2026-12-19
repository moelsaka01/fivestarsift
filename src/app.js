// Runs FiveStarSift on the current page. Started either by content.js (Amazon
// pages listed in the manifest, automatically) or by ondemand.js (any page,
// only when you click the toolbar button). It reads the DOM that is already
// there and makes no network requests.
//
// source 'amazon'  reads Amazon's review markup (parser.js)
//        'schema'  reads schema.org review data (schema.js), for other sites
// openNow          open the panel straight away (the toolbar button was clicked)
//
// Panel behaviour:
//   - starts collapsed as a small pill (bottom left), so it never covers the
//     price or the Add to Cart button;
//   - expands by itself only when the reviews section scrolls into view
//     (IntersectionObserver), and only if the page has reviews to show
//     (never on "no reviews" pages);
//   - "Hide" is remembered for the rest of the browser session (see prefs.js);
//     clicking the pill expands it and turns auto-expand back on;
//   - when it opens by itself (or from the toolbar button) it sits beside the
//     reviews column, never over the product image, the price or Add to Cart
//     (see placement.js); opened by a click with no safe spot, it goes in the
//     bottom-left corner above the pill;
//   - opened by clicking the pill, it opens just above the pill (shortened to
//     stay clear of the image and buy box), or beside the reviews if even a
//     short panel there would cover them;
//   - the user can move it (panel.js); once moved, nothing here repositions
//     it on this page until they double-click its title bar;
//   - the pill is checked to be on screen and uncovered while the page loads.

import { parsePage } from './parser.js';
import { parseSchema } from './schema.js';
import { analyze } from './analyze.js';
import { mountPanel } from './panel.js';
import { createPrefs } from './prefs.js';
import { openPlacement, AVOID_SELECTORS } from './placement.js';
import { siteTheme, watchTheme, themeKey } from './theme.js';

const GIVE_UP_MS = 10000; // how long to wait for a lazily loaded reviews section
const DEBOUNCE_MS = 600;
const AUTO_EXPAND_STATUSES = new Set(['ok', 'unreadable']);

export function start(doc = document, win = window, { prefs = createPrefs(), source = 'amazon', openNow = false } = {}) {
  if (win.__fivestarsiftStarted) return null;
  win.__fivestarsiftStarted = true;
  const parse = source === 'schema' ? parseSchema : parsePage;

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
  let openedFromPill = false; // decides where the automatic position is

  // The window minus its scrollbar, so a right-hand panel doesn't cover it.
  const viewportWidth = () => {
    const widths = [win.innerWidth, doc.documentElement.clientWidth].filter((w) => w > 0);
    return widths.length ? Math.min(...widths) : 1280;
  };
  const viewport = () => ({
    width: viewportWidth(),
    height: win.innerHeight || doc.documentElement.clientHeight || 800,
  });

  // fallbackToCorner: the user asked for the panel, so open even with no safe spot.
  // A panel the user has moved is left where it is.
  function place({ fallbackToCorner = false } = {}) {
    if (panel.isMoved()) return { side: 'moved' };
    const rects = parsed ? Array.from(parsed.elements.values()).map((e) => e.getBoundingClientRect()) : [];
    const avoid = Array.from(doc.querySelectorAll(AVOID_SELECTORS.join(','))).map((e) => e.getBoundingClientRect());
    const vp = viewport();
    // Never over the header/nav, image or buy box: if no spot has the usual
    // room and the user asked for the panel, it opens shorter where there is
    // most room and scrolls inside.
    const placement = openPlacement(rects, vp.width, vp.height, { avoid, fromPill: openedFromPill, userAsked: fallbackToCorner });
    panel.setPlacement(placement);
    return placement;
  }

  // The panel's colours, font and corners follow the site (read locally from
  // computed styles; see theme.js), and are re-checked if it switches light/dark.
  let themeNow = siteTheme(doc, win);
  const panel = mountPanel(doc, {
    theme: themeNow,
    onHide: () => {
      hiddenOnThisPage = true;
      sessionHidden = true;
      prefs.setHidden(true);
    },
    onPillClick: () => {
      sessionHidden = false;
      prefs.setHidden(false);
      openedFromPill = true;
      place({ fallbackToCorner: true });
    },
    // Double-click on the title bar: back to the automatic position.
    onReset: () => place({ fallbackToCorner: true }),
  });

  function maybeAutoExpand() {
    if (autoExpanded || hiddenOnThisPage || sessionHidden !== false) return;
    if (!sectionVisible || !AUTO_EXPAND_STATUSES.has(status) || panel.isExpanded()) return;
    // Would it cover the price or Add to Cart? Then stay a pill and try again on scroll.
    openedFromPill = false;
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
    const p = parse(doc);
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

  // Make sure the pill is on screen and not under something of the page's
  // (a cookie bar, a chat button): if it is covered, lift it above that.
  function keepPillVisible() {
    panel.attach();
    const pill = panel.pill();
    if (!pill || typeof doc.elementFromPoint !== 'function') return;
    const vp = viewport();
    const r = pill.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = r.left + Math.min(20, r.width / 2);
    const y = r.top + r.height / 2;
    const top = doc.elementFromPoint(x, y);
    if (!top || top === panel.host || panel.host.contains(top)) return;
    const cover = top.getBoundingClientRect();
    // Only lift above things anchored low on the screen, and stay on screen.
    if (cover.top > vp.height / 2) {
      const lift = Math.ceil(vp.height - cover.top + 8 - 16);
      if (lift > 0 && lift < vp.height / 2) panel.setLift(panel.getLift() + lift);
    }
  }
  const PILL_CHECKS_MS = [0, 500, 1500, 3000, 6000];
  PILL_CHECKS_MS.forEach((ms) => setTimeout(keepPillVisible, ms));

  prefs.getHidden().then((hidden) => {
    if (sessionHidden === null) sessionHidden = hidden;
    maybeAutoExpand();
  });

  run();
  // The toolbar button opens it straight away, wherever there's room.
  const open = () => { run(); openedFromPill = false; place({ fallbackToCorner: true }); panel.expand(); };
  if (openNow) open();
  // ondemand.js finds a running copy here (same extension, same page) and opens it.
  win.__fivestarsiftApp = { open };
  const observer = new win.MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(run, DEBOUNCE_MS);
  });
  observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
  win.addEventListener('resize', () => {
    keepPillVisible();
    if (!panel.isExpanded()) return;
    if (panel.isMoved()) panel.keepOnScreen();
    else place({ fallbackToCorner: true });
  });
  win.addEventListener('scroll', () => { if (sectionVisible && !autoExpanded) maybeAutoExpand(); }, { passive: true });
  const recheckTheme = () => {
    const next = siteTheme(doc, win);
    if (themeKey(next) !== themeKey(themeNow)) { themeNow = next; panel.setTheme(next); }
  };
  const stopThemeWatch = watchTheme(doc, win, recheckTheme);
  // Make sure "couldn't read reviews" is shown even if the page never changes again.
  setTimeout(run, GIVE_UP_MS + 50);
  return { run, observer, panel, keepPillVisible, open, recheckTheme, stopThemeWatch, get io() { return io; } };
}
