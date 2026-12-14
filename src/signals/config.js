// All thresholds in one place. These were fixed BEFORE running the validation
// datasets (see validation/README.md) and were not tuned on them.
//
// `weight` is how much a flagged review is discounted in the adjusted rating.
// Since v0.2 only near-duplicate wording and incentivised phrases change the
// rating; the other four signals are shown as information only (weight 0).
// The v0.1 weights were burst 0.3, mismatch 0.5, unverified 0.3, shortGeneric 0.4.

export const CONFIG = Object.freeze({
  burst: { minDated: 10, windowDays: 3, minCount: 4, minShare: 0.3, minSpanDays: 60, weight: 0 },
  duplicate: { minWords: 6, shingle: 3, threshold: 0.5, weight: 0.6 },
  incentive: { weight: 0.6 },
  mismatch: { minWords: 5, highStars: 4, lowStars: 2, negCompound: -0.4, posCompound: 0.6, minShare: 0.1, weight: 0 },
  unverified: { min5: 5, minShare5: 0.4, minGap: 0.25, minOther: 3, weight: 0 },
  shortGeneric: { maxWords: 12, genericShare: 0.6, minCount: 2, minShare: 0.25, weight: 0 },
  rating: { shrinkK: 10, lowBelow: 20, mediumBelow: 50 },
});
