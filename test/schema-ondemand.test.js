// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { fixtureHtml } from './helpers.js';
import { parseSchema, toFiveStar } from '../src/schema.js';
import { analyze } from '../src/analyze.js';
import { renderContent } from '../src/panel.js';
import { choosePlacement, cornerPlacement } from '../src/placement.js';
import { S } from '../src/strings.js';

window.__FIVESTARSIFT_NO_AUTOSTART__ = true;
const { onDemand } = await import('../src/ondemand.js');

const docOf = (html, url = 'https://shop.example/p/1') => new JSDOM(html, { url }).window.document;
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`;
const page = (head, body = '') => `<!doctype html><html><head>${head}</head><body>${body}</body></html>`;

describe('3. schema.org reviews on other sites', () => {
  it('JSON-LD Product with reviews (inside @graph): reads reviews, overall rating, dates; signals run', () => {
    const p = parseSchema(docOf(fixtureHtml('schema-jsonld.html')));
    expect(p.status).toBe('ok');
    expect(p.pageType).toBe('schema');
    expect(p.reviews).toHaveLength(8);
    expect(p.aggregate).toEqual({ average: 4.6, total: 214 });
    expect(p.reviews[0]).toMatchObject({ stars: 5, author: 'Rowan', date: '2025-03-02', title: 'Warm down to minus five' });
    const a = analyze(p);
    const fired = a.signals.filter((s) => s.status === 'fired').map((s) => s.id);
    expect(fired).toEqual(expect.arrayContaining(['duplicate', 'incentive']));
    // No verified-purchase data in schema.org: the panel says why that check didn't run.
    expect(a.signals.find((s) => s.id === 'unverified').reasonKey).toBe('schema');
    const body = renderContent(a, p.elements);
    expect(body.querySelector('[data-part="source"]').textContent).toBe(S.schemaSource(8));
    expect(body.textContent).not.toMatch(/Amazon shows/);
  });

  it('microdata reviews on a 1-10 scale are converted to stars and keep their page element', () => {
    const p = parseSchema(docOf(fixtureHtml('schema-microdata.html')));
    expect(p.status).toBe('ok');
    expect(p.reviews.map((r) => r.stars)).toEqual([5, 4, 2, 5, 5]);
    expect(p.aggregate.average).toBeCloseTo(4.3, 5); // 8.6 out of 10
    expect(p.elements.size).toBe(5);
    expect(p.sectionEl).toBe(p.elements.get('fss-schema-0'));
  });

  it('only an overall rating, no individual reviews: says so, analyses nothing', () => {
    const p = parseSchema(docOf(fixtureHtml('schema-aggregate-only.html')));
    expect(p.status).toBe('aggregate-only');
    const text = renderContent(analyze(p)).textContent;
    expect(text).toContain('No machine-readable reviews on this page');
    expect(text).toContain('4.3 out of 5, 1,280 ratings');
  });

  it('no schema.org reviews (visible review text, a breadcrumb, broken JSON and a fact-check ClaimReview): "No machine-readable reviews on this page"', () => {
    const p = parseSchema(docOf(fixtureHtml('schema-none.html')));
    expect(p.status).toBe('no-schema');
    expect(p.reviews).toEqual([]);
    const body = renderContent(analyze(p));
    expect(body.querySelector('[data-part="verdict"]').textContent).toBe('No machine-readable reviews on this page');
    expect(body.textContent).toContain("It doesn't guess reviews from the page's layout.");
  });

  it('reviews without dates: the burst check says so once, not again under problems', () => {
    const reviews = Array.from({ length: 5 }, (_, i) => ({ '@type': 'Review', author: { '@type': 'Person', name: `P${i}` }, reviewBody: `Review number ${i} about the earbuds and the case.`, reviewRating: { '@type': 'Rating', ratingValue: 5 } }));
    const p = parseSchema(docOf(page(ld({ '@context': 'https://schema.org', '@type': 'Product', name: 'X', aggregateRating: { '@type': 'AggregateRating', ratingValue: 4.7, reviewCount: 11754 }, review: reviews }))));
    expect(p.status).toBe('ok');
    expect(p.capabilities.datesReadable).toBe(false);
    expect(p.problems.join(' ')).not.toMatch(/dates/);
    const burst = analyze(p).signals.find((x) => x.id === 'burst');
    expect([burst.status, burst.reasonKey]).toEqual(['not-applicable', 'dates']);
  });
  it('handles untyped nested reviews, @type arrays and schema: prefixes; skips reviews without a rating', () => {
    const doc = docOf(page(ld({ '@context': 'https://schema.org', '@type': ['Product', 'Thing'], name: 'X',
      review: [
        { author: 'A', reviewRating: { ratingValue: 4 }, reviewBody: 'Untyped but clearly a review with a rating and some text.' },
        { '@type': 'schema:Review', author: 'B', reviewRating: { ratingValue: '3,5' }, reviewBody: 'Typed with a prefix and a comma decimal.' },
        { '@type': 'Review', author: 'C', reviewBody: 'No rating at all, so it cannot be used.' },
      ] })));
    const p = parseSchema(doc);
    expect(p.reviews.map((r) => r.stars)).toEqual([4, 4]);
    expect(p.problems.join(' ')).toMatch(/Skipped 1 review/);
  });

  it('maps rating scales onto 1-5 and rejects out-of-range values', () => {
    expect(toFiveStar(5)).toBe(5);
    expect(toFiveStar(1)).toBe(1);
    expect(toFiveStar(100, 100)).toBe(5);
    expect(toFiveStar(50, 100)).toBe(2.5);
    expect(toFiveStar(86, 100)).toBeCloseTo(4.3, 5);
    expect(toFiveStar(0, 10)).toBe(1);
    expect(toFiveStar(10, 10)).toBe(5);
    expect(toFiveStar(8, 5)).toBeNull();
    expect(toFiveStar('n/a')).toBeNull();
  });

  it('never executes page scripts or evals JSON-LD', () => {
    window.__pwned = false;
    const doc = docOf(page('<script type="application/ld+json">{"@type":"Review","reviewBody":"x","reviewRating":{"ratingValue":5}}</script><script>window.top.__pwned = true</script>'));
    parseSchema(doc);
    expect(window.__pwned).toBe(false);
  });
});

describe('3. toolbar button (ondemand.js)', () => {
  let win;
  const open = (html, url) => {
    const dom = new JSDOM(html, { url, pretendToBeVisual: true });
    win = dom.window;
    win.IntersectionObserver = class { observe() {} disconnect() {} };
    return win;
  };
  const shadow = () => win.document.getElementById('fivestarsift-host').shadowRoot;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('on a site with schema.org reviews: opens the panel straight away with the results', () => {
    open(fixtureHtml('schema-jsonld.html'), 'https://shop.example/sleeping-bag');
    expect(onDemand(win.document, win)).toBe('schema');
    const panel = shadow().querySelector('.panel');
    expect(panel).not.toBeNull();
    expect(panel.textContent).toMatch(/suspicious signals? found/);
  });

  it('on a site without them: "No machine-readable reviews on this page", nothing guessed', () => {
    open(fixtureHtml('schema-none.html'), 'https://shop.example/tent');
    onDemand(win.document, win);
    expect(shadow().querySelector('.panel').textContent).toContain('No machine-readable reviews on this page');
    expect(shadow().querySelector('.pill').textContent).toBe(S.pillNoSchema);
  });

  it('clicking again reuses the running copy (no second panel)', () => {
    open(fixtureHtml('schema-none.html'), 'https://shop.example/tent');
    onDemand(win.document, win);
    shadow().querySelector('.head button').click(); // Hide
    expect(shadow().querySelector('.panel')).toBeNull();
    expect(onDemand(win.document, win)).toBe('opened');
    expect(shadow().querySelector('.panel')).not.toBeNull();
    expect(win.document.querySelectorAll('#fivestarsift-host')).toHaveLength(1);
  });

  it('on an Amazon store page, uses the Amazon reader', () => {
    open(fixtureHtml('product-page-us.html'), 'https://www.amazon.sg/dp/B000000000');
    expect(onDemand(win.document, win)).toBe('amazon');
    expect(shadow().querySelector('.panel').textContent).toContain('Only 8 reviews visible, low confidence');
  });

  it('nothing runs on import: the script only acts when the background injects it after a click', async () => {
    const src = (await import('node:fs')).readFileSync('src/ondemand.js', 'utf8');
    expect(src).toMatch(/if \(typeof window !== 'undefined' && !window\.__FIVESTARSIFT_NO_AUTOSTART__\) onDemand\(\);/);
  });
});

describe('5. phone-width screens (Firefox for Android, ~380px)', () => {
  it('the panel uses the full width minus margins and stays on screen', () => {
    for (const vw of [360, 380, 412]) {
      const c = cornerPlacement(vw, 760);
      expect(c.left).toBe(16);
      expect(c.left + c.width).toBe(vw - 16);
      const p = choosePlacement([{ left: 0, right: vw, width: vw, top: 100, bottom: 300, height: 200 }], vw, { viewportHeight: 760 });
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left + p.width).toBeLessThanOrEqual(vw);
    }
  });

  it('on desktop widths it stays 300px', () => {
    expect(cornerPlacement(1280, 800).width).toBe(300);
  });
});
