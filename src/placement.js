// Decides where the expanded panel goes so it doesn't cover review text.
// Pure function: give it the reviews' bounding rectangles and the viewport
// width; it returns a horizontal position and width for a fixed panel.
//
//   left    the gap to the LEFT of the reviews column (on Amazon product pages
//           that is the star-breakdown column, which has no review text)
//   right   the gap to the RIGHT of the reviews column
//   corner  no gap is wide enough (narrow window): bottom-left corner, narrow.
//           This is the only case where the panel may overlap review text.

//
// It also never covers the buy box: pass the price / Add to Cart rectangles as
// opts.avoid. A position that would overlap a visible one is rejected, and if
// every position would, the result is { side: 'blocked' } and the panel stays
// collapsed as the pill.

// Price and Add to Cart areas on Amazon product pages.
export const BUY_BOX_SELECTORS = [
  '#desktop_buybox', '#buybox', '#corePrice_feature_div', '#corePriceDisplay_desktop_feature_div', '#apex_desktop',
  '#addToCart', '#add-to-cart-button', '#buy-now-button',
];

export const PANEL_WIDTH = 300;
export const MIN_WIDTH = 240;
export const GAP = 16;

export function choosePlacement(reviewRects, viewportWidth, opts = {}) {
  const width = opts.width || PANEL_WIDTH;
  const min = opts.minWidth || MIN_WIDTH;
  const rects = (reviewRects || []).filter((r) => r && r.width > 0 && r.height > 0);
  const vh = opts.viewportHeight || 800;
  // The panel is anchored to the bottom and is at most 70% of the viewport tall.
  const panelTop = vh * 0.3 - GAP;
  const avoid = (opts.avoid || []).filter((r) => r && r.width > 0 && r.height > 0 && r.bottom > panelTop && r.top < vh - GAP);
  const clear = (p) => avoid.every((r) => !overlapsHorizontally(p, r));
  const pick = (...candidates) => candidates.find((p) => p && clear(p)) || { side: 'blocked', left: GAP, width: 0 };

  const corner = { side: 'corner', left: GAP, width: Math.max(160, Math.min(width, viewportWidth - 2 * GAP)) };
  if (!rects.length) return pick(corner);

  const colLeft = Math.min(...rects.map((r) => r.left));
  const colRight = Math.max(...rects.map((r) => r.right));
  const leftSpace = colLeft - 2 * GAP;
  const rightSpace = viewportWidth - colRight - 2 * GAP;

  const leftW = Math.min(width, leftSpace);
  const rightW = Math.min(width, rightSpace);
  const left = leftSpace >= min ? { side: 'left', left: colLeft - GAP - leftW, width: leftW } : null;
  const right = rightSpace >= min ? { side: 'right', left: colRight + GAP, width: rightW } : null;
  return leftSpace >= rightSpace ? pick(left, right, corner) : pick(right, left, corner);
}

export function overlapsHorizontally(placement, rect) {
  return placement.left < rect.right && placement.left + placement.width > rect.left;
}
