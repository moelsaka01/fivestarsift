# FiveStarSift

An open-source Chrome extension (Manifest V3) that looks at the Amazon reviews **already on the page you are viewing** and explains suspicious signals in plain language, with links to example reviews. It runs entirely in your browser: no server, no account, no paid APIs, no data sent anywhere.

FiveStarSift describes signals, not verdicts. It never says a review is fake. Many signals also fire on genuine reviews, and the validation numbers below show how weak some of them are.

Not affiliated with Amazon.

> Status: v0.1, private, unpublished. Not on the Chrome Web Store.

## Screenshots

These are rendered on **synthetic test pages** (invented products and reviews that copy Amazon's markup), not on real Amazon pages.

| Suspicious signals on an all-reviews page | Product page: few reviews visible | Layout changed: fails visibly |
|---|---|---|
| ![Signals](docs/screenshot-signals.png) | ![Low confidence](docs/screenshot-product-low-confidence.png) | ![Couldn't read reviews](docs/screenshot-cant-read.png) |

## Install (developer mode)

1. Install Node.js 20 or later, then run `npm install` and `npm run build`.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose the `dist` folder.
3. Open an Amazon product page on amazon.com, .co.uk, .ca, .com.au or .in. A small panel appears at the bottom right. **Hide** collapses it.

## What it shows

- **Adjusted rating (visible reviews only).** Amazon's own average, moved down (or up) by how much the flagged reviews pull the visible sample.
- **Confidence.** With fewer than 20 visible reviews the panel says **"Only N reviews visible, low confidence"**. An Amazon product page shows only about 8 top reviews, so on a product page this is almost always the case.
- **Suspicious signals.** Each one has a short explanation and **Examples** buttons that scroll to and highlight those reviews on the page.
- **Disclosed.** Amazon Vine reviews (labelled "Vine Customer Review of Free Product") are listed separately and not counted as suspicious.
- **Couldn't check.** Signals that could not be evaluated, and why. Nothing is silently skipped.

To include more reviews, open "See more reviews" yourself. FiveStarSift reads those pages only when you open them; it never loads pages or makes requests on its own.

## The six signals

Thresholds are in [`src/signals/config.js`](src/signals/config.js). They were fixed before validation and not tuned on the datasets.

| Signal | Fires when (on the visible reviews) | Weight on a flagged review |
|---|---|---:|
| Burst of reviews | ≥10 dated reviews spanning ≥60 days, and ≥4 reviews and ≥30% of them fall within 3 days | 0.3 |
| Near-duplicate wording | Two reviews of ≥6 words share ≥50% of their 3-word sequences (Jaccard) | 0.6 |
| Incentivised-review wording | A non-Vine review matches phrases like "in exchange for my honest review" or "the seller sent me" (see `INCENTIVE_PATTERNS`) | 0.6 |
| Star rating doesn't match the text | ≥4 stars with VADER sentiment ≤ −0.4, or ≤2 stars with sentiment ≥ 0.6, in ≥10% of reviews with ≥5 words | 0.5 |
| Many 5-star reviews from unverified purchases | ≥5 non-Vine 5-star reviews, ≥40% of them unverified, and ≥25 points more than the other reviews | 0.3 |
| Very short, generic reviews | ≥2 reviews and ≥25% of reviews have ≤12 words, ≥60% of them from a generic-praise word list | 0.4 |

**Adjusted rating.** Each review's weight = product of (1 − weight) over the fired signals that flagged it. `delta = weighted visible average − plain visible average`, shrunk by `n / (n + 10)`, then added to Amazon's average (from the star breakdown, or the visible average if the breakdown can't be read). If no signal fires, the adjusted rating equals Amazon's.

## When Amazon's layout changes

The parser ([`src/parser.js`](src/parser.js)) never reports an empty-but-successful result. Every page ends in one of:

- `ok`: reviews read. Partial problems are listed under "Couldn't check" (e.g. dates unreadable, so bursts aren't checked).
- `no-reviews`: a recognised reviews section says there are none.
- `not-found` / `unreadable`: the panel shows **"Couldn't read reviews on this page"** and no rating.

Specific guards:
- If more than 20% of reviews are missing their rating or text, the page is unreadable.
- If ≥8 reviews are read and none has a "Verified Purchase" badge, the badge selector is assumed broken, and the unverified check is skipped rather than firing.
- "No customer reviews" text anywhere else on the page (scripts, other widgets) is ignored, so it can't hide a missing section.

There are tests for each of these cases.

## Validation

Full numbers: [`validation/RESULTS.md`](validation/RESULTS.md). Method and dataset details: [`validation/README.md`](validation/README.md).

These datasets are about half fake, far more than a real Amazon page, so **precision here is optimistic**. **Lift** (flag rate on fake ÷ flag rate on genuine reviews) doesn't depend on that share: 1.0 means no better than chance, and below 1.0 means the signal fires more on genuine reviews.

### Per signal

**Near-duplicate wording**
- **Salminen (GPT-2 vs real Amazon reviews), whole category:** precision 99.9%, recall 10.5%, lift ≈1,000.
  - The generator repeats itself, and this signal catches that cleanly.
- **Same data, random pages of 10:** it almost never fires (6 of 40,380 reviews flagged), because copies rarely land on the same random page.
  - Real campaigns may cluster on a page in ways random sampling can't reproduce, so this tells us little about real pages either way.
- **Ott (hotel reviews):** no true positives; 11 genuine reviews flagged.

**Incentivised-review wording**
- **Salminen:** precision 73.6%, recall 2.9%, lift 2.8.
- **The label here is "machine-generated", not "incentivised".** The 1.0% of real reviews flagged are real reviews that do disclose a free or discounted product. On Amazon those are exactly what this signal is for, but here they count as false positives. This dataset can't measure the signal's real accuracy.
- **Ott:** never fires.

**Rating doesn't match the text**
- **Salminen:** precision 60.8%, recall 8.6%, lift 1.55 (weak).
- **Ott:** lift 0.75, worse than chance. Ott has no star ratings, so polarity stands in for them.
- **Known false positives:**
  - VADER reads "No complaints for the price" as negative (pinned by a test).
  - Sarcasm and mixed reviews also trip it.

**Very short, generic reviews**
- **Salminen:** lift 0.33. Genuine reviews are *more* often short and generic than the GPT-2 ones, so **this dataset gives no support for the signal**, and it may down-weight genuine reviews.
- **Ott:** never fires (hotel reviews are long).

**Burst of reviews**
- **Not validated.** Neither Salminen nor Ott has dates.
- Yelp (Rayana & Akoglu) has dates and Yelp-filter labels. That run is pending: the data is by request, and the loader is untested.

**Many 5-star reviews from unverified purchases**
- **Not validated.** No public labelled dataset we know of has verified-purchase flags.

### What can't be validated

- **Burst and unverified-share signals:** no public labelled data (Yelp pending for bursts only, and Yelp's filter isn't ground truth).
- **The adjusted rating:** there is no "true rating" to compare it with.
- **Real Amazon pages:**
  - No dataset reflects what an Amazon page actually shows: ~8 top reviews chosen by Amazon, or 10 per all-reviews page.
  - None of these labels match what the signals look for:
    - Salminen = machine-generated text;
    - Ott = reviews written to order by crowd workers;
    - Yelp = Yelp's own filter.
- **Parser accuracy over time:** it is checked only against synthetic pages and pages you save yourself (`test/fixtures/real/`). Amazon's markup will drift.
- **Non-English storefronts:** not supported. Dates on other languages are reported as unreadable rather than guessed.

### Credits and licences for the data

- **Salminen et al., "Fake Reviews Dataset"** (https://osf.io/tyue9/). Licensed CC BY 4.0, used unmodified; only derived statistics are published.
  - Salminen, J., Kandpal, C., Kamel, A. M., Jung, S.-G., & Jansen, B. J. (2022). *Creating and detecting fake reviews of online products.* Journal of Retailing and Consumer Services, 64, 102771.
- **Ott et al., Deceptive Opinion Spam Corpus v1.4.** Licensed **CC BY-NC-SA 3.0**; used locally only, never committed; only numbers are published.
  - Ott, M., Choi, Y., Cardie, C., & Hancock, J. T. (2011). *Finding deceptive opinion spam by any stretch of the imagination.* ACL-HLT 2011.
  - Ott, M., Cardie, C., & Hancock, J. T. (2013). *Negative deceptive opinion spam.* NAACL-HLT 2013.
  - The copy in Aston University's FOLD repository is labelled CC0. **That label is wrong**: the authors' own page and the `LICENSE` file in the corpus say CC BY-NC-SA 3.0.
- **Rayana & Akoglu Yelp datasets** (KDD 2015). No public licence; on request from the authors; local use only, numbers only (pending).

## Privacy

- **Reads only the page you're on.** The content script runs only on Amazon product pages (`/dp/`, `/gp/product/`) and all-reviews pages (`/product-reviews/`) on the five storefronts listed in [`extension/manifest.json`](extension/manifest.json). It reads reviews that Amazon has already rendered.
- **Sends nothing.** No `fetch`, XHR, WebSocket or beacon calls, no analytics, no remote code. A test ([`test/privacy.test.js`](test/privacy.test.js)) fails the build if any of these appear in the source or in the built bundle, including the bundled third-party code.
- **Stores nothing.** No cookies, `localStorage`, IndexedDB or extension storage. Closing the tab discards everything.
- **Asks for no permissions.** The manifest has no `permissions` or `host_permissions`, only content-script matches for the Amazon pages above.
- **Never acts on your behalf.** It doesn't load other pages, click "See more reviews", or make requests to Amazon.
- **Test pages you save stay on your machine.** They live in `test/fixtures/real/`, which is git-ignored because they contain other people's reviews and may show your name or address.

## Development

```
npm install
npm test               # builds, then runs all tests (Vitest + jsdom)
npm run fixtures       # regenerates the synthetic test pages
node scripts/inspect.mjs test/fixtures/real   # what the parser reads from your saved pages
npm run validate       # validation (needs datasets in validation/data/)
npm run screenshots    # re-renders docs/*.png with your installed Chrome (headless)
```

**Layout:**
- `src/parser.js`: page → reviews
- `src/signals/`: the six signals
- `src/analyze.js`: adjusted rating
- `src/panel.js`: the UI
- `src/strings.js`: every user-facing string; a test enforces the "never say fake or detected" rule

**Licence:** MIT ([`LICENSE`](LICENSE)). Bundled third-party code: [VADER sentiment, JavaScript port](https://github.com/vaderSentiment/vaderSentiment-js), Apache-2.0; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
