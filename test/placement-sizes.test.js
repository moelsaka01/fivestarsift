// Where the redesigned (taller) panel opens on an Amazon product page at
// 1920x1080 and 1366x768: never over the site header/nav, the product image,
// the price or the buy box; shortened (scrolling inside) when there isn't room.
import { describe, it, expect } from 'vitest';
import {
  openPlacement, cornerPlacement, AVOID_SELECTORS, MIN_HEIGHT, MIN_USABLE_HEIGHT, GAP, PANEL_BOTTOM,
} from '../src/placement.js';

// Full content height of the panel, 300px wide, measured in Chrome at 1920x1080:
// the largest common case (a product page with 8 reviews, two checks that
// couldn't run and a Vine note) and the worst case seen (one review, not in
// English, six checks that couldn't run). The pre-compaction panel was 755px.
const PANEL_H = { common: 621, worst: 678, before: 755 };

// Browser viewports (window minus tabs, address bar and taskbar; scrollbar 17px).
const SCREENS = {
  '1920x1080 window': { vw: 1903, vh: 960 },
  '1920x1080 full screen': { vw: 1903, vh: 1080 },
  '1366x768 window': { vw: 1349, vh: 641 },
  '1366x768 full screen': { vw: 1349, vh: 768 },
};

const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
const intersects = (a, b) => a.left < b.right && a.left + a.width > b.left && a.top < b.bottom && a.top + a.height > b.top;

// An Amazon product page scrolled to the top, scaled to the window width
// (layout as on amazon.ae: header and category bar, image block with
// thumbnails on the left, title and price in the middle, buy box on the right).
function productTop(vw) {
  const imageRight = 22 + Math.round(vw * 0.4);
  const buyLeft = vw - 20 - Math.max(244, Math.round(vw * 0.2));
  const avoid = {
    navbar: rect(0, 0, vw, 99),
    subnav: rect(0, 99, vw, 139),
    image: rect(22, 185, imageRight, 185 + Math.min(620, Math.round(vw * 0.33))),
    price: rect(imageRight + 20, 320, buyLeft - 20, 380),
    apex: rect(imageRight + 20, 310, buyLeft - 20, 420),
    buyBox: rect(buyLeft, 185, vw - 20, 825),
    addToCart: rect(buyLeft + 14, 560, vw - 34, 596),
  };
  // Reviews are far below the fold.
  const reviews = [rect(Math.round(vw * 0.33), 2400, vw - 40, 2560), rect(Math.round(vw * 0.33), 2580, vw - 40, 2740)];
  return { avoid, reviews };
}

// The same page scrolled to the reviews: header, image and buy box are off screen.
function productReviews(vw) {
  const avoid = { navbar: rect(0, -2300, vw, -2201), image: rect(22, -2115, 22 + Math.round(vw * 0.4), -1495), buyBox: rect(vw - 400, -2115, vw - 20, -1475) };
  const left = Math.round(vw * 0.33);
  const reviews = [rect(left, 60, vw - 40, 220), rect(left, 240, vw - 40, 420), rect(left, 440, vw - 40, 600)];
  return { avoid, reviews };
}

// The panel as drawn: anchored above the pill, as tall as its content up to maxHeight.
const panelRect = (p, vh, contentH) => {
  const height = Math.min(contentH, p.maxHeight);
  return { left: p.left, width: p.width, top: vh - p.bottom - height, height };
};

describe('the header and navigation are on the avoid list', () => {
  it('Amazon\'s header, category bar, image, price and buy box', () => {
    for (const sel of ['#navbar-main', '#nav-subnav', '#nav-progressive-subnav', '#imageBlock', '#corePrice_feature_div', '#desktop_buybox']) {
      expect(AVOID_SELECTORS).toContain(sel);
    }
  });
});

describe.each(Object.entries(SCREENS))('%s', (name, { vw, vh }) => {
  describe.each([['common', PANEL_H.common], ['worst', PANEL_H.worst], ['before', PANEL_H.before]])('panel %s (%ipx of content)', (_, H) => {
    it('pill clicked at the top of a product page: covers nothing it must avoid, and stays on screen', () => {
      const { avoid, reviews } = productTop(vw);
      const p = openPlacement(reviews, vw, vh, { avoid: Object.values(avoid), fromPill: true, userAsked: true });
      expect(p.side).not.toBe('blocked');
      const r = panelRect(p, vh, H);
      for (const [what, a] of Object.entries(avoid)) expect(intersects(r, a), `${p.side} panel covers ${what}`).toBe(false);
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.left + r.width).toBeLessThanOrEqual(vw);
      expect(r.top).toBeGreaterThanOrEqual(avoid.subnav.bottom);
      expect(p.maxHeight).toBeGreaterThanOrEqual(MIN_USABLE_HEIGHT);
    });

    it('opening by itself at the top: covers nothing, or stays a pill', () => {
      const { avoid, reviews } = productTop(vw);
      const p = openPlacement(reviews, vw, vh, { avoid: Object.values(avoid) });
      if (p.side === 'blocked') return;
      const r = panelRect(p, vh, H);
      for (const [what, a] of Object.entries(avoid)) expect(intersects(r, a), `covers ${what}`).toBe(false);
      expect(p.maxHeight).toBeGreaterThanOrEqual(MIN_HEIGHT);
    });

    it('scrolled to the reviews: beside them, not over them', () => {
      const { avoid, reviews } = productReviews(vw);
      const p = openPlacement(reviews, vw, vh, { avoid: Object.values(avoid), fromPill: true, userAsked: true });
      const r = panelRect(p, vh, H);
      for (const rv of reviews) expect(intersects(r, rv)).toBe(false);
      expect(p.maxHeight).toBe(Math.floor(vh * 0.7));
    });
  });
});

describe('the regression: what used to happen at 1920x1080', () => {
  const { vw, vh } = SCREENS['1920x1080 window'];
  const { avoid, reviews } = productTop(vw);

  it('the old fallback (the plain corner, 70% of the window) covers the image with the new panel', () => {
    const r = panelRect(cornerPlacement(vw, vh), vh, PANEL_H.common);
    expect(intersects(r, avoid.image)).toBe(true);
  });

  it('now: the gap between the image and the buy box, shortened below the price, scrolling inside', () => {
    const p = openPlacement(reviews, vw, vh, { avoid: Object.values(avoid), fromPill: true, userAsked: true });
    expect(p.side).toBe('between');
    expect(p.left).toBeGreaterThanOrEqual(avoid.image.right);
    expect(p.left + p.width).toBeLessThanOrEqual(avoid.buyBox.left);
    expect(vh - p.bottom - p.maxHeight).toBeGreaterThanOrEqual(avoid.apex.bottom);
    expect(p.maxHeight).toBeLessThan(PANEL_H.common);
  });

  it('scrolled to the reviews, the whole common-case panel fits without scrolling', () => {
    const { avoid: a2, reviews: r2 } = productReviews(vw);
    const p = openPlacement(r2, vw, vh, { avoid: Object.values(a2) });
    expect(p.maxHeight).toBeGreaterThanOrEqual(PANEL_H.common);
  });
});

describe('when there is little room', () => {
  const vw = 1349; const vh = 641;
  it('nothing has 200px free: the roomiest spot, capped to what is free, covering nothing', () => {
    // A tall image on the left and a buy box on the right, leaving 150px free
    // above the pill in the middle.
    const avoid = [rect(0, 0, 700, vh), rect(1000, 0, vw, vh), rect(700, 0, 1000, vh - PANEL_BOTTOM - 150 - GAP)];
    expect(openPlacement([], vw, vh, { avoid }).side).toBe('blocked'); // opening by itself: stays a pill
    const p = openPlacement([], vw, vh, { avoid, fromPill: true, userAsked: true });
    expect(p.maxHeight).toBe(150);
    expect(p.fitsWithoutCovering).toBe(true);
    for (const a of avoid) expect(intersects(panelRect(p, vh, PANEL_H.common), a)).toBe(false);
  });

  it('the left is blocked but the bottom-right corner is free: uses the bottom-right corner', () => {
    const avoid = [rect(0, 0, vw - 340, vh)];
    const p = openPlacement([], vw, vh, { avoid, fromPill: true, userAsked: true });
    expect(p.side).toBe('between');
    expect(p.left + p.width).toBeLessThanOrEqual(vw - GAP);
    const corner = openPlacement([], vw, vh, { avoid: [rect(0, 0, vw - 340, vh), rect(vw - 320, 0, vw - 300, 100)], fromPill: true, userAsked: true });
    expect(['between', 'corner-right']).toContain(corner.side);
    expect(intersects(panelRect(corner, vh, PANEL_H.common), avoid[0])).toBe(false);
  });

  it('only a window with no 96px free anywhere makes it overlap, and it says so', () => {
    const avoid = [rect(0, 0, vw, vh - 100)];
    const p = openPlacement([], vw, vh, { avoid, fromPill: true, userAsked: true });
    expect(p.maxHeight).toBe(MIN_USABLE_HEIGHT);
    expect(p.fitsWithoutCovering).toBe(false);
  });
});
