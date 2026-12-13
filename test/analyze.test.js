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
    expect(a.rating.value).toBeLessThan(a.histogram.average);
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
