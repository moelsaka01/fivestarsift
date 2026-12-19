// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fixtureHtml } from './helpers.js';
import { createPrefs, HIDDEN_KEY } from '../src/prefs.js';
import { handleHiddenMessage, hiddenMessage } from '../src/messages.js';

window.__FIVESTARSIFT_NO_AUTOSTART__ = true;
const { start } = await import('../src/content.js');

function bodyOf(html) {
  return html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
}

// Minimal IntersectionObserver stand-in: tests decide when the section is visible.
class FakeIO {
  static instances = [];
  constructor(cb) { this.cb = cb; this.targets = []; FakeIO.instances.push(this); }
  observe(t) { this.targets.push(t); }
  disconnect() { this.targets = []; }
  fire(isIntersecting) { this.cb(this.targets.map((target) => ({ target, isIntersecting }))); }
}
const lastIO = () => FakeIO.instances[FakeIO.instances.length - 1];

// In-memory stand-in for chrome.storage.session shared across "pages".
function fakeSessionArea() {
  const data = {};
  return { data, get: async (k) => ({ [k]: data[k] }), set: async (o) => Object.assign(data, o) };
}
// The content script's channel to the background, wired to the real background
// handler, as our own content script in the top frame of tab 1.
const OWN_ID = 'fivestarsift@extension';
function backgroundChannel(area, sent = []) {
  return (message) => {
    sent.push(message);
    const reply = handleHiddenMessage(message, { id: OWN_ID, tab: { id: 1 }, frameId: 0 }, OWN_ID, area);
    return reply || Promise.resolve(undefined);
  };
}

const shadow = () => document.getElementById('fivestarsift-host').shadowRoot;
const pill = () => shadow().querySelector('.pill');
const panelEl = () => shadow().querySelector('.panel');

function loadPage(name) {
  document.body.innerHTML = bodyOf(fixtureHtml(name));
}

beforeEach(() => {
  vi.useFakeTimers();
  delete window.__fivestarsiftStarted;
  document.body.innerHTML = '';
  FakeIO.instances = [];
  window.IntersectionObserver = FakeIO;
});
afterEach(() => vi.useRealTimers());

describe('1. never covers the buy box: starts collapsed, expands only when reviews are in view', () => {
  it('starts as the pill on a product page, with the result in the pill label', async () => {
    loadPage('product-page-us.html');
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    expect(panelEl()).toBeNull();
    expect(pill().textContent).toBe('FiveStarSift · no signals, low confidence');
    app.observer.disconnect();
  });

  it('expands automatically when the reviews section scrolls into view', async () => {
    loadPage('product-page-us.html');
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    expect(lastIO().targets[0].id).toBe('reviewsMedley');
    lastIO().fire(false);
    expect(panelEl()).toBeNull();
    lastIO().fire(true);
    expect(panelEl()).not.toBeNull();
    expect(panelEl().textContent).toContain('Only 8 reviews visible, low confidence');
    app.observer.disconnect();
  });

  it('expands on a pill click', async () => {
    loadPage('product-page-us.html');
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    pill().click();
    expect(panelEl()).not.toBeNull();
    app.observer.disconnect();
  });

  it('never auto-expands on a no-reviews page', async () => {
    loadPage('product-no-reviews.html');
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    expect(pill().textContent).toBe('FiveStarSift · no reviews');
    FakeIO.instances.forEach((io) => io.fire(true));
    await vi.advanceTimersByTimeAsync(11000);
    expect(panelEl()).toBeNull();
    app.observer.disconnect();
  });

  it('waits for a lazily loaded reviews section, still collapsed', async () => {
    const app = start(document, window, { prefs: createPrefs(null) });
    expect(pill().textContent).toBe('FiveStarSift');
    const wrap = document.createElement('div');
    wrap.innerHTML = bodyOf(fixtureHtml('product-page-us.html'));
    document.body.append(wrap);
    await vi.advanceTimersByTimeAsync(700);
    expect(panelEl()).toBeNull();
    lastIO().fire(true);
    expect(panelEl().textContent).toContain('Only 8 reviews visible, low confidence');
    app.observer.disconnect();
  });

  it('a page with no reviews section shows "couldn\'t read reviews" in the pill after the timeout, without expanding', async () => {
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(10100);
    expect(panelEl()).toBeNull();
    expect(pill().textContent).toBe("FiveStarSift · couldn't read reviews");
    expect(pill().className).toContain('warn');
    pill().click();
    expect(panelEl().textContent).toContain("Couldn't read reviews on this page");
    app.observer.disconnect();
  });

  it('an unreadable reviews section still auto-expands to show the failure', async () => {
    loadPage('layout-changed-hooks-renamed.html');
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    lastIO().fire(true);
    expect(panelEl().textContent).toContain("Couldn't read reviews on this page");
    app.observer.disconnect();
  });

  it('stays a pill while expanding would cover the buy box, and opens once it scrolls away', async () => {
    loadPage('product-page-us.html');
    const box = (left, right, top, height) => ({ left, right, top, bottom: top + height, width: right - left, height, x: left, y: top });
    let buyBoxTop = 500; // on screen, low enough that no panel fits below it
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      // Pretend the buy box spans the whole width (worst case: a narrow window).
      if (this.id === 'desktop_buybox' || this.id === 'add-to-cart-button') return box(0, 1280, buyBoxTop, 300);
      if (this.matches('[data-hook="review"]')) return box(490, 1240, 600, 100);
      return box(0, 0, 0, 0);
    });
    window.innerWidth = 1280; window.innerHeight = 900;
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    lastIO().fire(true);
    expect(panelEl()).toBeNull();
    buyBoxTop = -400; // scrolled up out of view
    window.dispatchEvent(new Event('scroll'));
    expect(panelEl()).not.toBeNull();
    spy.mockRestore();
    app.observer.disconnect();
  });

  it('opened by a click near the top of a product page, it avoids the product image', async () => {
    loadPage('product-page-us.html');
    const box = (left, right, top, height) => ({ left, right, top, bottom: top + height, width: right - left, height, x: left, y: top });
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      if (this.id === 'imageBlock') return box(30, 760, 140, 560);
      if (this.id === 'desktop_buybox') return box(1560, 1880, 140, 520);
      if (this.matches('[data-hook="review"]')) return box(640, 1880, 2400, 100);
      return box(0, 0, 0, 0);
    });
    window.innerWidth = 1900; window.innerHeight = 930;
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    pill().click();
    const p = panelEl();
    const left = parseInt(p.style.left, 10); const width = parseInt(p.style.width, 10);
    const bottom = 930 - parseInt(p.style.bottom, 10); const top = bottom - parseInt(p.style.maxHeight, 10);
    const clear = (r) => left >= r.right || left + width <= r.left || top >= r.bottom || bottom <= r.top;
    expect(clear({ left: 30, right: 760, top: 140, bottom: 700 })).toBe(true); // image block
    expect(clear({ left: 1560, right: 1880, top: 140, bottom: 660 })).toBe(true); // buy box
    expect(p.getAttribute('data-side')).toBe('between');
    spy.mockRestore();
    app.observer.disconnect();
  });

  it('opened by a click with no safe spot, it goes in the bottom-left corner above the pill', async () => {
    loadPage('product-page-us.html');
    const box = (left, right, top, height) => ({ left, right, top, bottom: top + height, width: right - left, height, x: left, y: top });
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      if (this.id === 'imageBlock') return box(0, 1280, 100, 700); // covers almost the whole window
      return box(0, 0, 0, 0);
    });
    window.innerWidth = 1280; window.innerHeight = 900;
    const app = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    lastIO().fire(true);
    expect(panelEl()).toBeNull(); // would not open by itself
    pill().click();
    expect(panelEl().getAttribute('data-side')).toBe('corner');
    expect(panelEl().style.left).toBe('16px');
    expect(panelEl().style.bottom).toBe('56px'); // above the pill
    expect(pill()).not.toBeNull(); // the pill stays visible under it
    spy.mockRestore();
    app.observer.disconnect();
  });

  it('starts only once per page', () => {
    const a = start(document, window, { prefs: createPrefs(null) });
    expect(start(document, window, { prefs: createPrefs(null) })).toBeNull();
    a.observer.disconnect();
  });
});

describe('Hide is remembered for the rest of the session', () => {
  it('after Hide, the next page stays collapsed even when reviews scroll into view', async () => {
    const area = fakeSessionArea();
    const sent = [];
    loadPage('product-page-us.html');
    let app = start(document, window, { prefs: createPrefs(backgroundChannel(area, sent)) });
    await vi.advanceTimersByTimeAsync(0);
    lastIO().fire(true);
    shadow().querySelector('.head button').click(); // Hide
    await vi.advanceTimersByTimeAsync(0);
    expect(area.data[HIDDEN_KEY]).toBe(true);
    lastIO().fire(true);
    expect(panelEl()).toBeNull();
    app.observer.disconnect();

    // "Next page": fresh content script, same session storage.
    delete window.__fivestarsiftStarted;
    document.body.innerHTML = '';
    loadPage('all-reviews-suspicious.html');
    app = start(document, window, { prefs: createPrefs(backgroundChannel(area, sent)) });
    await vi.advanceTimersByTimeAsync(0);
    lastIO().fire(true);
    expect(panelEl()).toBeNull();
    expect(pill().textContent).toBe('FiveStarSift · 6 signals');

    // Clicking the pill opens it and turns auto-expand back on.
    pill().click();
    await vi.advanceTimersByTimeAsync(0);
    expect(panelEl()).not.toBeNull();
    expect(area.data[HIDDEN_KEY]).toBe(false);
    app.observer.disconnect();
    // Only the one message, in its two forms, was ever sent.
    expect(sent.length).toBeGreaterThan(2);
    sent.forEach((m) => expect([hiddenMessage(), hiddenMessage(true), hiddenMessage(false)]).toContainEqual(m));
  });

  it('falls back to page memory if the background can\'t be reached or its storage throws', async () => {
    const unreachable = createPrefs(async () => { throw new Error('Could not establish connection. Receiving end does not exist.'); });
    expect(await unreachable.getHidden()).toBe(false);
    await unreachable.setHidden(true);
    expect(await unreachable.getHidden()).toBe(true);
    const broken = { get: async () => { throw new Error('no access'); }, set: async () => { throw new Error('no access'); } };
    const prefs = createPrefs(backgroundChannel(broken));
    expect(await prefs.getHidden()).toBe(false);
    await prefs.setHidden(true);
    expect(await prefs.getHidden()).toBe(true);
  });
});

describe('2. the pill is on screen at load', () => {
  it('is mounted at once, before any reviews are found, attached outside <body>', () => {
    const app = start(document, window, { prefs: createPrefs(null) });
    const host = document.getElementById('fivestarsift-host');
    expect(host.parentElement).toBe(document.documentElement);
    expect(host.tagName.toLowerCase()).toBe('fivestarsift-root');
    expect(pill()).not.toBeNull();
    expect(shadow().querySelector('style').textContent).toMatch(/\.pill \{ position: fixed; left: 16px; bottom: 16px; z-index: 2147483647;/);
    app.observer.disconnect();
  });

  it('survives the page replacing <body> content (re-attached)', async () => {
    const app = start(document, window, { prefs: createPrefs(null) });
    document.getElementById('fivestarsift-host').remove();
    await vi.advanceTimersByTimeAsync(600);
    expect(document.getElementById('fivestarsift-host')).not.toBeNull();
    app.observer.disconnect();
  });

  it('moves up if something of the page covers it at the bottom (e.g. a cookie bar)', () => {
    const app = start(document, window, { prefs: createPrefs(null) });
    window.innerWidth = 1900; window.innerHeight = 930;
    const bar = document.createElement('div');
    document.body.append(bar);
    const box = (left, right, top, height) => ({ left, right, top, bottom: top + height, width: right - left, height, x: left, y: top });
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      if (this === bar) return box(0, 1900, 850, 80); // fixed bar along the bottom
      if (this.classList && this.classList.contains('pill')) return box(16, 200, 882, 32);
      return box(0, 0, 0, 0);
    });
    document.elementFromPoint = () => bar;
    app.keepPillVisible();
    expect(pill().style.bottom).toBe(`${16 + (930 - 850 + 8 - 16)}px`); // 88px: just above the bar
    delete document.elementFromPoint;
    spy.mockRestore();
    app.observer.disconnect();
  });

  it('manifest injects at document_end, not document_idle, so the pill appears as soon as the page is parsed', async () => {
    const { readFileSync } = await import('node:fs');
    const m = JSON.parse(readFileSync(`${process.cwd()}/extension/manifest.json`, 'utf8'));
    expect(m.content_scripts.every((c) => c.run_at === 'document_end')).toBe(true);
  });
});

