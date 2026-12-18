// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fixtureHtml } from './helpers.js';
import { createPrefs, HIDDEN_KEY } from '../src/prefs.js';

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
    let buyBoxTop = 300; // on screen
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
      // Pretend the buy box spans the whole width (worst case: a narrow window).
      if (this.id === 'buybox' || this.id === 'add-to-cart-button') return box(0, 1280, buyBoxTop, 200);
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

  it('starts only once per page', () => {
    const a = start(document, window, { prefs: createPrefs(null) });
    expect(start(document, window, { prefs: createPrefs(null) })).toBeNull();
    a.observer.disconnect();
  });
});

describe('Hide is remembered for the rest of the session', () => {
  it('after Hide, the next page stays collapsed even when reviews scroll into view', async () => {
    const area = fakeSessionArea();
    loadPage('product-page-us.html');
    let app = start(document, window, { prefs: createPrefs(area) });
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
    app = start(document, window, { prefs: createPrefs(area) });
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
  });

  it('falls back to page memory if session storage throws', async () => {
    const broken = { get: async () => { throw new Error('no access'); }, set: async () => { throw new Error('no access'); } };
    const prefs = createPrefs(broken);
    expect(await prefs.getHidden()).toBe(false);
    await prefs.setHidden(true);
    expect(await prefs.getHidden()).toBe(true);
  });
});
