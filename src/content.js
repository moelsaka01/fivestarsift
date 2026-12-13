// Content script entry. Runs only on the Amazon product and all-reviews URLs
// listed in manifest.json, i.e. pages the user opened. It reads the DOM that
// is already there, makes no network requests and stores nothing.

import { parsePage } from './parser.js';
import { analyze } from './analyze.js';
import { mountPanel } from './panel.js';

const GIVE_UP_MS = 10000; // how long to wait for a lazily loaded reviews section
const DEBOUNCE_MS = 600;

export function start(doc = document, win = window) {
  if (win.__fivestarsiftStarted) return null;
  win.__fivestarsiftStarted = true;

  const panel = mountPanel(doc);
  const startedAt = Date.now();
  let lastSignature = null;
  let timer = null;

  function run() {
    const parsed = parsePage(doc);
    const waiting = parsed.status === 'not-found' && Date.now() - startedAt < GIVE_UP_MS;
    const signature = waiting ? 'waiting' : `${parsed.status}|${parsed.reviews.map((r) => r.id).join(',')}|${parsed.histogram ? parsed.histogram.average : ''}`;
    if (signature === lastSignature) return;
    lastSignature = signature;
    if (waiting) {
      panel.update({ status: 'looking' });
      return;
    }
    panel.update(analyze(parsed), parsed.elements);
  }

  run();
  const observer = new win.MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(run, DEBOUNCE_MS);
  });
  observer.observe(doc.body || doc.documentElement, { childList: true, subtree: true });
  // Make sure "not found" is shown even if the page never changes again.
  setTimeout(run, GIVE_UP_MS + 50);
  return { run, observer, panel };
}

if (typeof window !== 'undefined' && !window.__FIVESTARSIFT_NO_AUTOSTART__) start();
