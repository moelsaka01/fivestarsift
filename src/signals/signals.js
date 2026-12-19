// The six signals. Each `evaluate(reviews, ctx)` returns:
//   { id, status: 'fired' | 'clear' | 'not-applicable', strength 0..1,
//     flaggedIds: [review ids], weight, detail, reasonKey }
// Each text-based signal also exports a per-review predicate used by the
// validation scripts, so the extension and the numbers in the README come
// from the same code.

import vader from 'vader-sentiment';
import { CONFIG } from './config.js';
import { words, shingles, jaccard } from '../text.js';
import { daysBetween } from '../dates.js';

const result = (id, status, extra = {}) => ({
  id,
  status,
  strength: 0,
  flaggedIds: [],
  weight: CONFIG[id] ? CONFIG[id].weight : 0,
  detail: {},
  reasonKey: null,
  ...extra,
});

const textOf = (r) => [r.title, r.body].filter(Boolean).join('. ');
// The wording checks only read English: other reviews are left out of them
// (the parser marks each review; the panel says how many were left out).
const englishOnly = (reviews) => reviews.filter((r) => r.english !== false);
const noEnglish = (id) => result(id, 'not-applicable', { reasonKey: 'language' });

// 1. Bursts ---------------------------------------------------------------
export function findBurst(dated, cfg = CONFIG.burst) {
  // dated: [{id, date}] sorted by date. Returns the largest window.
  let best = { count: 0, ids: [] };
  let j = 0;
  for (let i = 0; i < dated.length; i++) {
    while (daysBetween(dated[j].date, dated[i].date) >= cfg.windowDays) j++;
    const count = i - j + 1;
    if (count > best.count) best = { count, ids: dated.slice(j, i + 1).map((d) => d.id) };
  }
  return best;
}

export const burst = {
  id: 'burst',
  evaluate(reviews, ctx = {}) {
    const cfg = CONFIG.burst;
    if (ctx.capabilities && ctx.capabilities.datesReadable === false) return result('burst', 'not-applicable', { reasonKey: 'dates' });
    const dated = reviews.filter((r) => r.date).map((r) => ({ id: r.id, date: r.date })).sort((a, b) => a.date.localeCompare(b.date));
    if (dated.length < cfg.minDated) return result('burst', 'not-applicable', { reasonKey: 'few' });
    const spanDays = daysBetween(dated[0].date, dated[dated.length - 1].date);
    if (spanDays < cfg.minSpanDays) return result('burst', 'not-applicable', { reasonKey: 'span', detail: { spanDays } });
    const best = findBurst(dated, cfg);
    const share = best.count / dated.length;
    const detail = { count: best.count, n: dated.length, windowDays: cfg.windowDays, spanDays };
    if (best.count >= cfg.minCount && share >= cfg.minShare) {
      return result('burst', 'fired', { strength: Math.min(1, share), flaggedIds: best.ids, detail });
    }
    return result('burst', 'clear', { detail });
  },
};

// 2. Near-duplicate wording -------------------------------------------------
export function duplicatePairs(items, cfg = CONFIG.duplicate) {
  // items: [{id, text}]. Uses an inverted index so it also scales to the
  // validation datasets.
  const prepared = items
    .map((it) => ({ id: it.id, tokens: words(it.text) }))
    .filter((it) => it.tokens.length >= cfg.minWords)
    .map((it) => ({ id: it.id, set: shingles(it.tokens, cfg.shingle) }));
  const index = new Map();
  prepared.forEach((it, i) => it.set.forEach((s) => {
    if (!index.has(s)) index.set(s, []);
    index.get(s).push(i);
  }));
  const pairs = [];
  const checked = new Set();
  prepared.forEach((it, i) => {
    const cands = new Set();
    it.set.forEach((s) => index.get(s).forEach((k) => { if (k > i) cands.add(k); }));
    cands.forEach((k) => {
      const key = i * 1e7 + k;
      if (checked.has(key)) return;
      checked.add(key);
      const sim = jaccard(it.set, prepared[k].set);
      if (sim >= cfg.threshold) pairs.push({ a: it.id, b: prepared[k].id, sim });
    });
  });
  return { pairs, eligible: prepared.length };
}

export const duplicate = {
  id: 'duplicate',
  evaluate(allReviews) {
    const reviews = englishOnly(allReviews);
    if (!reviews.length && allReviews.length) return noEnglish('duplicate');
    const { pairs, eligible } = duplicatePairs(reviews.map((r) => ({ id: r.id, text: textOf(r) })));
    if (eligible < 2) return result('duplicate', 'not-applicable', { reasonKey: reviews.length < allReviews.length ? 'language' : 'few' });
    if (!pairs.length) return result('duplicate', 'clear');
    const ids = [...new Set(pairs.flatMap((p) => [p.a, p.b]))];
    return result('duplicate', 'fired', {
      strength: Math.min(1, ids.length / reviews.length),
      flaggedIds: ids,
      detail: { pairs: pairs.length, maxSimilarity: Math.max(...pairs.map((p) => p.sim)), pairList: pairs },
    });
  },
};

// 3. Incentivised-review phrases -------------------------------------------
export const INCENTIVE_PATTERNS = [
  /\bin (exchange|return) for (my|an|a|this|the)( \w+)? (honest|unbiased|fair|truthful|impartial|objective) (review|opinion|feedback)/,
  /\b(i|we) (received|got|was (given|sent|provided)|were (given|sent|provided))( (this|the|a|an|my))?( \w+){0,2} (for free|free of charge|at no (cost|charge)|at a (discount|discounted price|reduced price))\b(?! (shipping|delivery|postage|returns|trial|with prime))/,
  /\b(free|discounted|reduced price|complimentary) (product|item|sample|unit|copy)\b[^.]{0,60}\b(review|feedback|opinion)\b/,
  /\b(provided|supplied|sent) (to me )?(by|from) the (seller|manufacturer|company|brand|vendor)\b/,
  /\bthe (seller|manufacturer|company|brand|vendor) (sent|gave|provided|offered) me\b/,
  /\b(for|in exchange for|in return for) (a |an |my )?(5|five)[ -]star (review|rating)\b/,
  /\b(refund|reimburse(d|ment)?|gift card|cashback|cash back)\b[^.]{0,50}\b(review|rating)\b/,
  /\bdiscount(ed)? (code|coupon)\b[^.]{0,40}\b(review|feedback)\b/,
];

export function incentivePhrase(text) {
  const t = String(text || '').toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
  return INCENTIVE_PATTERNS.some((re) => re.test(t));
}

export const incentive = {
  id: 'incentive',
  evaluate(allReviews) {
    const reviews = englishOnly(allReviews);
    if (!reviews.length && allReviews.length) return noEnglish('incentive');
    const flagged = reviews.filter((r) => !r.vine && incentivePhrase(textOf(r))).map((r) => r.id);
    const vineCount = reviews.filter((r) => r.vine).length;
    if (!flagged.length) return result('incentive', 'clear', { detail: { vineCount } });
    return result('incentive', 'fired', { strength: Math.min(1, flagged.length / reviews.length * 2), flaggedIds: flagged, detail: { vineCount } });
  },
};

// 4. Rating doesn't match sentiment -----------------------------------------
export function sentiment(text) {
  return vader.SentimentIntensityAnalyzer.polarity_scores(String(text || '')).compound;
}

export function ratingMismatch(stars, text, cfg = CONFIG.mismatch) {
  if (words(text).length < cfg.minWords || stars == null) return null; // not judgeable
  const c = sentiment(text);
  return (stars >= cfg.highStars && c <= cfg.negCompound) || (stars <= cfg.lowStars && c >= cfg.posCompound);
}

export const mismatch = {
  id: 'mismatch',
  evaluate(allReviews) {
    const reviews = englishOnly(allReviews);
    if (!reviews.length && allReviews.length) return noEnglish('mismatch');
    const cfg = CONFIG.mismatch;
    const judged = reviews.map((r) => ({ id: r.id, m: ratingMismatch(r.stars, r.body || r.title) })).filter((x) => x.m !== null);
    if (!judged.length) return result('mismatch', 'not-applicable', { reasonKey: reviews.length < allReviews.length ? 'language' : 'few' });
    const flagged = judged.filter((x) => x.m).map((x) => x.id);
    if (flagged.length && flagged.length / judged.length >= cfg.minShare) {
      return result('mismatch', 'fired', { strength: Math.min(1, flagged.length / judged.length * 2), flaggedIds: flagged, detail: { judged: judged.length } });
    }
    return result('mismatch', 'clear', { detail: { judged: judged.length } });
  },
};

// 5. Unverified share among 5-star reviews ----------------------------------
export const unverified = {
  id: 'unverified',
  evaluate(reviews, ctx = {}) {
    const cfg = CONFIG.unverified;
    if (ctx.capabilities && ctx.capabilities.verifiedReadable === false) return result('unverified', 'not-applicable', { reasonKey: ctx.capabilities.verifiedReason || 'badges' });
    const nonVine = reviews.filter((r) => !r.vine);
    const five = nonVine.filter((r) => r.stars === 5);
    const other = nonVine.filter((r) => r.stars !== 5);
    if (five.length < cfg.min5) return result('unverified', 'not-applicable', { reasonKey: 'few' });
    const unv5 = five.filter((r) => !r.verified);
    const share5 = unv5.length / five.length;
    const shareOther = other.length >= cfg.minOther ? other.filter((r) => !r.verified).length / other.length : 0;
    const detail = { share5, shareOther, n5: five.length, nOther: other.length };
    if (share5 >= cfg.minShare5 && share5 - shareOther >= cfg.minGap) {
      return result('unverified', 'fired', { strength: Math.min(1, share5), flaggedIds: unv5.map((r) => r.id), detail });
    }
    return result('unverified', 'clear', { detail });
  },
};

// 6. Very short, generic reviews --------------------------------------------
export const GENERIC_WORDS = new Set(`
a about absolutely all also am amazing an and any arrived as at awesome bad be beautiful best better bought but buy by can cheap
comfortable cool cute decent definitely delivery described did do does easy end ever excellent exactly expected fab fabulous fantastic
fast fine five for from get glad good got great happy has have highly i im in is it item its job just like lovely love loved
me money must my need needed nice no not of ok okay on one perfect perfectly pleased price product products purchase purchased quality
quick really recommend recommended satisfied seller service shipping so star stars super thank thanks that the these this time to too
top use used useful value very want wanted was well what will with wonderful work worked working works worth would wow you 5 10 a1 a+
`.trim().split(/\s+/));

export function shortGeneric(text, cfg = CONFIG.shortGeneric) {
  const toks = words(text);
  if (!toks.length || toks.length > cfg.maxWords) return false;
  const generic = toks.filter((t) => GENERIC_WORDS.has(t)).length;
  return generic / toks.length >= cfg.genericShare;
}

export const shortGenericSignal = {
  id: 'shortGeneric',
  evaluate(allReviews) {
    const reviews = englishOnly(allReviews);
    if (!reviews.length && allReviews.length) return noEnglish('shortGeneric');
    const cfg = CONFIG.shortGeneric;
    const flagged = reviews.filter((r) => shortGeneric(r.body)).map((r) => r.id);
    const detail = { n: reviews.length };
    if (flagged.length >= cfg.minCount && flagged.length / reviews.length >= cfg.minShare) {
      return result('shortGeneric', 'fired', { strength: Math.min(1, flagged.length / reviews.length), flaggedIds: flagged, detail });
    }
    return result('shortGeneric', 'clear', { detail });
  },
};

export const ALL_SIGNALS = [burst, duplicate, incentive, mismatch, unverified, shortGenericSignal];
