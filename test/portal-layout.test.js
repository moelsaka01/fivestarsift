// @vitest-environment jsdom
// The newer "See more reviews" layout at /portal/customer-reviews/ (amazon.ae,
// December 2026). Its reviews are marked with data-testid="arp-review-*"
// instead of data-hook, and the star rating is only in an aria-label.
//
// The fixture is redacted from a real saved page by scripts/redact-portal-page.mjs:
// no reviewer names, profile links or original review ids, and the review
// titles and text are invented (only the markup, stars and dates are real).
import { describe, it, expect } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.js';
import { parsePage, SELECTORS } from '../src/parser.js';
import { analyze } from '../src/analyze.js';
import { renderContent } from '../src/panel.js';
import { AVOID_SELECTORS } from '../src/placement.js';

const PORTAL_URL = 'https://www.amazon.ae/portal/customer-reviews/B0C1GPZXN4/ref=cm_cr_dp_d_show_all_top?_encoding=UTF8&ie=UTF8&reviewerType=all_reviews';
const HTML = readFileSync(join(ROOT, 'test', 'fixtures', 'redacted', 'portal-reviews-ae.html'), 'utf8');
const docOf = (html, url = PORTAL_URL) => new JSDOM(html, { url }).window.document;
const parse = (html, url) => parsePage(docOf(html, url));

const STARS = [5, 5, 1, 5, 4, 5, 5, 5, 3, 4];

describe('portal "See more reviews" layout (redacted amazon.ae page)', () => {
  const p = parse(HTML);

  it('reads all 10 reviews, each with its stars and text', () => {
    expect(p.status).toBe('ok');
    expect(p.reason).toBeNull();
    expect(p.pageType).toBe('all-reviews');
    expect(p.reviews).toHaveLength(10);
    expect(p.reviews.map((r) => r.stars)).toEqual(STARS);
    p.reviews.forEach((r) => {
      expect(r.hasBodyEl).toBe(true);
      expect(r.body.length).toBeGreaterThan(5);
      expect(r.title.length).toBeGreaterThan(1);
    });
    expect(p.reviews[0].title).toBe('Charges everything in the house');
    expect(p.reviews[2].body).toMatch(/^Charger stopped working after eight months/);
    expect(p.problems).toEqual([]);
  });

  it('reads dates, Verified Purchase badges and language', () => {
    expect(p.reviews.map((r) => r.date)).toEqual([
      '2026-10-11', '2026-08-24', '2026-10-18', '2026-10-02', '2024-04-16',
      '2026-10-02', '2026-09-01', '2026-09-05', '2026-10-07', '2026-05-19',
    ]);
    expect(p.reviews.every((r) => r.verified)).toBe(true);
    expect(p.reviews.every((r) => r.english === true)).toBe(true);
    expect(p.capabilities).toEqual({ datesReadable: true, verifiedReadable: true });
  });

  it("reads Amazon's average, total and star breakdown", () => {
    expect(p.histogram).toEqual({ average: 4.2, total: 2194, percents: { 1: 15, 2: 1, 3: 4, 4: 11, 5: 69 } });
  });

  it('the panel shows a result, not "couldn\'t read"', () => {
    const state = analyze(p);
    expect(state.status).toBe('ok');
    expect(state.rating.baseline).toBe(4.2);
    const text = renderContent(state, p.elements).textContent;
    expect(text).not.toMatch(/couldn.t read/i);
    expect(text).toContain('Amazon shows 4.2');
  });

  it('is found by its own list marker even without the portal URL', () => {
    const q = parse(HTML, 'https://www.amazon.ae/some/other/page');
    expect(q.status).toBe('ok');
    expect(q.reviews).toHaveLength(10);
  });

  it('the fixture carries no reviewer names, profile links or real review ids', () => {
    expect(HTML).not.toMatch(/href=|\/gp\/profile\/|amzn1\.account|Review by/i);
    expect(HTML).not.toMatch(/data-testid="arp-review-author"|arp-review-avatar/);
    expect(HTML.match(/id="arp-review-(R\w+)"/g)).toEqual(STARS.map((_, i) => `id="arp-review-RPORTAL${String(i + 1).padStart(2, '0')}"`));
    expect(p.reviews.every((r) => r.author === '')).toBe(true);
  });

  it('the panel keeps clear of the portal page\'s product image and buy box', () => {
    expect(AVOID_SELECTORS).toContain('[data-testid="arp-buybox"]');
    expect(AVOID_SELECTORS).toContain('[data-testid="arp-product-image-link"]');
  });
});

describe('product and /product-reviews/ markup keeps priority', () => {
  it('in every selector list, the data-hook selectors come before the portal ones', () => {
    for (const [key, list] of Object.entries(SELECTORS)) {
      const hook = list.findIndex((s) => s.includes('data-hook') || s.startsWith('#'));
      const portal = list.findIndex((s) => s.includes('data-testid'));
      if (hook >= 0 && portal >= 0) expect(hook, key).toBeLessThan(portal);
    }
  });
});

// Layouts that still can't be read must say so, never show a rating.
describe('portal layout changes still fail visibly', () => {
  const unreadable = (html) => {
    const q = parse(html);
    expect(q.reviews).toEqual([]);
    expect(analyze(q).status).not.toBe('ok');
    return q;
  };

  it('star labels renamed: "could not read the star rating or text of 10 of 10 reviews"', () => {
    const q = unreadable(HTML.replaceAll('data-testid="arp-review-stars"', 'data-testid="arp-review-score"'));
    expect(q.status).toBe('unreadable');
    expect(q.reason).toBe('Could not read the star rating or text of 10 of 10 reviews.');
  });

  it('star label wording changed (no "out of 5" and no star class)', () => {
    const q = unreadable(HTML.replace(/aria-label="\d\.\d out of 5 stars"/g, 'aria-label="rated"').replace(/a-star-small-\d/g, 'a-star-small'));
    expect(q.status).toBe('unreadable');
  });

  it('review text block renamed', () => {
    const q = unreadable(HTML.replaceAll('data-testid="arp-review-body"', 'data-testid="arp-review-content"'));
    expect(q.status).toBe('unreadable');
    expect(q.reason).toMatch(/10 of 10 reviews/);
  });

  it('3 of 10 reviews unreadable is too many: fails rather than reading 7', () => {
    let n = 0;
    const q = unreadable(HTML.replace(/data-testid="arp-review-stars"/g, (m) => (++n <= 3 ? 'data-testid="x"' : m)));
    expect(q.reason).toBe('Could not read the star rating or text of 3 of 10 reviews.');
  });

  it('1 of 10 unreadable: reads 9 and says one was skipped', () => {
    const q = parse(HTML.replace('data-testid="arp-review-stars"', 'data-testid="x"'));
    expect(q.status).toBe('ok');
    expect(q.reviews).toHaveLength(9);
    expect(q.problems).toContain('Skipped 1 review(s) whose rating or text could not be read.');
  });

  it('review items renamed: the list is found but nothing in it can be read', () => {
    const q = unreadable(HTML.replaceAll('data-testid="arp-review"', 'data-testid="arp-card"').replaceAll('customer_review-', 'card-'));
    expect(q.status).toBe('unreadable');
    expect(q.reason).toBe('Found the reviews section, but no reviews inside it could be read.');
  });

  it('every marker renamed: no reviews section found', () => {
    const q = unreadable(HTML.replaceAll('arp-', 'zzz-').replaceAll('customer_review-', 'card-').replaceAll('customerReviews', 'zzz'));
    expect(q.status).toBe('not-found');
  });
});
