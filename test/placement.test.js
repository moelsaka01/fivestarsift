import { describe, it, expect } from 'vitest';
import { choosePlacement, cornerPlacement, overlapsHorizontally, GAP, AVOID_SELECTORS } from '../src/placement.js';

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

// The panel's full rectangle on screen (it is anchored to the bottom).
const panelRect = (p, vh) => ({ left: p.left, right: p.left + p.width, bottom: vh - p.bottom, top: vh - p.bottom - p.maxHeight });
const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe('never covers the buy box or the product image', () => {
  const VH900 = 900;
  // Product page scrolled to the top, 1900x930 window like the live test:
  // image block on the left, buy box on the right, reviews far below.
  const W = 1900; const H = 930;
  const image = rect(30, 760, 140, 560);       // #imageBlock: y 140-700
  const buyBox = rect(1560, 1880, 140, 520);   // #desktop_buybox
  const reviewsBelow = [rect(640, 1880, 2400), rect(640, 1880, 2560)];

  it('opened near the top of a product page: clears both the image and the buy box', () => {
    const p = choosePlacement(reviewsBelow, W, { viewportHeight: H, avoid: [image, buyBox] });
    expect(p.side).not.toBe('blocked');
    expect(intersects(panelRect(p, H), image)).toBe(false);
    expect(intersects(panelRect(p, H), buyBox)).toBe(false);
    expect(p.side).toBe('between'); // only ~160px below the image, so it uses the gap between image and buy box
    expect(p.maxHeight).toBeGreaterThanOrEqual(200);
  });

  it('prefers the bottom-left corner, shortened, when there is room below the image', () => {
    const shortImage = rect(30, 760, 140, 360); // ends at y 500
    const p = choosePlacement(reviewsBelow, W, { viewportHeight: H, avoid: [shortImage, buyBox] });
    expect(['left', 'corner']).toContain(p.side);
    expect(intersects(panelRect(p, H), shortImage)).toBe(false);
  });

  it('shortens the panel to fit below the buy box rather than cover it', () => {
    const box = rect(1180, 1420, 20, 400);
    const p = choosePlacement(allReviews, 1440, { viewportHeight: VH900, avoid: [box] });
    expect(p.side).toBe('right');
    expect(intersects(panelRect(p, VH900), box)).toBe(false);
  });

  it('things scrolled off screen do not block anything', () => {
    const scrolledAway = rect(1180, 1420, -500, 300);
    const p = choosePlacement(allReviews, 1440, { viewportHeight: VH900, avoid: [scrolledAway] });
    expect(p.side).toBe('right');
    expect(p.maxHeight).toBe(Math.floor(VH900 * 0.7));
  });

  it('returns "blocked" (stay a pill) when every position would cover something', () => {
    const wide = rect(0, 1440, 500, 300);
    expect(choosePlacement(productReviews, 1440, { viewportHeight: VH900, avoid: [wide] }).side).toBe('blocked');
    expect(choosePlacement([], 1440, { viewportHeight: VH900, avoid: [wide] }).side).toBe('blocked');
  });

  it('every placement sits above the pill (bottom 56px), so the pill stays visible', () => {
    for (const p of [choosePlacement(productReviews, 1440, VH), choosePlacement([], 1024, VH), cornerPlacement(1024, 900)]) {
      expect(p.bottom).toBe(56);
    }
  });
});

describe('avoid list', () => {
  it('includes the product image and the buy box', () => {
    for (const sel of ['#imgTagWrapperId', '#main-image-container', '#imageBlock', '#desktop_buybox', '#add-to-cart-button', '#corePrice_feature_div']) {
      expect(AVOID_SELECTORS).toContain(sel);
    }
  });
});
