// Every user-facing string lives here so a test can check the wording.
// Rule: describe signals, never verdicts. These strings must never claim a
// review is fake or that anything was "detected".

export const S = {
  appName: 'FiveStarSift',
  looking: 'Looking for reviews on this page…',
  cantReadTitle: "Couldn't read reviews on this page",
  cantReadBody: 'Amazon may have changed its page layout. Nothing was analysed, so no adjusted rating is shown.',
  noReviews: 'This product has no reviews to look at yet.',
  noReviewsTitle: 'No reviews yet',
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
  // When signals that count toward the rating fired but moved it by less than 0.1.
  ratingUnchangedSmall: 'Rating unchanged: the signals moved it by less than 0.1',
  // Reviews not in English: said up front, right under the headline.
  // One line, always shown; the full sentence (below) expands from it.
  notEnglishShort: (k, n) => `${k === n ? (n === 1 ? 'Not' : `All ${n} not`) : `${k} not`} in English, wording checks skipped ${k === 1 ? 'it' : 'them'}`,
  notEnglishMore: 'Why the wording checks skipped them',
  notEnglishSome: (k, n) => `${k} of ${n} reviews ${k === 1 ? "isn't" : "aren't"} in English. The wording checks (near-duplicates, incentive phrases, rating vs text, generic reviews) only read English, so they skipped ${k === 1 ? 'it' : 'them'}.`,
  notEnglishAll: (n) => `None of the ${n} visible reviews ${n === 1 ? 'is' : 'are'} in English, so the wording checks (near-duplicates, incentive phrases, rating vs text, generic reviews) couldn't run. Only the burst and unverified-purchase checks read other languages.`,
  wordingChecked: (english, n) => ` (wording checked in ${english} of ${n})`,
  verdictNoEnglish: (n) => `Wording not checked: none of the ${n} visible review${n === 1 ? ' is' : 's are'} in English`,
  // Other websites (toolbar button).
  noSchema: 'No machine-readable reviews on this page',
  noSchemaBody: "FiveStarSift reads reviews on other sites only when the page publishes them in schema.org format (the structured data used by search engines). This page doesn't, so there is nothing to check. It doesn't guess reviews from the page's layout.",
  aggregateOnly: (avg, count) => `This page publishes an overall rating${avg != null ? ` (${avg.toFixed(1)} out of 5` : ''}${count ? `${avg != null ? ', ' : ' ('}${count.toLocaleString('en')} ratings` : ''}${avg != null || count ? ')' : ''}, but no individual reviews in machine-readable form, so there is nothing to check.`,
  schemaSource: (n) => `Read from this page's schema.org data (${n} review${n === 1 ? '' : 's'}). Sites often publish only some of their reviews this way.`,
  pageShows: (avg) => `the page shows ${avg.toFixed(1)}`,
  cantRunHere: "FiveStarSift can't run on this page.",
  pillNoSchema: 'FiveStarSift · no machine-readable reviews',
  pillNoEnglish: 'FiveStarSift · wording not checked (not English)',
  visibleShows: (avg) => `visible reviews average ${avg.toFixed(1)}`,
  notCheckedHeading: "Couldn't check:",
  examples: 'Examples:',
  // A flagged review weighs less in the adjusted rating; the total shift can
  // still be under 0.1, so this must not promise the rating goes down.
  lowersRating: 'Counts toward the adjusted rating.',
  infoOnly: "Information only: doesn't change the rating.",
  disclosedHeading: 'Disclosed:',
  vineNote: (n) => `${n} review${n === 1 ? ' is' : 's are'} marked "Vine Customer Review of Free Product". Amazon Vine reviewers get the item free and Amazon labels it, so these are not counted as suspicious.`,
  moreReviewsHint: 'Top reviews only. Open "See more reviews" to check more.',
  footer: 'Signals are hints, not proof. Everything is computed in your browser; nothing is sent anywhere.',
  collapse: 'Hide',
  // Panel layout: stat tiles, the checklist, the rating line.
  statReviews: 'Reviews',
  statVisible: 'visible',
  statSignals: 'Signals',
  statConfidence: 'Confidence',
  confidenceLevel: { low: 'Low', medium: 'Medium', higher: 'High' },
  confidenceMeter: (level, n) => `Confidence ${String(level).toLowerCase()}, from ${n} visible review${n === 1 ? '' : 's'}`,
  checksHeading: 'Checks',
  checkNone: 'none',
  checkSkipped: "couldn't run",
  countOf: (k, n) => `${k} of ${n}`,
  countOfFiveStar: (k, n) => `${k} of ${n} 5★`,
  ratingSeparator: ' · ',
  lookingShort: 'Looking for reviews…',
  moveHint: 'FiveStarSift panel. To move it, drag this title bar, or focus it and use the arrow keys (Shift + arrow moves further). Double-click the title bar to put the panel back.',
  expand: 'FiveStarSift',
  close: 'Close',
};

// Signal names and explanations. `explain` receives the signal result.
export const SIGNAL_TEXT = {
  burst: {
    label: 'Bursts of reviews',
    name: 'Burst of reviews',
    explain: (r) => `${r.detail.count} of ${r.detail.n} visible reviews were posted within ${r.detail.windowDays} days, while the rest are spread over ${r.detail.spanDays} days. Coordinated review campaigns often arrive in bursts, though a sale or a viral post can do the same.`,
    notApplicable: {
      few: 'Burst check needs at least 10 dated reviews.',
      dates: 'Burst check skipped: review dates could not be read.',
      span: (d) => `Burst check skipped: all visible reviews fall within ${d} days, which can't be told apart from a new product launch.`,
    },
  },
  duplicate: {
    label: 'Near-duplicate wording',
    name: 'Near-duplicate wording',
    explain: (r) => `${r.detail.pairs} pair${r.detail.pairs === 1 ? '' : 's'} of reviews share most of their wording (${Math.round(r.detail.maxSimilarity * 100)}% overlap at most). Independent buyers rarely write the same sentences.`,
    notApplicable: { few: 'Duplicate check needs at least 2 reviews with 6 or more words.', language: 'Duplicate check skipped: too few of the visible reviews are in English.' },
  },
  incentive: {
    label: 'Incentive phrases',
    name: 'Incentivised-review wording',
    explain: (r) => `${r.flaggedIds.length} review${r.flaggedIds.length === 1 ? ' mentions' : 's mention'} getting the product free or discounted in exchange for a review, without Amazon's Vine label. Amazon's rules ban this outside Vine.`,
    notApplicable: { language: 'Incentive-phrase check skipped: none of the visible reviews are in English.' },
  },
  mismatch: {
    label: 'Rating vs text',
    name: "Star rating doesn't match the text",
    explain: (r) => `${r.flaggedIds.length} review${r.flaggedIds.length === 1 ? '' : 's'} give a rating that contradicts the tone of the text (for example 5 stars with clearly negative wording). This can mean a rating was padded, though sarcasm and mixed reviews also trip it.`,
    notApplicable: { few: 'Rating/text check needs reviews with at least 5 words.', language: 'Rating/text check skipped: too few of the visible reviews are in English.' },
  },
  unverified: {
    label: 'Unverified 5-star reviews',
    name: 'Many 5-star reviews from unverified purchases',
    explain: (r) => `${Math.round(r.detail.share5 * 100)}% of the visible 5-star reviews are not marked "Verified Purchase", compared with ${Math.round(r.detail.shareOther * 100)}% of the other reviews. Amazon can't confirm these reviewers bought the item here.`,
    notApplicable: {
      few: 'Unverified check needs at least 5 visible 5-star reviews (excluding Vine).',
      badges: 'Unverified check skipped: "Verified Purchase" badges could not be read.',
      schema: "Unverified check skipped: this site's review data doesn't say who bought the item.",
    },
  },
  shortGeneric: {
    label: 'Generic reviews',
    name: 'Very short, generic reviews',
    explain: (r) => `${r.flaggedIds.length} of ${r.detail.n} visible reviews are a few generic words ("great product", "works as described") with nothing specific about the item. Plenty of real buyers write like this; a high share is still worth a look.`,
    notApplicable: { language: 'Generic-review check skipped: none of the visible reviews are in English.' },
  },
};
