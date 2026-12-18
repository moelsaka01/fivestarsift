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

// Selector lists are tried in order. Update these (and the fixtures) when
// Amazon changes its markup.
export const SELECTORS = {
  allReviewsRoot: ['#cm_cr-review_list'],
  // Product pages can show two lists (local reviews and "Top reviews from other
  // countries"); reviews are collected from every root found, without duplicates.
  productRoot: ['#cm-cr-dp-review-list', '#internationalTopReviewsList', '[data-hook="top-customer-reviews-widget"]', '#reviewsMedley', '#customerReviews'],
  review: ['[data-hook="review"]', '[id^="customer_review-"]'],
  stars: ['[data-hook="review-star-rating"]', '[data-hook="cmps-review-star-rating"]', 'i[class*="a-star-"]'],
  title: ['[data-hook="review-title"]', '[data-hook="reviewTitle"]'],
  date: ['[data-hook="review-date"]'],
  body: ['[data-hook="review-body"]', '[data-hook="reviewRichContentContainer"]', '[data-hook="reviewText"]'],
  verified: ['[data-hook="avp-badge"]', '[data-hook="avp-badge-linkless"]'],
  author: ['.a-profile-name'],
  ratingOutOf: ['[data-hook="rating-out-of-text"]', '#acrPopover'],
  totalCount: ['[data-hook="total-review-count"]'],
  histogram: ['#histogramTable'],
};

const NO_REVIEWS_TEXT = /no customer reviews|there are 0 customer reviews|no reviews yet|be the first to review/i;
const VINE_TEXT = /vine customer review of free product/i;
// Fraction of reviews allowed to miss a required field before we give up.
export const MAX_MISSING_FRACTION = 0.2;
// With this many reviews and zero verified badges, assume the badge selector broke.
const VERIFIED_SANITY_MIN = 8;

// The wording checks only understand English. A review counts as English when
// most of its letters are Latin script.
export function isMostlyLatin(text) {
  const letters = (String(text).match(/\p{L}/gu) || []).length;
  if (!letters) return true;
  const latin = (String(text).match(/[A-Za-z\u00C0-\u024F]/g) || []).length;
  return latin / letters >= 0.5;
}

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

function readStars(reviewEl) {
  const el = first(reviewEl, SELECTORS.stars);
  if (!el) return null;
  const text = cleanText(el) + ' ' + (el.getAttribute('title') || '');
  const m = text.match(/(\d(?:[.,]\d)?)\s*out of\s*5/i);
  if (m) return Math.round(Number(m[1].replace(',', '.')));
  const cls = (el.getAttribute('class') || '').match(/a-star-(?:mini-)?(\d)/);
  return cls ? Number(cls[1]) : null;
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
    const txt = cleanText(ratingEl) + ' ' + (ratingEl.getAttribute('title') || '');
    const m = txt.match(/(\d(?:[.,]\d)?)\s*out of\s*5/i);
    if (m) out.average = Number(m[1].replace(',', '.'));
  }
  const totalEl = first(doc, SELECTORS.totalCount);
  if (totalEl) {
    const m = cleanText(totalEl).match(/([\d,.]+)\s+(?:global\s+)?(?:ratings|reviews)/i);
    if (m) out.total = Number(m[1].replace(/[,.]/g, ''));
  }
  const table = first(doc, SELECTORS.histogram);
  if (table) {
    const rows = table.querySelectorAll('tr, li');
    const percents = {};
    rows.forEach((row) => {
      const label = [row.getAttribute('aria-label'), ...Array.from(row.querySelectorAll('[aria-label]')).map((e) => e.getAttribute('aria-label')), cleanText(row)].join(' ');
      const star = label.match(/([1-5])\s*stars?/i);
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

export function parsePage(doc) {
  const allReviewsRoot = first(doc, SELECTORS.allReviewsRoot);
  const roots = allReviewsRoot ? [allReviewsRoot] : SELECTORS.productRoot.map((sel) => doc.querySelector(sel)).filter(Boolean);
  const root = roots[0] || null;
  const pageType = allReviewsRoot ? 'all-reviews' : 'product';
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
  if (!datesReadable) problems.push('Could not read review dates, so bursts could not be checked.');
  const verifiedReadable = !(usable.length >= VERIFIED_SANITY_MIN && !usable.some((r) => r.verified));
  if (!verifiedReadable) problems.push('No "Verified Purchase" badges could be read, so the unverified-review check was skipped.');
  if (!histogram) problems.push("Couldn't read Amazon's star breakdown; using the visible reviews' average as the baseline.");
  usable.forEach((r) => { r.english = isMostlyLatin(`${r.title} ${r.body}`); });
  const nonEnglish = usable.filter((r) => !r.english).length;
  if (nonEnglish) problems.push(`${nonEnglish} of ${usable.length} review${usable.length === 1 ? '' : 's'} ${nonEnglish === 1 ? "isn't" : "aren't"} in English, so the wording checks (duplicates, incentive phrases, rating vs text, generic reviews) skipped them.`);

  return {
    ...base,
    status: 'ok',
    reason: null,
    reviews: usable,
    problems,
    capabilities: { datesReadable, verifiedReadable },
  };
}
