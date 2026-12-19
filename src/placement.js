// Decides where the expanded panel goes so it doesn't cover review text, the
// product image or the buy box. Pure function: give it the reviews' bounding
// rectangles, the rectangles to avoid and the viewport size; it returns a
// horizontal position, a width and a maximum height for a fixed panel that is
// anchored to the bottom of the window, just above the pill.
//
//   left    the gap to the LEFT of the reviews column (on Amazon product pages
//           that is the star-breakdown column, which has no review text)
//   right   the gap to the RIGHT of the reviews column
//   corner  bottom-left corner, above the pill (no gap beside the reviews),
//           shortened to fit below the product image if need be
//   between the widest free gap between the areas to avoid, e.g. between the
//           product image and the buy box when the page is scrolled to the top
//   corner-right  bottom-right corner, when nothing on the left fits
//   blocked every position would overlap something in opts.avoid
//
// A position is only used if the panel, shortened if need be (down to
// MIN_HEIGHT), stays clear of every visible rectangle in opts.avoid. When the
// user asked for the panel (pill click, reset) and no position has MIN_HEIGHT
// free, openPlacement uses the position with the most free height and caps
// the panel to it (it scrolls inside) rather than covering anything.

// Areas the panel must never cover: the site header and navigation, the
// product image, the price and Add to Cart.
export const AVOID_SELECTORS = [
  // site header and navigation, including the category bar
  '#navbar-main', '#navbar', '#nav-belt', '#nav-main', '#nav-subnav', '#nav-progressive-subnav',
  // product image
  '#imageBlock', '#main-image-container', '#imgTagWrapperId',
  // price and buy box
  '#desktop_buybox', '#buybox', '#corePrice_feature_div', '#corePriceDisplay_desktop_feature_div', '#apex_desktop',
  '#addToCart', '#add-to-cart-button', '#buy-now-button',
  // "See more reviews" pages at /portal/customer-reviews/: product image and buy box
  '[data-testid="arp-product-image-link"]', '[data-testid="arp-buybox"]',
];

export const PANEL_WIDTH = 300;
export const MIN_WIDTH = 240;
export const MIN_HEIGHT = 200;
// When the user asked for the panel and no spot has MIN_HEIGHT free: never
// shorter than this (the title bar plus a few lines, scrolling inside). Only a
// window too small to have this much free anywhere makes the panel overlap,
// and then by as little as possible.
export const MIN_USABLE_HEIGHT = 96;
export const GAP = 16;
// The pill sits 16px from the bottom and is about 32px tall; the panel sits above it.
export const PANEL_BOTTOM = 56;

export function overlapsHorizontally(placement, rect) {
  return placement.left < rect.right && placement.left + placement.width > rect.left;
}

// How tall the panel can be at this horizontal position without covering any
// visible avoid-rectangle (0 if an avoid-rectangle reaches down to its bottom).
function freeHeight(candidate, avoid, vh, bottom) {
  const panelBottom = vh - bottom;
  let top = Math.max(GAP, panelBottom - vh * 0.7);
  for (const r of avoid) {
    if (!overlapsHorizontally(candidate, r)) continue;
    if (r.bottom <= top || r.top >= panelBottom) continue; // above or below the panel's band
    top = r.bottom + GAP;
  }
  return Math.max(0, Math.floor(panelBottom - top));
}

// Null if not even MIN_HEIGHT fits.
function fitHeight(candidate, avoid, vh, bottom) {
  const h = freeHeight(candidate, avoid, vh, bottom);
  return h >= MIN_HEIGHT ? h : null;
}

const visible = (avoid, vh) => (avoid || []).filter((r) => r && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh);

// Horizontal stretches of the window that no visible avoid-rectangle touches,
// at least minWidth wide (plus a gap either side), widest first.
function freeGaps(avoid, viewportWidth, minWidth) {
  const spans = avoid.map((r) => [Math.max(0, r.left), Math.min(viewportWidth, r.right)]).sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let x = 0;
  for (const [l, r] of spans) {
    if (l > x) gaps.push({ left: x, right: l });
    x = Math.max(x, r);
  }
  if (x < viewportWidth) gaps.push({ left: x, right: viewportWidth });
  return gaps.filter((g) => g.right - g.left - 2 * GAP >= minWidth).sort((a, b) => (b.right - b.left) - (a.right - a.left));
}

// Phone-width screens (Firefox for Android): the panel uses the full width.
export const PHONE_MAX_WIDTH = 500;
const defaultWidth = (vw) => (vw < PHONE_MAX_WIDTH ? vw - 2 * GAP : PANEL_WIDTH);

export function cornerPlacement(viewportWidth, viewportHeight, opts = {}) {
  return {
    side: 'corner',
    left: GAP,
    width: Math.max(160, Math.min(opts.width || defaultWidth(viewportWidth), viewportWidth - 2 * GAP)),
    maxHeight: Math.floor(viewportHeight * 0.7),
    bottom: opts.bottom || PANEL_BOTTOM,
  };
}

// Opened from the pill: the bottom-left corner, just above the pill, shortened
// to stay clear of the image and buy box. 'blocked' if even MIN_HEIGHT would
// cover one of them (the caller then uses choosePlacement instead).
export function pillPlacement(viewportWidth, viewportHeight, opts = {}) {
  const corner = cornerPlacement(viewportWidth, viewportHeight, opts);
  const maxHeight = fitHeight(corner, visible(opts.avoid, viewportHeight), viewportHeight, corner.bottom);
  return maxHeight == null ? { ...corner, side: 'blocked' } : { ...corner, maxHeight };
}

// A panel the user moved: keep all of it inside the visible area (the window
// minus its scrollbars), so it can't be dragged off screen or over a scrollbar.
export function clampPosition({ left, top, width, height }, areaWidth, areaHeight) {
  const clamp = (v, max) => Math.round(Math.min(Math.max(0, v), Math.max(0, max)));
  return { left: clamp(left, areaWidth - width), top: clamp(top, areaHeight - height) };
}

// Every position worth trying, best first. A gap between avoid-rectangles
// only needs the bottom `minHeight` of the panel's band to be free: things
// higher up (the site header, the price) just make the panel shorter there.
function candidatesFor(reviewRects, viewportWidth, opts, minHeight = MIN_HEIGHT) {
  const width = opts.width || defaultWidth(viewportWidth);
  const min = opts.minWidth || MIN_WIDTH;
  const vh = opts.viewportHeight || 800;
  const bottom = opts.bottom || PANEL_BOTTOM;
  const avoid = visible(opts.avoid, vh);
  const rects = (reviewRects || []).filter((r) => r && r.width > 0 && r.height > 0);

  const candidates = [];
  if (rects.length) {
    const colLeft = Math.min(...rects.map((r) => r.left));
    const colRight = Math.max(...rects.map((r) => r.right));
    const leftSpace = colLeft - 2 * GAP;
    const rightSpace = viewportWidth - colRight - 2 * GAP;
    const left = leftSpace >= min ? { side: 'left', left: colLeft - GAP - Math.min(width, leftSpace), width: Math.min(width, leftSpace) } : null;
    const right = rightSpace >= min ? { side: 'right', left: colRight + GAP, width: Math.min(width, rightSpace) } : null;
    candidates.push(...(leftSpace >= rightSpace ? [left, right] : [right, left]));
  }
  const corner = cornerPlacement(viewportWidth, vh, { width, bottom });
  candidates.push(corner);
  const panelBottom = vh - bottom;
  const low = avoid.filter((r) => r.bottom > panelBottom - minHeight && r.top < panelBottom);
  candidates.push(...freeGaps(low, viewportWidth, min).map((g) => ({ side: 'between', left: g.left + GAP, width: Math.min(width, g.right - g.left - 2 * GAP) })));
  if (viewportWidth >= PHONE_MAX_WIDTH) candidates.push({ side: 'corner-right', left: viewportWidth - GAP - corner.width, width: corner.width });
  return { candidates: candidates.filter(Boolean), avoid, vh, bottom };
}

export function choosePlacement(reviewRects, viewportWidth, opts = {}) {
  const { candidates, avoid, vh, bottom } = candidatesFor(reviewRects, viewportWidth, opts);
  for (const c of candidates) {
    const maxHeight = fitHeight(c, avoid, vh, bottom);
    if (maxHeight != null) return { ...c, maxHeight, bottom };
  }
  return { side: 'blocked', left: GAP, width: 0, maxHeight: 0, bottom };
}

// The position with the most free height, capped to that height (never below
// MIN_USABLE_HEIGHT). For when the user asked for the panel and nothing fits.
export function roomiestPlacement(reviewRects, viewportWidth, opts = {}) {
  const { candidates, avoid, vh, bottom } = candidatesFor(reviewRects, viewportWidth, opts, MIN_USABLE_HEIGHT);
  let best = null;
  for (const c of candidates) {
    const h = freeHeight(c, avoid, vh, bottom);
    if (!best || h > best.free) best = { c, free: h };
  }
  const { side, left, width } = best.c;
  return { side, left, width, bottom, maxHeight: Math.max(MIN_USABLE_HEIGHT, best.free), fitsWithoutCovering: best.free >= MIN_USABLE_HEIGHT };
}

// Where the panel opens, in order: next to the pill (if it was clicked), the
// usual positions, then, only if the user asked for it, the roomiest spot.
// 'blocked' (stay a pill) only when the user didn't ask.
export function openPlacement(reviewRects, viewportWidth, viewportHeight, { avoid = [], fromPill = false, userAsked = false, bottom = PANEL_BOTTOM } = {}) {
  const opts = { viewportHeight, avoid, bottom };
  let p = fromPill ? pillPlacement(viewportWidth, viewportHeight, opts) : { side: 'blocked' };
  if (p.side === 'blocked') p = choosePlacement(reviewRects, viewportWidth, opts);
  if (p.side === 'blocked' && userAsked) p = roomiestPlacement(reviewRects, viewportWidth, opts);
  return p;
}
