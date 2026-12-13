import { describe, it, expect } from 'vitest';
import { burst, duplicate, incentive, incentivePhrase, mismatch, ratingMismatch, unverified, shortGenericSignal, shortGeneric } from '../src/signals/signals.js';
import { review } from './helpers.js';

const spread = (n, start = 0) => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.UTC(2024, 0, 1 + (start + i) * 20));
  return review({ date: d.toISOString().slice(0, 10) });
});

describe('burst', () => {
  it('fires when many reviews land within 3 days of a long span', () => {
    const rs = [...spread(8), ...['2024-03-10', '2024-03-10', '2024-03-11', '2024-03-12'].map((date) => review({ date }))];
    const r = burst.evaluate(rs);
    expect(r.status).toBe('fired');
    expect(r.flaggedIds).toHaveLength(4);
  });
  it('stays clear for evenly spread reviews', () => {
    expect(burst.evaluate(spread(12)).status).toBe('clear');
  });
  it('needs at least 10 dated reviews', () => {
    expect(burst.evaluate(spread(9)).status).toBe('not-applicable');
  });
  it('does not treat a new product as a burst', () => {
    const rs = Array.from({ length: 12 }, (_, i) => review({ date: `2024-05-${String(1 + i * 2).padStart(2, '0')}` }));
    const r = burst.evaluate(rs);
    expect(r.status).toBe('not-applicable');
    expect(r.reasonKey).toBe('span');
  });
});

describe('near-duplicate', () => {
  it('fires on reworded copies', () => {
    const a = review({ body: 'These are the best earbuds I have ever owned, the sound quality is amazing and the battery lasts all day long.' });
    const b = review({ body: 'These are the best earbuds I have ever owned, the sound quality is amazing and the battery lasts all day!' });
    const r = duplicate.evaluate([a, b, review({ body: 'Completely different text about a garden hose that kinks when cold.' })]);
    expect(r.status).toBe('fired');
    expect(r.flaggedIds.sort()).toEqual([a.id, b.id].sort());
  });
  it('ignores reviews that merely share common phrases', () => {
    const r = duplicate.evaluate([
      review({ body: 'Great product, the battery lasts about six hours and the case is small enough for a pocket.' }),
      review({ body: 'Great product, although the left bud disconnects sometimes and the tips are too big for me.' }),
    ]);
    expect(r.status).toBe('clear');
  });
});

describe('incentivised phrases', () => {
  it.each([
    'I received this product at a discount in exchange for my honest review.',
    'I got this item for free in exchange for an unbiased review.',
    'The seller sent me this to try. In return for my honest opinion, here goes.',
    'This product was provided by the manufacturer for review purposes.',
    'They offered a refund if I left a 5 star review.',
  ])('matches: %s', (t) => expect(incentivePhrase(t)).toBe(true));
  it.each([
    'This is my honest review after three months.',
    'Got it for free shipping with Prime.',
    'Returned it for a refund because it broke.',
  ])('does not match: %s', (t) => expect(incentivePhrase(t)).toBe(false));
  it('does not count disclosed Vine reviews', () => {
    const r = incentive.evaluate([review({ vine: true, body: 'I received this product for free in exchange for my honest review.' })]);
    expect(r.status).toBe('clear');
    expect(r.detail.vineCount).toBe(1);
  });
});

describe('rating vs text', () => {
  it('flags 5 stars with clearly negative text', () => {
    expect(ratingMismatch(5, 'Stopped working after a week. Terrible battery and the case broke. Very disappointed.')).toBe(true);
  });
  it('flags 1 star with glowing text', () => {
    expect(ratingMismatch(1, 'Absolutely love it, the best purchase I made this year, works perfectly and looks great.')).toBe(true);
  });
  it('accepts matching rating and text', () => {
    expect(ratingMismatch(5, 'Works great and I love the colour, very happy with it.')).toBe(false);
  });
  it('skips very short text', () => {
    expect(ratingMismatch(5, 'Bad.')).toBeNull();
  });
  it('known limitation: VADER misreads "no complaints" as negative', () => {
    // Documented in the README. This test pins the behaviour so a change is noticed.
    expect(ratingMismatch(4, 'No complaints for the price. Latency is noticeable when watching videos.')).toBe(true);
  });
  it('signal fires only above 10% of judged reviews', () => {
    const rs = [review({ body: 'Stopped working after a week. Terrible battery and the case broke. Very disappointed.' }), ...Array.from({ length: 10 }, () => review({ body: 'Works great and I love the colour, very happy with it.' }))];
    expect(mismatch.evaluate(rs).status).toBe('clear');
    expect(mismatch.evaluate(rs.slice(0, 5)).status).toBe('fired');
  });
});

describe('unverified 5-star share', () => {
  it('fires when 5-star reviews are mostly unverified and others are not', () => {
    const rs = [
      ...Array.from({ length: 4 }, () => review({ stars: 5, verified: false })),
      ...Array.from({ length: 2 }, () => review({ stars: 5, verified: true })),
      ...Array.from({ length: 4 }, () => review({ stars: 3, verified: true })),
    ];
    const r = unverified.evaluate(rs);
    expect(r.status).toBe('fired');
    expect(r.flaggedIds).toHaveLength(4);
  });
  it('stays clear when unverified share is similar across ratings', () => {
    const rs = [
      ...Array.from({ length: 3 }, () => review({ stars: 5, verified: false })),
      ...Array.from({ length: 3 }, () => review({ stars: 5, verified: true })),
      ...Array.from({ length: 2 }, () => review({ stars: 2, verified: false })),
      ...Array.from({ length: 2 }, () => review({ stars: 2, verified: true })),
    ];
    expect(unverified.evaluate(rs).status).toBe('clear');
  });
  it('excludes Vine reviews and needs 5 five-star reviews', () => {
    const rs = Array.from({ length: 6 }, () => review({ stars: 5, verified: false, vine: true }));
    expect(unverified.evaluate(rs).status).toBe('not-applicable');
  });
  it('is skipped when badges are unreadable', () => {
    expect(unverified.evaluate([], { capabilities: { verifiedReadable: false } }).reasonKey).toBe('badges');
  });
});

describe('short generic', () => {
  it.each(['Great product, love it, highly recommend!', 'Works as described, would buy again.', 'Perfect.', 'Excellent quality, very happy with this purchase.'])('generic: %s', (t) => expect(shortGeneric(t)).toBe(true));
  it.each(['Strap broke at the buckle after two weeks.', 'Great, but the zipper sticks in cold weather and the hood is small.'])('specific: %s', (t) => expect(shortGeneric(t)).toBe(false));
  it('fires only when at least a quarter of reviews are like that', () => {
    const generic = () => review({ body: 'Great product, love it!' });
    expect(shortGenericSignal.evaluate([generic(), generic(), review(), review(), review(), review(), review(), review()]).status).toBe('fired');
    expect(shortGenericSignal.evaluate([generic(), review(), review(), review(), review(), review()]).status).toBe('clear');
  });
});
