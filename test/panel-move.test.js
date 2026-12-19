// @vitest-environment jsdom
// Moving the panel: drag by the title bar (pointer events), arrow keys,
// double-click to reset, kept inside the window, and no automatic
// repositioning once the user has moved it. Also: opening from the pill puts
// the panel next to the pill.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fixtureHtml } from './helpers.js';
import { mountPanel, MOVE_STEP, MOVE_STEP_BIG, DRAG_THRESHOLD } from '../src/panel.js';
import { clampPosition, pillPlacement } from '../src/placement.js';
import { createPrefs } from '../src/prefs.js';
import { S } from '../src/strings.js';

window.__FIVESTARSIFT_NO_AUTOSTART__ = true;
const { start } = await import('../src/content.js');

// The window is 1280 x 800; its vertical scrollbar takes 17px, so the visible
// area (documentElement.clientWidth) is 1263 wide.
const VW = 1280; const VH = 800; const SCROLLBAR = 17;
const PANEL_H = 400; const PANEL_W = 300;
const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

// jsdom does no layout: lay the panel out from its inline style, as a browser would.
function panelRect(node) {
  const width = parseFloat(node.style.width) || PANEL_W;
  const left = parseFloat(node.style.left);
  const top = node.style.top && node.style.top !== 'auto'
    ? parseFloat(node.style.top)
    : window.innerHeight - parseFloat(node.style.bottom || '56') - PANEL_H;
  return box(Number.isNaN(left) ? 16 : left, top, width, PANEL_H);
}
let reviewBox = null; // set per test: where the page's reviews are
let spy;
function setWindow(width, height, scrollbar = SCROLLBAR) {
  window.innerWidth = width; window.innerHeight = height;
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => width - scrollbar });
  Object.defineProperty(document.documentElement, 'clientHeight', { configurable: true, get: () => height });
}

// Each test starts its own panel or content script in this one window; on a
// real page only one ever runs. So each test removes the window listeners it
// added, or an earlier test's copy would react to this test's resize events.
let added = [];
const realAdd = window.addEventListener.bind(window);
beforeEach(() => {
  added = [];
  window.addEventListener = (type, fn, opts) => { added.push([type, fn, opts]); realAdd(type, fn, opts); };
});
afterEach(() => {
  for (const [type, fn, opts] of added) window.removeEventListener(type, fn, opts);
  delete window.addEventListener;
});

beforeEach(() => {
  vi.useFakeTimers();
  delete window.__fivestarsiftStarted;
  document.getElementById('fivestarsift-host')?.remove();
  document.body.innerHTML = '';
  setWindow(VW, VH);
  reviewBox = null;
  spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (this.classList && this.classList.contains('panel')) return panelRect(this);
    if (reviewBox && this.matches('[data-hook="review"]')) return reviewBox;
    return box(0, 0, 0, 0);
  });
});
afterEach(() => { spy.mockRestore(); vi.useRealTimers(); });

const shadow = () => document.getElementById('fivestarsift-host').shadowRoot;
const panelEl = () => shadow().querySelector('.panel');
const head = () => shadow().querySelector('.head');
const hideButton = () => shadow().querySelector('.head button');
const pill = () => shadow().querySelector('.pill');
const pos = () => { const r = panelEl().getBoundingClientRect(); return { left: r.left, top: r.top }; };

// jsdom has no PointerEvent: a MouseEvent with the pointer fields added.
function pointer(target, type, x, y, { id = 1, button = 0, isPrimary = true, pointerType = 'mouse' } = {}) {
  const e = new MouseEvent(type, { bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y, button });
  Object.defineProperties(e, { pointerId: { value: id }, isPrimary: { value: isPrimary }, pointerType: { value: pointerType } });
  target.dispatchEvent(e);
  return e;
}
function drag(from, dx, dy, opts) {
  pointer(from, 'pointerdown', 500, 400, opts);
  pointer(from, 'pointermove', 500 + dx / 2, 400 + dy / 2, opts);
  const move = pointer(from, 'pointermove', 500 + dx, 400 + dy, opts);
  pointer(from, 'pointerup', 500 + dx, 400 + dy, opts);
  return move;
}
function key(target, k, shiftKey = false) {
  const e = new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, composed: true, cancelable: true });
  target.dispatchEvent(e);
  return e;
}

// A panel placed on the right of the reviews, as the automatic placement does.
const RIGHT = { side: 'right', left: 900, width: PANEL_W, maxHeight: PANEL_H, bottom: 56 };
function openPanel(opts = {}) {
  const p = mountPanel(document, opts);
  p.update({ status: 'looking' });
  p.setPlacement(RIGHT);
  p.expand();
  return p;
}

describe('pure helpers', () => {
  it('clampPosition keeps the whole panel inside the visible area', () => {
    expect(clampPosition({ left: 100, top: 50, width: 300, height: 400 }, 1263, 800)).toEqual({ left: 100, top: 50 });
    expect(clampPosition({ left: 5000, top: 5000, width: 300, height: 400 }, 1263, 800)).toEqual({ left: 963, top: 400 });
    expect(clampPosition({ left: -80, top: -10, width: 300, height: 400 }, 1263, 800)).toEqual({ left: 0, top: 0 });
    // Wider than the area (a phone): pinned to the left edge, never negative.
    expect(clampPosition({ left: 40, top: 0, width: 400, height: 100 }, 380, 700)).toEqual({ left: 0, top: 0 });
  });

  it('pillPlacement is the corner just above the pill, shortened to clear the image', () => {
    const p = pillPlacement(1440, 900, { avoid: [] });
    expect(p).toMatchObject({ side: 'corner', left: 16, bottom: 56 });
    const image = box(0, 100, 700, 300); // bottom 400: the panel must start below it
    const q = pillPlacement(1440, 900, { avoid: [image] });
    expect(q.side).toBe('corner');
    expect(900 - 56 - q.maxHeight).toBeGreaterThanOrEqual(400);
    expect(pillPlacement(1440, 900, { avoid: [box(0, 100, 700, 700)] }).side).toBe('blocked');
  });
});

describe('the title bar', () => {
  it('is focusable, explains how to move the panel, and shows a grab cursor', () => {
    openPanel();
    expect(head().getAttribute('tabindex')).toBe('0');
    expect(head().getAttribute('role')).toBe('group');
    expect(head().getAttribute('aria-label')).toBe(S.moveHint);
    expect(S.moveHint).toMatch(/drag/i);
    expect(S.moveHint).toMatch(/arrow keys/i);
    expect(S.moveHint).toMatch(/Shift/);
    expect(S.moveHint).toMatch(/double-click/i);
    const css = shadow().querySelector('style').textContent;
    expect(css).toMatch(/\.head \{[^}]*cursor: grab; touch-action: none;/);
    expect(css).toMatch(/\.panel\.dragging \.head \{ cursor: grabbing; \}/);
  });
});

describe('dragging', () => {
  it('moves the panel by the distance dragged, and marks it as moved', () => {
    const p = openPanel();
    expect(pos()).toEqual({ left: 900, top: 344 });
    const move = drag(head(), -100, -60);
    expect(pos()).toEqual({ left: 800, top: 284 });
    expect(move.defaultPrevented).toBe(true);
    expect(p.isMoved()).toBe(true);
    expect(panelEl().getAttribute('data-side')).toBe('moved');
    expect(panelEl().style.bottom).toBe('auto');
    expect(panelEl().classList.contains('dragging')).toBe(false); // released
  });

  it('shows the grabbing state only while dragging', () => {
    openPanel();
    pointer(head(), 'pointerdown', 500, 400);
    pointer(head(), 'pointermove', 520, 400);
    expect(panelEl().classList.contains('dragging')).toBe(true);
    pointer(head(), 'pointerup', 520, 400);
    expect(panelEl().classList.contains('dragging')).toBe(false);
  });

  it('is clamped to the window while dragging, and never covers the scrollbar', () => {
    openPanel();
    pointer(head(), 'pointerdown', 950, 360);
    pointer(head(), 'pointermove', 4000, 4000);
    expect(pos()).toEqual({ left: VW - SCROLLBAR - PANEL_W, top: VH - PANEL_H }); // 963, not 980
    pointer(head(), 'pointermove', -4000, -4000);
    expect(pos()).toEqual({ left: 0, top: 0 });
    pointer(head(), 'pointermove', 951, 361); // back near the start: follows the pointer again
    expect(pos()).toEqual({ left: 901, top: 345 });
    pointer(head(), 'pointerup', 951, 361);
  });

  it('works with touch and pen as well as a mouse', () => {
    openPanel();
    drag(head(), -50, 0, { pointerType: 'touch', id: 7 });
    expect(pos().left).toBe(850);
    drag(head(), 0, -40, { pointerType: 'pen', id: 9 });
    expect(pos()).toEqual({ left: 850, top: 304 });
  });

  it('the Hide button and the panel content never start a drag', () => {
    const p = openPanel();
    drag(hideButton(), -100, -100);
    expect(p.isMoved()).toBe(false);
    drag(panelEl().querySelector('.body'), -100, -100);
    expect(p.isMoved()).toBe(false);
    expect(pos()).toEqual({ left: 900, top: 344 });
  });

  it('ignores the right mouse button, a second finger, and other pointers mid-drag', () => {
    const p = openPanel();
    drag(head(), -100, 0, { button: 2 });
    drag(head(), -100, 0, { isPrimary: false, pointerType: 'touch' });
    expect(p.isMoved()).toBe(false);
    pointer(head(), 'pointerdown', 500, 400, { id: 1 });
    pointer(head(), 'pointermove', 300, 300, { id: 2 }); // a different pointer
    expect(p.isMoved()).toBe(false);
    pointer(head(), 'pointerup', 500, 400, { id: 1 });
  });

  it(`a press that moves less than ${DRAG_THRESHOLD}px is a click, not a drag`, () => {
    const p = openPanel();
    drag(head(), 2, 0);
    expect(p.isMoved()).toBe(false);
    expect(pos()).toEqual({ left: 900, top: 344 });
  });

  it('a drag continues across a redraw (the page\'s reviews changed mid-drag)', () => {
    const p = openPanel();
    pointer(head(), 'pointerdown', 500, 400);
    pointer(head(), 'pointermove', 450, 400);
    p.update({ status: 'looking' }); // replaces the panel element
    pointer(document.body, 'pointermove', 400, 380); // pointer now over the page
    expect(pos()).toEqual({ left: 800, top: 324 });
    pointer(document.body, 'pointerup', 400, 380);
    expect(panelEl().classList.contains('dragging')).toBe(false);
  });
});

describe('keyboard', () => {
  it(`arrow keys move it ${MOVE_STEP}px, Shift+arrow ${MOVE_STEP_BIG}px, and the page doesn't scroll`, () => {
    const p = openPanel();
    head().focus();
    expect(key(head(), 'ArrowRight').defaultPrevented).toBe(true);
    expect(pos()).toEqual({ left: 910, top: 344 });
    key(head(), 'ArrowDown', true);
    expect(pos()).toEqual({ left: 910, top: 394 });
    key(head(), 'ArrowLeft', true);
    key(head(), 'ArrowUp');
    expect(pos()).toEqual({ left: 860, top: 384 });
    expect(p.isMoved()).toBe(true);
    expect(shadow().activeElement).toBe(head()); // focus stays on the title bar
  });

  it('is clamped too', () => {
    openPanel();
    for (let i = 0; i < 30; i += 1) key(head(), 'ArrowRight', true);
    expect(pos().left).toBe(VW - SCROLLBAR - PANEL_W);
    for (let i = 0; i < 30; i += 1) key(head(), 'ArrowDown', true);
    expect(pos().top).toBe(VH - PANEL_H);
  });

  it('other keys, and arrows on the Hide button, do nothing', () => {
    const p = openPanel();
    expect(key(head(), 'a').defaultPrevented).toBe(false);
    key(hideButton(), 'ArrowLeft');
    expect(p.isMoved()).toBe(false);
  });

  it('keeps focus on the title bar when the panel is redrawn', () => {
    const p = openPanel();
    head().focus();
    key(head(), 'ArrowLeft');
    p.update({ status: 'looking' });
    expect(shadow().activeElement).toBe(head());
    expect(pos()).toEqual({ left: 890, top: 344 });
  });
});

describe('reset', () => {
  it('double-clicking the title bar puts it back and asks for the automatic position', () => {
    const onReset = vi.fn();
    const p = openPanel({ onReset });
    drag(head(), -300, -200);
    head().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }));
    expect(p.isMoved()).toBe(false);
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(panelEl().getAttribute('data-side')).toBe('right');
    expect(panelEl().style.left).toBe('900px');
    expect(panelEl().style.bottom).toBe('56px');
    expect(panelEl().style.top).toBe('');
  });

  it('double-clicking the Hide button, or an unmoved panel, does not reset', () => {
    const onReset = vi.fn();
    const p = openPanel({ onReset });
    head().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }));
    expect(onReset).not.toHaveBeenCalled();
    drag(head(), -100, 0);
    hideButton().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }));
    expect(onReset).not.toHaveBeenCalled();
    expect(p.isMoved()).toBe(true);
  });
});

describe('window resize', () => {
  it('pulls a moved panel back inside a smaller window', () => {
    const p = openPanel();
    drag(head(), 4000, 4000);
    expect(pos()).toEqual({ left: 963, top: 400 });
    setWindow(1000, 600);
    p.keepOnScreen();
    expect(pos()).toEqual({ left: 1000 - SCROLLBAR - PANEL_W, top: 200 });
  });
});

// The whole content script on a page, with the reviews to the right of centre
// (as on the portal page), so the automatic position is on the right.
function bodyOf(html) { return html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>')); }
class FakeIO {
  static last = null;
  constructor(cb) { this.cb = cb; this.targets = []; FakeIO.last = this; }
  observe(t) { this.targets.push(t); }
  disconnect() { this.targets = []; }
  fire(v) { this.cb(this.targets.map((target) => ({ target, isIntersecting: v }))); }
}
async function startOn(name) {
  document.body.innerHTML = bodyOf(fixtureHtml(name));
  window.IntersectionObserver = FakeIO;
  reviewBox = box(300, 200, 600, 120); // reviews column 300-900: more room on the right
  setWindow(1440, VH);
  const app = start(document, window, { prefs: createPrefs(null) });
  await vi.advanceTimersByTimeAsync(0);
  return app;
}

describe('in the content script', () => {
  it('opened by itself, it sits beside the reviews; opened from the pill, next to the pill', async () => {
    const app = await startOn('all-reviews-clean.html');
    FakeIO.last.fire(true);
    expect(panelEl().getAttribute('data-side')).toBe('right');
    pill().click(); // close (this page only)
    pill().click(); // open again from the pill
    expect(panelEl().getAttribute('data-side')).toBe('corner');
    expect(panelEl().style.left).toBe('16px');
    expect(panelEl().style.bottom).toBe('56px'); // directly above the pill
    app.observer.disconnect();
  });

  it('opened from the pill on first click, it is next to the pill, not across the screen', async () => {
    const app = await startOn('all-reviews-clean.html');
    pill().click();
    expect(panelEl().getAttribute('data-side')).toBe('corner');
    expect(panelEl().style.left).toBe('16px');
    app.observer.disconnect();
  });

  it('without a move, a resize repositions it (control for the next test)', async () => {
    const app = await startOn('all-reviews-clean.html');
    FakeIO.last.fire(true);
    expect(panelEl().style.left).toBe('916px');
    reviewBox = box(200, 200, 600, 120);
    window.dispatchEvent(new Event('resize'));
    expect(panelEl().style.left).toBe('816px');
    app.observer.disconnect();
  });

  it('once dragged, nothing repositions it on that page: resize, re-reading, scroll, toolbar button', async () => {
    const app = await startOn('all-reviews-clean.html');
    FakeIO.last.fire(true);
    drag(head(), -400, -100);
    const moved = pos();
    expect(moved).toEqual({ left: 516, top: 244 });
    reviewBox = box(200, 200, 600, 120); // the automatic position would now change
    window.dispatchEvent(new Event('resize'));
    expect(pos()).toEqual(moved);
    // The page's reviews change and are read again.
    document.body.insertAdjacentHTML('beforeend', '<p>more content</p>');
    await vi.advanceTimersByTimeAsync(1000);
    app.run();
    expect(pos()).toEqual(moved);
    window.dispatchEvent(new Event('scroll'));
    FakeIO.last.fire(true);
    app.open(); // toolbar button
    expect(pos()).toEqual(moved);
    // Closed and reopened from the pill: still where the user put it.
    pill().click(); pill().click();
    expect(pos()).toEqual(moved);
    expect(panelEl().getAttribute('data-side')).toBe('moved');
    app.observer.disconnect();
  });

  it('double-click resets to the automatic position, and automatic placement resumes', async () => {
    const app = await startOn('all-reviews-clean.html');
    FakeIO.last.fire(true);
    drag(head(), -400, -100);
    head().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }));
    expect(panelEl().getAttribute('data-side')).toBe('right');
    expect(panelEl().style.left).toBe('916px');
    reviewBox = box(200, 200, 600, 120);
    window.dispatchEvent(new Event('resize'));
    expect(panelEl().style.left).toBe('816px');
    app.observer.disconnect();
  });

  it('a moved panel is kept inside the window when it is resized', async () => {
    const app = await startOn('all-reviews-clean.html');
    FakeIO.last.fire(true);
    drag(head(), 4000, 0);
    expect(pos().left).toBe(1440 - SCROLLBAR - PANEL_W);
    setWindow(1100, VH);
    window.dispatchEvent(new Event('resize'));
    expect(pos().left).toBe(1100 - SCROLLBAR - PANEL_W);
    app.observer.disconnect();
  });

  it('the position is never stored: a new page starts at the automatic position', async () => {
    const sent = [];
    const prefs = createPrefs((m) => { sent.push(m); return Promise.resolve({ hidden: false }); });
    document.body.innerHTML = bodyOf(fixtureHtml('all-reviews-clean.html'));
    window.IntersectionObserver = FakeIO;
    reviewBox = box(300, 200, 600, 120);
    setWindow(1440, VH);
    const app = start(document, window, { prefs });
    await vi.advanceTimersByTimeAsync(0);
    FakeIO.last.fire(true);
    drag(head(), -400, -100);
    key(head(), 'ArrowLeft');
    head().dispatchEvent(new MouseEvent('dblclick', { bubbles: true, composed: true }));
    // Only the existing Hide question was ever sent; moving sent nothing.
    expect(sent.every((m) => Object.keys(m).every((k) => k === 'type' || k === 'hidden'))).toBe(true);
    expect(sent).toHaveLength(1);
    app.observer.disconnect();
    // "Next page": a fresh content script.
    delete window.__fivestarsiftStarted;
    document.getElementById('fivestarsift-host').remove();
    const next = start(document, window, { prefs: createPrefs(null) });
    await vi.advanceTimersByTimeAsync(0);
    FakeIO.last.fire(true);
    expect(panelEl().getAttribute('data-side')).toBe('right');
    next.observer.disconnect();
  });
});
