import { describe, it, expect } from 'vitest';
import { choosePlacement, overlapsHorizontally, GAP } from '../src/placement.js';

const VH = { viewportHeight: 900 };

const rect = (left, right, top = 100, height = 120) => ({ left, right, width: right - left, top, bottom: top + height, height });
// Amazon product page at 1440px: star breakdown column ~ 40-470, reviews column ~ 490-1400.
const productReviews = [rect(490, 1400, 100), rect(490, 1400, 240), rect(490, 1400, 380)];
// All-reviews page at 1440px: reviews in the middle, space on both sides.
const allReviews = [rect(320, 1100, 100), rect(320, 1100, 260)];

describe('2. panel sits beside the reviews column, not over review text', () => {
  it('product page: uses the gap to the left of the reviews (the star-breakdown column)', () => {
    const p = choosePlacement(productReviews, 1440);
    expect(p.side).toBe('left');
    expect(p.width).toBeLessThanOrEqual(300);
    productReviews.forEach((r) => expect(overlapsHorizontally(p, r)).toBe(false));
    expect(p.left).toBeGreaterThanOrEqual(GAP);
  });

  it('uses the right-hand gap when it is the wider one', () => {
    const p = choosePlacement(allReviews, 1440);
    expect(p.side).toBe('right');
    allReviews.forEach((r) => expect(overlapsHorizontally(p, r)).toBe(false));
    expect(p.left + p.width).toBeLessThanOrEqual(1440 - GAP);
  });

  it('shrinks to fit a gap narrower than 300px but at least 240px', () => {
    const p = choosePlacement([rect(290, 1400)], 1440);
    expect(p.side).toBe('left');
    expect(p.width).toBe(290 - 2 * GAP);
    expect(overlapsHorizontally(p, rect(290, 1400))).toBe(false);
  });

  it('narrow window with no gap: bottom-left corner, never wider than 300px', () => {
    const p = choosePlacement([rect(20, 1000)], 1024);
    expect(p.side).toBe('corner');
    expect(p.left).toBe(GAP);
    expect(p.width).toBe(300);
  });

  it('no review rectangles (nothing rendered yet): corner', () => {
    expect(choosePlacement([], 1280).side).toBe('corner');
    expect(choosePlacement([{ left: 0, right: 0, width: 0, height: 0 }], 1280).side).toBe('corner');
  });
});

describe('1. never covers the buy box', () => {
  // Product page, top: buy box in the right column, Add to Cart at y 380-420.
  const buyBox = rect(1180, 1420, 20, 400);
  const addToCart = rect(1195, 1405, 380, 40);

  it('rejects the right-hand gap if the buy box is in view there', () => {
    const p = choosePlacement(allReviews, 1440, { ...VH, avoid: [buyBox, addToCart] });
    expect(p.side).toBe('left');
    expect(overlapsHorizontally(p, buyBox)).toBe(false);
  });

  it('a buy box scrolled out of the panel\'s area does not block anything', () => {
    const scrolledAway = rect(1180, 1420, -500, 300);
    expect(choosePlacement(allReviews, 1440, { ...VH, avoid: [scrolledAway] }).side).toBe('right');
  });

  it('returns "blocked" (stay a pill) when every position would cover it', () => {
    const wide = rect(0, 1440, 500, 300);
    expect(choosePlacement(productReviews, 1440, { ...VH, avoid: [wide] }).side).toBe('blocked');
    expect(choosePlacement([], 1440, { ...VH, avoid: [wide] }).side).toBe('blocked');
  });
});
