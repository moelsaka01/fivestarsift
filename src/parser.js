// Reads the reviews that are already rendered on the current Amazon page.
//
// Design rule: a layout change must fail VISIBLY. The parser never returns an
// empty-but-"ok" result. Every outcome is one of:
//   ok          reviews were read; `problems` lists anything partially unreadable
//   no-reviews  the page itself says the product has no reviews
//   not-found   no reviews section could be located on the page
//   unreadable  a reviews section exists but its reviews could not be read
// The panel shows "Couldn't read reviews on this page" for not-found/unreadable
// and never shows a rating in those cases.

import { parseReviewDate } from './dates.js';
import { looksEnglish, isMostlyLatin } from './language.js';
import { isReviewListPath } from './stores.js';

export { isMostlyLatin };

// Selector lists are tried in order. Update these (and the fixtures) when
// Amazon changes its markup.
export const SELECTORS = {
  // The second entry is the newer "See more reviews" layout at
  // /portal/customer-reviews/ (amazon.ae, December 2026), marked with data-testid.
  allReviewsRoot: ['#cm_cr-review_list', '[data-testid="arp-reviews"]'],
  // Product pages can show two lists (local reviews and "Top reviews from other
  // countries"); reviews are collected from every root found, without duplicates.
  productRoot: ['#cm-cr-dp-review-list', '#internationalTopReviewsList', '[data-hook="top-customer-reviews-widget"]', '#reviewsMedley', '#customerReviews'],
  // Within each list the data-hook selectors (product pages, /product-reviews/)
  // come first; the data-testid ones are the /portal/customer-reviews/ layout.
  review: ['[data-hook="review"]', '[data-testid="arp-review"]', '[id^="customer_review-"]'],
  stars: ['[data-hook="review-star-rating"]', '[data-hook="cmps-review-star-rating"]', '[data-testid="arp-review-stars"]', 'i[class*="a-star-"]'],
  title: ['[data-hook="review-title"]', '[data-hook="reviewTitle"]', '[data-testid="arp-review-title"]'],
  date: ['[data-hook="review-date"]', '[data-testid="arp-review-date"]'],
  body: ['[data-hook="review-body"]', '[data-hook="reviewRichContentContainer"]', '[data-hook="reviewText"]', '[data-testid="arp-review-body"]'],
  verified: ['[data-hook="avp-badge"]', '[data-hook="avp-badge-linkless"]', '[data-testid="arp-review-verified"]'],
  author: ['.a-profile-name', '[data-testid="arp-review-author"]'],
  ratingOutOf: ['[data-hook="rating-out-of-text"]', '#acrPopover', '[data-testid="ratings-histogram-rating-value"]'],
  totalCount: ['[data-hook="total-review-count"]', '[data-testid="ratings-histogram-global-ratings"]'],
  histogram: ['#histogramTable', '[data-testid="ratings-histogram-rows"]'],
};

// "No reviews" wording inside a recognised reviews section, on the storefront languages.
const NO_REVIEWS_TEXT = /no customer reviews|there are 0 customer reviews|no reviews yet|be the first to review|keine kundenrezensionen|aucun commentaire client|nessuna recensione|no hay opiniones|geen klantrecensies|geen klantbeoordelingen|inga kundrecensioner|brak recenzji|değerlendirme yok|カスタマーレビューはありません|nenhuma avaliação|لا توجد مراجعات/i;
// "4.0 out of 5 stars" and its translations on the other storefronts:
// "4,0 von 5 Sternen", "4,0 sur 5 étoiles", "4,0 su 5 stelle", "4,0 de 5 estrellas",
// "4,0 van 5 sterren", "4,0 av 5 stjärnor", "4,0 na 5 gwiazdek", "5 üzerinden 4,0",
// "5つ星のうち4.0", "4,0 de 5 estrelas". Japanese and Turkish put the 5 first.
const OUT_OF_5 = [
  /(\d(?:[.,]\d)?)\s*(?:out of|von|sur|su|de|van|av|na|من)\s*5\b/i,
  /5\s*(?:つ星のうち|üzerinden)\s*(\d(?:[.,]\d)?)/i,
];
export function readOutOf5(text) {
  for (const re of OUT_OF_5) {
    const m = String(text).match(re);
    if (m) {
      const v = Number(m[1].replace(',', '.'));
      if (v >= 1 && v <= 5) return v;
    }
  }
  return null;
}
// Star labels in histogram rows: "5 star", "5 Sterne", "5 étoiles", "5 stelle", "5 estrellas", ...
const STAR_LABEL = /([1-5])\s*(?:stars?|sterne?n?|étoiles?|stelle|estrellas?|sterren|stjärn\w*|gwiazd\w*|yıldız|estrelas?|つ星|نجوم|نجمة)/i;
const VINE_TEXT = /vine customer review of free product/i;
// Fraction of reviews allowed to miss a required field before we give up.
export const MAX_MISSING_FRACTION = 0.2;
// With this many reviews and zero verified badges, assume the badge selector broke.
const VERIFIED_SANITY_MIN = 8;


function first(root, list) {
  for (const sel of list) {
    const el = root.querySelector(sel);
    if (el) return el;
  }
  return null;
}

function all(root, list) {
  for (const sel of list) {
    const found = root.querySelectorAll(sel);
    if (found.length) return Array.from(found);
  }
  return [];
}

export function cleanText(el) {
  if (!el) return '';
  const clone = el.cloneNode(true);
  clone.querySelectorAll('script, style, noscript, .a-expander-header, .a-hidden, .a-see-more, [data-hook="review-body-read-more"], [data-hook="reviewExpandButtonContainer"]').forEach((n) => n.remove());
  return (clone.textContent || '')
    .replace(/The media could not be loaded\.?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The visible text plus the title and aria-label of the element and of the
// elements inside it. The portal layout puts "5.0 out of 5 stars" only in an
// aria-label on an inner role="img" span.
function labelText(el) {
  const labelled = [el, ...el.querySelectorAll('[aria-label], [title]')];
  return [cleanText(el), ...labelled.flatMap((e) => [e.getAttribute('title'), e.getAttribute('aria-label')])]
    .filter(Boolean).join(' ');
}

function readStars(reviewEl) {
  const el = first(reviewEl, SELECTORS.stars);
  if (!el) return null;
  const v = readOutOf5(labelText(el));
  if (v !== null) return Math.round(v);
  // Last resort: the star sprite's class, e.g. a-star-4, a-star-mini-4, a-star-small-4.
  for (const e of [el, ...el.querySelectorAll('[class*="a-star-"]')]) {
    const cls = (e.getAttribute('class') || '').match(/a-star-(?:mini-|small-|medium-)?([1-5])\b/);
    if (cls) return Number(cls[1]);
  }
  return null;
}

function readTitle(reviewEl, starsEl) {
  const el = first(reviewEl, SELECTORS.title);
  if (!el) return '';
  const clone = el.cloneNode(true);
  clone.querySelectorAll('i, .a-icon-alt, .a-letter-space').forEach((n) => n.remove());
  return cleanText(clone);
}

function readReview(reviewEl, index) {
  const starsEl = first(reviewEl, SELECTORS.stars);
  const dateEl = first(reviewEl, SELECTORS.date);
  const bodyEl = first(reviewEl, SELECTORS.body);
  const dateText = cleanText(dateEl);
  const verifiedEl = first(reviewEl, SELECTORS.verified);
  const fullText = cleanText(reviewEl);
  return {
    id: reviewEl.id || `fss-${index}`,
    index,
    stars: readStars(reviewEl),
    title: readTitle(reviewEl, starsEl),
    body: cleanText(bodyEl),
    hasBodyEl: Boolean(bodyEl),
    dateText,
    date: parseReviewDate(dateText),
    // The avp-badge element only appears on verified purchases; its text is
    // localised (e.g. Arabic), so the element is the signal, not the words.
    verified: Boolean(verifiedEl),
    vine: VINE_TEXT.test(fullText),
    author: cleanText(first(reviewEl, SELECTORS.author)),
  };
}

function parsePercent(text) {
  const m = String(text).match(/(\d{1,3})\s*(?:%|percent)/i);
  return m ? Number(m[1]) : null;
}

export function readHistogram(doc) {
  const out = { average: null, total: null, percents: null };
  const ratingEl = first(doc, SELECTORS.ratingOutOf);
  if (ratingEl) {
    out.average = readOutOf5(labelText(ratingEl));
  }
  const totalEl = first(doc, SELECTORS.totalCount);
  if (totalEl) {
    const m = cleanText(totalEl).match(/([\d,.]+)\s+(?:global\s+)?(?:ratings|reviews)/i);
    if (m) out.total = Number(m[1].replace(/[,.]/g, ''));
  }
  const table = first(doc, SELECTORS.histogram);
  if (table) {
    // Table rows, list items, or (portal layout) links labelled
    // "5 stars represent 69% of ratings". The first row read per star wins.
    const rows = table.querySelectorAll('tr, li, a[aria-label]');
    const percents = {};
    rows.forEach((row) => {
      const label = [row.getAttribute('aria-label'), ...Array.from(row.querySelectorAll('[aria-label]')).map((e) => e.getAttribute('aria-label')), cleanText(row)].join(' ');
      const star = label.match(STAR_LABEL);
      const pct = parsePercent(label);
      if (star && pct !== null && percents[star[1]] === undefined) percents[star[1]] = pct;
    });
    if (Object.keys(percents).length === 5) out.percents = percents;
  }
  if (out.average === null && out.percents) {
    const sum = Object.values(out.percents).reduce((a, b) => a + b, 0);
    if (sum > 0) out.average = Object.entries(out.percents).reduce((a, [s, p]) => a + Number(s) * p, 0) / sum;
  }
  return out.average === null && out.percents === null && out.total === null ? null : out;
}

function commonAncestor(els) {
  if (!els.length) return null;
  let node = els.length === 1 ? els[0].parentElement : els[0];
  while (node && !els.every((e) => node.contains(e))) node = node.parentElement;
  return node;
}

export function parsePage(doc) {
  const onReviewList = isReviewListPath(doc.location && doc.location.pathname);
  let allReviewsRoot = first(doc, SELECTORS.allReviewsRoot);
  // On a "See more reviews" URL whose list container we don't recognise (e.g.
  // a new layout), fall back to the nearest element holding all the review
  // items. Review items have their own stable markers; only used on those URLs.
  if (!allReviewsRoot && onReviewList) allReviewsRoot = commonAncestor(all(doc, SELECTORS.review));
  const roots = allReviewsRoot ? [allReviewsRoot] : SELECTORS.productRoot.map((sel) => doc.querySelector(sel)).filter(Boolean);
  const root = roots[0] || null;
  const pageType = allReviewsRoot || onReviewList ? 'all-reviews' : 'product';
  const histogram = readHistogram(doc);
  // The element whose scrolling into view expands the panel.
  const sectionEl = allReviewsRoot || doc.querySelector('#reviewsMedley') || doc.querySelector('#customerReviews') || root;
  const base = { pageType, histogram, reviews: [], problems: [], elements: new Map(), sectionEl };

  if (!root) {
    // Deliberately no "no reviews" text search across the whole page here:
    // page scripts and other widgets can contain that wording, which would
    // turn a layout change into a silent "no reviews". Only a recognised
    // reviews section can say the product has no reviews.
    return { ...base, status: 'not-found', reason: 'No reviews section was found on this page.' };
  }

  // Union of reviews across all roots, without duplicates, in page order.
  const reviewEls = [...new Set(roots.flatMap((r) => all(r, SELECTORS.review)))]
    .sort((x, y) => (x.compareDocumentPosition(y) & 4 ? -1 : 1));
  if (!reviewEls.length) {
    if (NO_REVIEWS_TEXT.test(cleanText(root))) {
      return { ...base, status: 'no-reviews', reason: 'This product has no reviews yet.' };
    }
    return { ...base, status: 'unreadable', reason: 'Found the reviews section, but no reviews inside it could be read.' };
  }

  const seen = new Set();
  const reviews = [];
  reviewEls.forEach((el, i) => {
    const r = readReview(el, i);
    if (seen.has(r.id)) return;
    seen.add(r.id);
    reviews.push(r);
    base.elements.set(r.id, el);
  });

  const missing = reviews.filter((r) => r.stars === null || !r.hasBodyEl).length;
  if (missing / reviews.length > MAX_MISSING_FRACTION) {
    return {
      ...base,
      reviews: [],
      elements: new Map(),
      status: 'unreadable',
      reason: `Could not read the star rating or text of ${missing} of ${reviews.length} reviews.`,
    };
  }

  const usable = reviews.filter((r) => r.stars !== null && r.hasBodyEl);
  const problems = [];
  if (usable.length < reviews.length) problems.push(`Skipped ${reviews.length - usable.length} review(s) whose rating or text could not be read.`);
  const undated = usable.filter((r) => !r.date).length;
  const datesReadable = undated / usable.length <= MAX_MISSING_FRACTION;
  // (No problem line for unreadable dates: the burst check itself says it was skipped and why.)
  const verifiedReadable = !(usable.length >= VERIFIED_SANITY_MIN && !usable.some((r) => r.verified));
  if (!verifiedReadable) problems.push('No "Verified Purchase" badges could be read, so the unverified-review check was skipped.');
  if (!histogram) problems.push("Couldn't read Amazon's star breakdown; using the visible reviews' average as the baseline.");
  // Shown prominently by the panel (not in this list) and enforced by the signals.
  usable.forEach((r) => { r.english = looksEnglish(`${r.title} ${r.body}`); });

  return {
    ...base,
    status: 'ok',
    reason: null,
    reviews: usable,
    problems,
    capabilities: { datesReadable, verifiedReadable },
  };
}
