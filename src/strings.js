// Every user-facing string lives here so a test can check the wording.
// Rule: describe signals, never verdicts. These strings must never claim a
// review is fake or that anything was "detected".

export const S = {
  appName: 'FiveStarSift',
  looking: 'Looking for reviews on this page…',
  cantReadTitle: "Couldn't read reviews on this page",
  cantReadBody: 'Amazon may have changed its page layout. Nothing was analysed, so no adjusted rating is shown.',
  noReviews: 'This product has no reviews to look at yet.',
  adjustedLabel: 'Adjusted rating (visible reviews only)',
  amazonShows: (avg) => `Amazon shows ${avg.toFixed(1)}`,
  lowConfidence: (n) => `Only ${n} review${n === 1 ? '' : 's'} visible, low confidence`,
  mediumConfidence: (n) => `Based on ${n} visible reviews, medium confidence`,
  higherConfidence: (n) => `Based on ${n} visible reviews`,
  verdictNone: (n) => `No suspicious signals in ${n} visible review${n === 1 ? '' : 's'}`,
  verdictSome: (k) => `${k} suspicious signal${k === 1 ? '' : 's'} found`,
  // Low confidence: the confidence goes in the headline, styled neutrally.
  verdictLow: (n, k) => `Only ${n} review${n === 1 ? '' : 's'} visible, low confidence: ${k ? `${k} suspicious signal${k === 1 ? '' : 's'} found` : 'no suspicious signals'}`,
  // Collapsed pill labels (the pill always says what state the page is in).
  pillLooking: 'FiveStarSift',
  pillSignals: (k) => `FiveStarSift · ${k} signal${k === 1 ? '' : 's'}`,
  pillNone: 'FiveStarSift · no signals',
  pillLow: 'low confidence',
  pillCantRead: "FiveStarSift · couldn't read reviews",
  pillNoReviews: 'FiveStarSift · no reviews',
  ratingUnchanged: 'Rating unchanged',
  visibleShows: (avg) => `visible reviews average ${avg.toFixed(1)}`,
  notCheckedHeading: "Couldn't check:",
  examples: 'Examples:',
  lowersRating: 'Lowers the adjusted rating.',
  infoOnly: "Information only: doesn't change the rating.",
  disclosedHeading: 'Disclosed:',
  vineNote: (n) => `${n} review${n === 1 ? ' is' : 's are'} marked "Vine Customer Review of Free Product". Amazon Vine reviewers get the item free and Amazon labels it, so these are not counted as suspicious.`,
  moreReviewsHint: 'Only the top reviews are shown here. Open "See more reviews" to include more; FiveStarSift reads those pages only when you open them.',
  footer: 'Signals are hints, not proof. Everything is computed in your browser; nothing is sent anywhere.',
  collapse: 'Hide',
  expand: 'FiveStarSift',
  close: 'Close',
};

// Signal names and explanations. `explain` receives the signal result.
export const SIGNAL_TEXT = {
  burst: {
    name: 'Burst of reviews',
    explain: (r) => `${r.detail.count} of ${r.detail.n} visible reviews were posted within ${r.detail.windowDays} days, while the rest are spread over ${r.detail.spanDays} days. Coordinated review campaigns often arrive in bursts, though a sale or a viral post can do the same.`,
    notApplicable: {
      few: 'Burst check needs at least 10 dated reviews.',
      dates: 'Burst check skipped: review dates could not be read.',
      span: (d) => `Burst check skipped: all visible reviews fall within ${d} days, which can't be told apart from a new product launch.`,
    },
  },
  duplicate: {
    name: 'Near-duplicate wording',
    explain: (r) => `${r.detail.pairs} pair${r.detail.pairs === 1 ? '' : 's'} of reviews share most of their wording (${Math.round(r.detail.maxSimilarity * 100)}% overlap at most). Independent buyers rarely write the same sentences.`,
    notApplicable: { few: 'Duplicate check needs at least 2 reviews with 6 or more words.' },
  },
  incentive: {
    name: 'Incentivised-review wording',
    explain: (r) => `${r.flaggedIds.length} review${r.flaggedIds.length === 1 ? ' mentions' : 's mention'} getting the product free or discounted in exchange for a review, without Amazon's Vine label. Amazon's rules ban this outside Vine.`,
    notApplicable: {},
  },
  mismatch: {
    name: "Star rating doesn't match the text",
    explain: (r) => `${r.flaggedIds.length} review${r.flaggedIds.length === 1 ? '' : 's'} give a rating that contradicts the tone of the text (for example 5 stars with clearly negative wording). This can mean a rating was padded, though sarcasm and mixed reviews also trip it.`,
    notApplicable: { few: 'Rating/text check needs reviews with at least 5 words.' },
  },
  unverified: {
    name: 'Many 5-star reviews from unverified purchases',
    explain: (r) => `${Math.round(r.detail.share5 * 100)}% of the visible 5-star reviews are not marked "Verified Purchase", compared with ${Math.round(r.detail.shareOther * 100)}% of the other reviews. Amazon can't confirm these reviewers bought the item here.`,
    notApplicable: {
      few: 'Unverified check needs at least 5 visible 5-star reviews (excluding Vine).',
      badges: 'Unverified check skipped: "Verified Purchase" badges could not be read.',
    },
  },
  shortGeneric: {
    name: 'Very short, generic reviews',
    explain: (r) => `${r.flaggedIds.length} of ${r.detail.n} visible reviews are a few generic words ("great product", "works as described") with nothing specific about the item. Plenty of real buyers write like this; a high share is still worth a look.`,
    notApplicable: {},
  },
};
