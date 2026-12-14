import { describe, it, expect } from 'vitest';
import { analyze, adjustedRating, confidenceFor } from '../src/analyze.js';
import { parsePage } from '../src/parser.js';
import { loadFixture, review } from './helpers.js';

describe('adjusted rating', () => {
  it('equals Amazon\'s average when no signal fires', () => {
    const a = analyze(parsePage(loadFixture('all-reviews-clean.html')));
    expect(a.signals.every((s) => s.status !== 'fired')).toBe(true);
    expect(a.rating.value).toBe(4.2);
  });
  it('goes down when flagged reviews are 5-star', () => {
    const a = analyze(parsePage(loadFixture('all-reviews-suspicious.html')));
    // Only the two near-duplicates and the incentive review are discounted, so
    // the move is small (about -0.05 here) and can round back to Amazon's value.
    expect(a.rating.weightedVisibleAverage).toBeLessThan(a.rating.visibleAverage);
    expect(a.rating.value).toBeLessThanOrEqual(a.histogram.average);
  });
  it('moves less when fewer reviews are visible', () => {
    const fired = (ids) => [{ status: 'fired', weight: 0.9, flaggedIds: ids }];
    const mk = (n) => {
      const rs = Array.from({ length: n }, (_, i) => review({ stars: i % 2 ? 5 : 3 }));
      return adjustedRating(rs, fired(rs.filter((r) => r.stars === 5).map((r) => r.id)), { average: 4 });
    };
    expect(4 - mk(4).value).toBeLessThan(4 - mk(40).value);
  });
  it('falls back to the visible average without a star breakdown', () => {
    const r = adjustedRating([review({ stars: 4 }), review({ stars: 2 })], [], null);
    expect(r.value).toBe(3);
    expect(r.baselineSource).toBe('visible');
  });
  it('stays within 1..5', () => {
    const rs = [review({ stars: 1 }), review({ stars: 5 })];
    const r = adjustedRating(rs, [{ status: 'fired', weight: 1, flaggedIds: [rs[1].id] }], { average: 1.1 });
    expect(r.value).toBeGreaterThanOrEqual(1);
  });
});

describe('"changed" flag (rating shown only if it moves by 0.1 or more)', () => {
  it('is false when nothing lowers the rating', () => {
    expect(adjustedRating([review({ stars: 5 }), review({ stars: 3 })], [], { average: 4.3 }).changed).toBe(false);
  });
  it('is false for a move that rounds to the same tenth', () => {
    const rs = Array.from({ length: 20 }, (_, i) => review({ stars: i % 4 ? 4 : 5 }));
    const r = adjustedRating(rs, [{ status: 'fired', weight: 0.6, flaggedIds: [rs[0].id] }], { average: 4.3 });
    expect(r.value).toBe(4.3);
    expect(r.changed).toBe(false);
  });
  it('is true when the rounded value differs by 0.1 or more', () => {
    const rs = Array.from({ length: 20 }, (_, i) => review({ stars: i < 10 ? 5 : 2 }));
    const r = adjustedRating(rs, [{ status: 'fired', weight: 0.6, flaggedIds: rs.slice(0, 10).map((x) => x.id) }], { average: 4.3 });
    expect(Math.abs(r.value - 4.3)).toBeGreaterThanOrEqual(0.1);
    expect(r.changed).toBe(true);
  });
});

describe('confidence', () => {
  it('is low under 20 visible reviews', () => {
    expect(confidenceFor(8)).toBe('low');
    expect(confidenceFor(20)).toBe('medium');
    expect(confidenceFor(50)).toBe('higher');
  });
});

describe('non-ok pages produce no rating', () => {
  it.each(['layout-changed-hooks-renamed.html', 'layout-changed-no-review-items.html', 'layout-changed-section-renamed.html', 'product-no-reviews.html'])('%s', (f) => {
    const a = analyze(parsePage(loadFixture(f)));
    expect(a.rating).toBeUndefined();
    expect(a.signals).toBeUndefined();
  });
});

describe('only near-duplicate and incentive signals change the rating', () => {
  it('weights: duplicate and incentive > 0, the other four are information only', async () => {
    const { CONFIG } = await import('../src/signals/config.js');
    expect(CONFIG.duplicate.weight).toBeGreaterThan(0);
    expect(CONFIG.incentive.weight).toBeGreaterThan(0);
    for (const k of ['burst', 'mismatch', 'unverified', 'shortGeneric']) expect(CONFIG[k].weight, k).toBe(0);
  });
  it('a page where only information-only signals fire keeps Amazon\'s average', () => {
    const generic = () => review({ stars: 5, verified: false, body: 'Great product, love it!' });
    const rs = [generic(), generic(), generic(), generic(), generic(), review({ stars: 2, body: 'The strap frayed within a month and the buckle scratches the desk.' }), review({ stars: 3, body: 'Average battery, about two days, and the screen is hard to read outdoors.' }), review({ stars: 2, body: 'Arrived with a dead pixel; the seller replaced it after a week of emails.' })];
    const a = analyze({ status: 'ok', pageType: 'product', reviews: rs, histogram: { average: 4.1 }, problems: [], capabilities: { datesReadable: true, verifiedReadable: true } });
    const fired = a.signals.filter((s) => s.status === 'fired').map((s) => s.id);
    expect(fired).toEqual(expect.arrayContaining(['unverified', 'shortGeneric']));
    expect(fired).not.toContain('duplicate');
    expect(fired).not.toContain('incentive');
    expect(a.rating.value).toBe(4.1);
  });
});
