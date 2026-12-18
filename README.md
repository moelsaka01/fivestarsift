# FiveStarSift

An open-source Chrome extension (Manifest V3) that looks at the Amazon reviews **already on the page you are viewing** and explains suspicious signals in plain language, with links to example reviews. It runs entirely in your browser: no server, no account, no paid APIs, no data sent anywhere.

FiveStarSift describes signals, not verdicts. It never says a review is fake. Many signals also fire on genuine reviews, and the validation numbers below show how weak some of them are.

Not affiliated with Amazon.

> Status: v0.2, private, unpublished. Not on the Chrome Web Store.

## Screenshots

These are rendered on **synthetic test pages** (invented products and reviews that copy Amazon's markup), not on real Amazon pages.

| Product page on load: a pill, buy box uncovered | Pill clicked at the top: panel below the image, clear of the buy box | Reviews scrolled into view: panel beside them |
|---|---|---|
| ![Pill on page load](docs/screenshot-page-load-pill.png) | ![Opened by a click at the top](docs/screenshot-click-at-top.png) | ![Low confidence](docs/screenshot-product-low-confidence.png) |

| Suspicious signals on an all-reviews page | Layout changed: fails visibly |
|---|---|
| ![Signals](docs/screenshot-signals.png) | ![Couldn't read reviews](docs/screenshot-cant-read.png) |

## Install (developer mode)

1. Install Node.js 20 or later and Git.
2. Get the code and build it:
   ```
   gh repo clone moelsaka01/fivestarsift
   cd fivestarsift
   npm install
   npm run build
   ```
   This creates a `dist` folder containing `manifest.json`, `content.js`, `background.js` and `icons/`.
3. In Chrome, go to `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked**, and choose the `dist` folder.
4. Open an Amazon product page on amazon.com, .co.uk, .ca, .com.au, .in or .ae, using the site in **English** (v0.2 can't read Arabic or other non-English page text). A small **FiveStarSift** pill sits at the bottom left. Scroll down to the reviews and the panel opens beside them (or click the pill). **Hide** turns it back into the pill for the rest of the browser session.
5. After pulling changes, run `npm run build` again and click the reload icon on the FiveStarSift card in `chrome://extensions`, then reload the Amazon tab.

## Where it appears

- **On page load it's a pill, never a panel.** It sits at the bottom left, away from the price and Add to Cart, and its label gives the result: "FiveStarSift · 2 signals", "FiveStarSift · no signals, low confidence", "FiveStarSift · no reviews", or, in red, "FiveStarSift · couldn't read reviews".
- **It opens by itself only when the reviews section scrolls into view**, and only once per page. On pages with no reviews it never opens by itself. Clicking the pill always opens it.
- **It never covers the product image or the buy box.** Before opening it checks where the product image (`#imageBlock`, `#main-image-container`, `#imgTagWrapperId`), the price and Add to Cart are on screen, and only uses a spot that's clear of all of them. It may make itself shorter (down to 200px, then it scrolls) to fit below the image. If nowhere is clear, it doesn't open by itself; it stays a pill and tries again as you scroll.
- **Where it goes**, in order of preference:
  1. beside the reviews column, not over it (on a product page that's the star-breakdown column on the left; on an all-reviews page whichever side has more room);
  2. the bottom-left corner;
  3. a free gap between the areas it avoids, e.g. between the image and the buy box at the top of a short window.

  It's 300px wide, narrower if the gap is. If you click the pill and none of these is clear, it opens in the bottom-left corner anyway, since you asked for it.
- **The pill stays put.** The panel always opens above the pill, which stays visible; clicking the pill again closes the panel (for this page only; **Hide** remembers).
- **The pill is on screen from the start.** It's added as soon as the page's HTML has loaded (`document_end`), outside Amazon's `<body>` so Amazon's scripts can't remove or move it, and on top of the page. During the first few seconds it checks that nothing covers it (a cookie bar, a chat button); if something does, it moves up above it.
- **Hide is remembered for the browser session.** After **Hide**, it stays a pill on every Amazon page until you click the pill again or restart Chrome.

## What it shows

In this order:

- **Verdict.** One line. With fewer than 20 visible reviews (an Amazon product page shows only about 8–13, so almost always), the confidence is part of it: **"Only 8 reviews visible, low confidence: no suspicious signals"** or **"Only 8 reviews visible, low confidence: 2 suspicious signals found"**, in plain black. With 20 or more: **"No suspicious signals in 34 visible reviews"** (black) or **"2 suspicious signals found"** (amber), with the confidence on the next line. Nothing is ever green: no signals isn't the same as "safe to buy".
- **Suspicious signals.** Each one has a short explanation, a tag saying whether it **lowers the adjusted rating** or is **information only**, and **Examples** buttons that scroll to and highlight those reviews on the page.
- **Rating.** The adjusted rating (visible reviews only) is shown only when it differs from Amazon's average by 0.1 or more after rounding. Otherwise the panel says **"Rating unchanged"**. Only reviews flagged for **near-duplicate wording** or **incentivised phrases** can move it; the other four signals are information only.
- **Disclosed.** Amazon Vine reviews (labelled "Vine Customer Review of Free Product") are listed separately and not counted as suspicious.
- **Couldn't check.** Signals that could not be evaluated, and why, including how many reviews aren't in English (the wording checks are English-only). Nothing is silently skipped.

To include more reviews, open "See more reviews" yourself. FiveStarSift reads those pages only when you open them; it never loads pages or makes requests on its own.

## The six signals

Thresholds are in [`src/signals/config.js`](src/signals/config.js). They were fixed before validation and not tuned on the datasets.

| Signal | Fires when (on the visible reviews) | Changes the rating? |
|---|---|---|
| Burst of reviews | ≥10 dated reviews spanning ≥60 days, and ≥4 reviews and ≥30% of them fall within 3 days | No, information only |
| Near-duplicate wording | Two reviews of ≥6 words share ≥50% of their 3-word sequences (Jaccard) | Yes, weight 0.6 |
| Incentivised-review wording | A non-Vine review matches phrases like "in exchange for my honest review" or "the seller sent me" (see `INCENTIVE_PATTERNS`) | Yes, weight 0.6 |
| Star rating doesn't match the text | ≥4 stars with VADER sentiment ≤ −0.4, or ≤2 stars with sentiment ≥ 0.6, in ≥10% of reviews with ≥5 words | No, information only |
| Many 5-star reviews from unverified purchases | ≥5 non-Vine 5-star reviews, ≥40% of them unverified, and ≥25 points more than the other reviews | No, information only |
| Very short, generic reviews | ≥2 reviews and ≥25% of reviews have ≤12 words, ≥60% of them from a generic-praise word list | No, information only |

**Why only two signals change the rating (since v0.2).** Validation (below) gave no support for short-generic (lift 0.33, it fires more on genuine reviews) and only weak support for rating-vs-text; burst and unverified-share can't be validated at all. So those four are shown with their evidence but don't move the number. The v0.1 weights were burst 0.3, rating-vs-text 0.5, unverified 0.3, short-generic 0.4.

**Adjusted rating.** Each review's weight = product of (1 − weight) over the fired signals that flagged it. `delta = weighted visible average − plain visible average`, shrunk by `n / (n + 10)`, then added to Amazon's average (from the star breakdown, or the visible average if the breakdown can't be read). If no signal fires, the adjusted rating equals Amazon's.

## Tested on real pages

Four amazon.ae product pages saved in December 2026 (kept locally in the git-ignored `test/fixtures/real/`, not in this repo):

| Page | Reviews on page | Read | Reviews not in English | Panel |
|---|---:|---:|---:|---|
| Collagen powder | 13 (8 UAE + 5 other countries) | 13 | 1 | "No suspicious signals in 13 visible reviews", low confidence, "Rating unchanged" (Amazon 4.3) |
| 100W USB-C charger | 13 (8 + 5) | 13 | 2 | "No suspicious signals in 13 visible reviews", low confidence, "Rating unchanged" (Amazon 4.2) |
| Wireless earbuds | 5 | 5 | 2 | "No suspicious signals in 5 visible reviews", low confidence, "Rating unchanged" (Amazon 2.8); burst and unverified checks need more reviews |
| Phone stand | 1 | 1 | 1 | "No suspicious signals in 1 visible review", low confidence, "Rating unchanged" (Amazon 3.5); most checks need more reviews |

"Reviews on page" is an independent count of review blocks, dates and star icons in the whole saved document; all three matched the parser on every page. amazon.ae uses newer markup (`reviewTitle`, `reviewRichContentContainer`, and a separate "Top reviews from other countries" list); a synthetic copy of that structure (`test/fixtures/synthetic/product-page-ae.html`) keeps it under test in the repo.

### Untested in v0.2

- **"See more reviews" (all-reviews) pages on every store.** The parser supports them (`#cm_cr-review_list`), but only against synthetic pages built from older markup. No real all-reviews page has been saved and checked, and on amazon.ae they likely use the newer markup too.
- **Product pages on amazon.com, .co.uk, .ca, .com.au and .in.** Only amazon.ae product pages have been checked against real saved pages.
- **The extension running in real Chrome.** All real-page checks so far ran the extension's code on saved pages with jsdom; loading it unpacked in Chrome on live pages has not been done yet.
- **Amazon in Arabic or other non-English interface languages.** Not checked on real pages. Dates won't parse (the burst check is then skipped and reported under "Couldn't check"), and Amazon's star breakdown may not be read; "Verified Purchase" badges are recognised by their element, not their text, so they should still work.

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
- **Non-English text:** the wording checks only understand English. Reviews mostly in a non-Latin script (e.g. Arabic on amazon.ae) are counted and reported in "Couldn't check"; reviews in other Latin-script languages (Spanish, French…) are not detected and get English-only checks.
- **Non-English storefronts:** not supported. Dates in other languages are reported as unreadable rather than guessed.

### Credits and licences for the data

- **Salminen et al., "Fake Reviews Dataset"** (https://osf.io/tyue9/). Licensed CC BY 4.0, used unmodified; only derived statistics are published.
  - Salminen, J., Kandpal, C., Kamel, A. M., Jung, S.-G., & Jansen, B. J. (2022). *Creating and detecting fake reviews of online products.* Journal of Retailing and Consumer Services, 64, 102771.
- **Ott et al., Deceptive Opinion Spam Corpus v1.4.** Licensed **CC BY-NC-SA 3.0**; used locally only, never committed; only numbers are published.
  - Ott, M., Choi, Y., Cardie, C., & Hancock, J. T. (2011). *Finding deceptive opinion spam by any stretch of the imagination.* ACL-HLT 2011.
  - Ott, M., Cardie, C., & Hancock, J. T. (2013). *Negative deceptive opinion spam.* NAACL-HLT 2013.
  - The copy in Aston University's FOLD repository is labelled CC0. **That label is wrong**: the authors' own page and the `LICENSE` file in the corpus say CC BY-NC-SA 3.0.
- **Rayana & Akoglu Yelp datasets** (KDD 2015). No public licence; on request from the authors; local use only, numbers only (pending).

## Privacy

- **Reads only the page you're on.** The content script runs only on Amazon product pages (`/dp/`, `/gp/product/`) and all-reviews pages (`/product-reviews/`) on the six storefronts listed in [`extension/manifest.json`](extension/manifest.json). It reads reviews that Amazon has already rendered.
- **Sends nothing.** No `fetch`, XHR, WebSocket or beacon calls, no analytics, no remote code. A test ([`test/privacy.test.js`](test/privacy.test.js)) fails the build if any of these appear in the source or in the built bundle, including the bundled third-party code.
- **Stores one setting, in memory only.** Whether you pressed **Hide**, kept in `chrome.storage.session`. Chrome holds it in memory, never writes it to disk and clears it when Chrome closes, and Amazon's page can't read it. Nothing else is stored: no reviews, results or history, and no cookies, `localStorage`, `sessionStorage`, IndexedDB or `chrome.storage.local`/`sync`.
- **Asks for one permission: `storage`.** It's needed for that setting, and Chrome shows no install warning for it. There are no `host_permissions`; the content script runs only on the Amazon pages above. A small background script ([`extension/background.js`](extension/background.js)) exists only to let the content script use session storage. The privacy test checks that it makes no other calls.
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

`npm run build` empties `dist/` rather than deleting it, so it works while Chrome has the unpacked extension loaded (deleting the folder fails with EPERM on Windows).

**Layout:**
- `src/parser.js`: page → reviews
- `src/signals/`: the six signals
- `src/analyze.js`: adjusted rating
- `src/panel.js`: the UI
- `src/placement.js`: where the panel goes (beside the reviews, off the image and buy box)
- `src/prefs.js`: remembers Hide for the session
- `src/strings.js`: every user-facing string; a test enforces the "never say fake or detected" rule

**Licence:** MIT ([`LICENSE`](LICENSE)). Bundled third-party code: [VADER sentiment, JavaScript port](https://github.com/vaderSentiment/vaderSentiment-js), Apache-2.0; see [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
