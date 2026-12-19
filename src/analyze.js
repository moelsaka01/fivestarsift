// Turns a parse result into what the panel shows: signal results, an adjusted
// rating and a confidence level. Pure function, no DOM access.

import { ALL_SIGNALS } from './signals/signals.js';
import { CONFIG } from './signals/config.js';

export function confidenceFor(n, cfg = CONFIG.rating) {
  if (n < cfg.lowBelow) return 'low';
  if (n < cfg.mediumBelow) return 'medium';
  return 'higher';
}

// Adjusted rating:
//   1. Each visible review gets weight = product of (1 - w) over the fired
//      signals that flagged it.
//   2. delta = weighted visible average - plain visible average, i.e. how much
//      the flags move the visible sample.
//   3. delta is shrunk by n / (n + k): with few visible reviews it barely moves.
//   4. adjusted = baseline + shrunk delta, where baseline is Amazon's own
//      average (from the star breakdown) or, if unreadable, the visible average.
// With no fired signals, adjusted == baseline.
export function adjustedRating(reviews, signals, histogram, cfg = CONFIG.rating) {
  const n = reviews.length;
  if (!n) return null;
  const weights = new Map(reviews.map((r) => [r.id, 1]));
  signals.filter((s) => s.status === 'fired').forEach((s) => {
    s.flaggedIds.forEach((id) => weights.set(id, weights.get(id) * (1 - s.weight)));
  });
  const raw = reviews.reduce((a, r) => a + r.stars, 0) / n;
  const wsum = reviews.reduce((a, r) => a + weights.get(r.id), 0);
  const weighted = wsum > 0 ? reviews.reduce((a, r) => a + r.stars * weights.get(r.id), 0) / wsum : raw;
  const alpha = n / (n + cfg.shrinkK);
  const baseline = histogram && histogram.average != null ? histogram.average : raw;
  const value = Math.round(Math.min(5, Math.max(1, baseline + alpha * (weighted - raw))) * 10) / 10;
  return {
    value,
    // The panel shows an adjusted rating only when it differs from the
    // baseline (Amazon's average) by 0.1 or more after rounding.
    changed: Math.abs(value - Math.round(baseline * 10) / 10) >= 0.1 - 1e-9,
    baseline,
    baselineSource: histogram && histogram.average != null ? 'amazon' : 'visible',
    visibleAverage: raw,
    weightedVisibleAverage: weighted,
    alpha,
    weights: Object.fromEntries(weights),
  };
}

export function analyze(parsed) {
  if (parsed.status !== 'ok') return { status: parsed.status, reason: parsed.reason, pageType: parsed.pageType, aggregate: parsed.aggregate || null };
  const ctx = { capabilities: parsed.capabilities, pageType: parsed.pageType };
  const signals = ALL_SIGNALS.map((s) => s.evaluate(parsed.reviews, ctx));
  const n = parsed.reviews.length;
  return {
    status: 'ok',
    pageType: parsed.pageType,
    n,
    confidence: confidenceFor(n),
    rating: adjustedRating(parsed.reviews, signals, parsed.histogram),
    histogram: parsed.histogram,
    signals,
    vineCount: parsed.reviews.filter((r) => r.vine).length,
    nonEnglish: parsed.reviews.filter((r) => r.english === false).length,
    problems: parsed.problems,
    reviews: parsed.reviews,
  };
}
