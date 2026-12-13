// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fixtureHtml } from './helpers.js';

window.__FIVESTARSIFT_NO_AUTOSTART__ = true;
const { start } = await import('../src/content.js');

function bodyOf(html) {
  return html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
}

describe('content script lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    delete window.__fivestarsiftStarted;
    document.body.innerHTML = '';
  });
  afterEach(() => vi.useRealTimers());

  const shadowText = () => document.getElementById('fivestarsift-host').shadowRoot.textContent;

  it('waits for a lazily loaded reviews section, then analyses it', async () => {
    const app = start(document, window);
    expect(shadowText()).toContain('Looking for reviews');
    const wrap = document.createElement('div');
    wrap.innerHTML = bodyOf(fixtureHtml('product-page-us.html'));
    document.body.append(wrap);
    await vi.advanceTimersByTimeAsync(700);
    expect(shadowText()).toContain('Only 8 reviews visible, low confidence');
    app.observer.disconnect();
  });

  it('shows "couldn\'t read reviews" if nothing appears within the timeout', async () => {
    const app = start(document, window);
    await vi.advanceTimersByTimeAsync(10100);
    expect(shadowText()).toContain("Couldn't read reviews on this page");
    app.observer.disconnect();
  });

  it('starts only once per page', () => {
    const a = start(document, window);
    expect(start(document, window)).toBeNull();
    a.observer.disconnect();
  });
});
