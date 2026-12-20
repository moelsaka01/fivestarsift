# FiveStarSift: technical details

The long version of the [README](../README.md): every place it runs, how the panel is placed and themed, the exact thresholds, real-page testing, validation numbers and data credits, privacy details and the code layout.

## Screenshots

These are rendered on **synthetic test pages** (invented products and reviews that copy Amazon's markup), not on real Amazon pages.

| Product page on load: a pill, buy box uncovered | Pill clicked at the top: panel below the image, clear of the buy box | Reviews scrolled into view: panel beside them |
|---|---|---|
| ![Pill on page load](screenshot-page-load-pill.png) | ![Opened by a click at the top](screenshot-click-at-top.png) | ![Low confidence](screenshot-product-low-confidence.png) |

| Suspicious signals on an all-reviews page, one check expanded | Layout changed: fails visibly | No reviews yet |
|---|---|---|
| ![Signals](screenshot-signals.png) | ![Couldn't read reviews](screenshot-cant-read.png) | ![No reviews](screenshot-no-reviews.png) |

| amazon.de: reviews not in English are said so up front | Another site, toolbar button: schema.org reviews | Another site with no machine-readable reviews | Phone width (380px) |
|---|---|---|---|
| ![Not in English](screenshot-not-english.png) | ![Other site](screenshot-other-site.png) | ![No machine-readable reviews](screenshot-other-site-none.png) | ![380px wide](screenshot-phone-380.png) |

The panel takes its colours, font and corner radius from the page it's on. Four invented store styles ([`scripts/make-theme-pages.mjs`](../scripts/make-theme-pages.mjs)):

| Light store | Dark store | Orange-accent store, serif font | Transparent `<body>` on a beige page |
|---|---|---|---|
| ![Light store](screenshot-theme-light.png) | ![Dark store](screenshot-theme-dark.png) | ![Orange store](screenshot-theme-orange.png) | ![Transparent store](screenshot-theme-transparent.png) |

## Platforms

| Browser | Status |
|---|---|
| Chrome, Edge, Brave, Opera on Windows, macOS, Linux | Supported: load `dist/` unpacked. Developed and checked in Chrome on Windows; the others are Chromium browsers that load the same folder but haven't been tried. |
| Firefox desktop (140+) | Supported: `npm run build:firefox`, then load `dist-firefox/`. Checked in Firefox 162 on Windows (December 2026) on local copies of the synthetic test pages: loads as a temporary add-on with exactly the three permissions; pill, auto-open, Hide, the amazon.de and "See more reviews" pages, "couldn't read reviews", and the toolbar button all work, and so does moving the panel (mouse and touch drags, arrow keys, staying inside the window when it's resized, double-click to reset). **Hide** lasts for the browser session, as in Chrome. Mozilla's `addons-linter` passes with no errors or warnings. |
| Firefox for Android (142+) | Same `dist-firefox/` build. The panel fits a 380px-wide screen, checked in Chrome and in Firefox's engine. Not tried on a phone; a temporary install there needs `web-ext` and USB debugging. |
| Chrome for Android | Not possible: Chrome for Android doesn't run extensions, and Google has said it has no plans to add them. |
| Safari (macOS, iOS, iPadOS) | Not yet (needs a Mac and an Apple developer account). |

## Install (developer mode)

1. Install Node.js 20 or later and Git.
2. Get the code and build it:
   ```
   gh repo clone moelsaka01/fivestarsift
   cd fivestarsift
   npm install
   npm run build
   ```
   This creates a `dist` folder containing `manifest.json`, `content.js`, `ondemand.js`, `background.js` and `icons/`.
3. In Chrome (or Edge, Brave, Opera), go to `chrome://extensions`, turn on **Developer mode** (top right), click **Load unpacked**, and choose the `dist` folder. Pin the FiveStarSift icon from the puzzle-piece menu so the toolbar button is visible.
4. Open an Amazon product page on any of the storefronts listed under [Where it works](#where-it-works). A small **FiveStarSift** pill sits at the bottom left. Scroll down to the reviews and the panel opens beside them (or click the pill). **Hide** turns it back into the pill for the rest of the browser session.
5. On any other site, click the FiveStarSift toolbar button to check that page.
6. After pulling changes, run `npm run build` again and click the reload icon on the FiveStarSift card in `chrome://extensions`, then reload the tab.

**Firefox:** run `npm run build:firefox`, go to `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `dist-firefox/manifest.json`. It stays loaded until Firefox restarts. If the pill doesn't appear on Amazon, open `about:addons` → FiveStarSift → **Permissions** and check that the Amazon sites are allowed (Firefox lets you switch site access off per extension; the toolbar button works either way).

## Where it works

- **Amazon, automatically.** Product pages (`/dp/`, `/gp/product/`), "See more reviews" pages (`/product-reviews/` and `/portal/customer-reviews/`) on 21 storefronts: amazon.com, .co.uk, .ca, .com.au, .in, .ae, .sa, .eg, .de, .fr, .it, .es, .nl, .se, .pl, .com.tr, .co.jp, .com.mx, .com.br, .sg and .com.be. The list is in [`src/stores.js`](../src/stores.js).
- **Amazon in other languages.** The stars, star breakdown and "Verified Purchase" badges are read in every storefront's language. The wording checks (near-duplicates, incentive phrases, rating vs text, generic reviews) only understand English, so reviews in other languages are left out of them, and the panel says so right under the headline: "7 of 8 reviews aren't in English…", and the headline adds "(wording checked in 1 of 8)". If none are in English, the headline itself says **"Wording not checked: none of the 8 visible reviews are in English"**, and so does the pill. Review dates are read in English only, so on other storefronts the burst check is usually listed under "Couldn't check".
- **Any other website, one click.** Click the FiveStarSift toolbar button and it reads the reviews the page publishes as schema.org data (`Review` and `AggregateRating`, in JSON-LD or microdata: the structured data shops add for search engines). It doesn't guess reviews from the page's layout: if there is none, it says **"No machine-readable reviews on this page"**. If there's only an overall rating, it says so and checks nothing. Sites usually publish only a handful of reviews this way, often without dates or verified-purchase flags, so expect "low confidence" and more under "Couldn't check". It never runs on a site you haven't clicked it on, and browser pages and extension stores are off limits.

### Sites checked for schema.org reviews (December 2026)

Each page was opened once; the results come from [`scripts/check-schema-sites.mjs`](../scripts/check-schema-sites.mjs) run on the saved structured data (kept locally in the git-ignored `test/fixtures/real-web/`).

| Site | What it publishes | FiveStarSift shows |
|---|---|---|
| Allrecipes (recipe) | 20 reviews with dates + overall rating | 20 reviews read, no suspicious signals, medium confidence; unverified check skipped (no purchase flags) |
| Best Buy (product) | 5 reviews without dates + overall rating | 5 reviews read, no suspicious signals, low confidence; burst and unverified checks skipped |
| IMDb (film) | 1 review + overall rating (out of 10, shown as 4.65 out of 5) | 1 review read, low confidence; most checks need more reviews |
| Apple App Store, Google Play, IKEA, Goodreads, Rotten Tomatoes | Overall rating only | the overall rating, nothing to check |
| BBC Good Food (recipe), GitHub, Wikipedia | No reviews or ratings in schema.org | "No machine-readable reviews on this page" |
| Trustpilot, Yelp | Not checked: both refused the page to an automated check (Yelp showed a bot check) | — |

## Where it appears on Amazon

- **On page load it's a pill, never a panel.** It sits at the bottom left, away from the price and Add to Cart, and its label gives the result: "FiveStarSift · 2 signals", "FiveStarSift · no signals, low confidence", "FiveStarSift · no reviews", or, in red, "FiveStarSift · couldn't read reviews".
- **It opens by itself only when the reviews section scrolls into view**, and only once per page. On pages with no reviews it never opens by itself. Clicking the pill always opens it.
- **It never covers Amazon's header and navigation, the product image or the buy box.** Before opening it checks where the header and category bar (`#navbar-main`, `#nav-subnav`), the product image (`#imageBlock`, `#main-image-container`, `#imgTagWrapperId`), the price and Add to Cart are on screen, and only uses a spot that's clear of all of them. It may make itself shorter (down to 200px, then it scrolls) to fit below the image. If nowhere is clear, it doesn't open by itself; it stays a pill and tries again as you scroll.
- **Where it goes when it opens by itself** (or from the toolbar button), in order of preference:
  1. beside the reviews column, not over it (on a product page that's the star-breakdown column on the left; on an all-reviews page whichever side has more room);
  2. the bottom-left corner;
  3. a free gap between the areas it avoids, e.g. between the image and the buy box at the top of the page (shortened to stay below the price);
  4. the bottom-right corner.

  It's 300px wide, narrower if the gap is.
- **Clicking the pill opens it right above the pill**, so the two are never on opposite sides of the screen. It makes itself shorter to stay clear of the product image and buy box; only if even a 200px panel there would cover them does it open in one of the spots above instead. If none of those has 200px free, it opens where there's the most free room and makes itself that short (it scrolls inside) rather than cover anything. Only a window with not even 96px free anywhere makes it overlap, by as little as possible.
- **The pill stays put.** It stays visible while the panel is open; clicking it again closes the panel (for this page only; **Hide** remembers).
- **You can move it.** Drag the panel by its title bar (the "FiveStarSift" bar; the cursor shows a hand) with a mouse, a finger or a pen. **Hide** and the panel's content don't start a drag. Or click or Tab to the title bar and use the arrow keys: 10px per press, 50px with Shift. It always stays inside the window and off the page's scrollbar, also when you resize the window. Once you've moved it, FiveStarSift stops repositioning it on that page; double-click the title bar to put it back in its automatic spot. The position isn't remembered: the next page starts in the automatic spot again.
- **The pill is on screen from the start.** It's added as soon as the page's HTML has loaded (`document_end`), outside Amazon's `<body>` so Amazon's scripts can't remove or move it, and on top of the page. During the first few seconds it checks that nothing covers it (a cookie bar, a chat button); if something does, it moves up above it.
- **Hide is remembered for the browser session.** After **Hide**, it stays a pill on every Amazon page, in every tab, until you click the pill again or close the browser.

## What it shows

Top to bottom:

- **Header.** The FiveStarSift mark (a star over sieve lines) and name, and **Hide**. It's also the handle for moving the panel: drag it, or focus it and use the arrow keys (Shift for bigger steps); double-click it to put the panel back.
- **Three tiles.** **Reviews** (how many are visible), **Signals** (how many fired; amber when there are any, neutral at 0) and **Confidence** (Low, Medium or High, with a three-part meter).
- **Verdict.** One line. With fewer than 20 visible reviews (an Amazon product page shows only about 8–13, so almost always), the confidence is part of it: **"Only 8 reviews visible, low confidence: no suspicious signals"** or **"Only 8 reviews visible, low confidence: 2 suspicious signals found"**. With 20 or more: **"No suspicious signals in 34 visible reviews"** or **"2 suspicious signals found"**, with the confidence in its tile. The line is in the normal text colour; amber is kept for the Signals tile and the checks that fired. Nothing is ever green: no signals isn't the same as "safe to buy".
- **Checks.** One row for every check, in the same order every time. A check that found nothing says **none** next to a neutral icon. One that fired has an amber icon and a count such as **3 of 11**; click it to see the explanation, a tag saying whether it **counts toward the adjusted rating** or is **information only**, and **Examples** buttons that scroll to and highlight those reviews on the page. A check that couldn't run says **couldn't run** and why (for example, the reviews aren't in English, or there are too few dated reviews).
- **Rating.** The adjusted rating (visible reviews only) is shown only when it differs from Amazon's average by 0.1 or more after rounding. Otherwise the panel says **"Rating unchanged · Amazon shows 4.2"**, or, if signals that count toward it fired but moved it by less than 0.1, **"Rating unchanged: the signals moved it by less than 0.1 · Amazon shows 4.6"**. Only reviews flagged for **near-duplicate wording** or **incentivised phrases** can move it; the other four signals are information only.
- **Disclosed.** Amazon Vine reviews (labelled "Vine Customer Review of Free Product") are listed separately and not counted as suspicious.
- **Not in English.** If some visible reviews aren't in English, a one-line note right under the headline says so ("2 not in English, wording checks skipped them"); click it for the full explanation.
- **Couldn't check.** Anything else that could not be read, and why. Nothing is silently skipped.
- **Footer.** "Signals are hints, not proof. Everything is computed in your browser; nothing is sent anywhere."

If the reviews can't be read, the panel shows a red **"Couldn't read reviews on this page"** card with the reason, and no tiles, checks or rating. A product with no reviews gets a neutral **"No reviews yet"** card. The pill at the bottom uses the same style: the mark, a short status, an amber dot when signals fired, and red when the reviews couldn't be read.

### Looking like the site, without pretending to be it

When the panel is created, FiveStarSift reads a few computed styles from the page, in your browser and read-only: the background colour behind the page, the main text colour, the font names, a typical button or card corner radius, and the most common link colour (or a primary button's colour). From those it sets the panel's colours as CSS variables inside its own Shadow DOM, so the site's CSS can't reach the panel.

- **Light or dark** follows the page's background brightness. If `<body>` and `<html>` are transparent, it looks at what's painted at nine points across the window, skipping see-through overlays such as a dimmed popup backdrop; where nothing is painted it uses the browser's own background (white, unless the page opts into dark mode with `color-scheme`).
- **Every text colour passes WCAG AA** (4.5:1) against the panel's backgrounds. A site colour that fails has its lightness adjusted until it passes; if the result still fails anywhere, the whole panel falls back to a neutral built-in light or dark theme.
- **Fixed, never taken from the site:** amber for signals (with darker-background variants) and red for "couldn't read". Nothing is green, and a green site accent is replaced with a neutral blue.
- **Always FiveStarSift's own:** the mark, its own border and shadow, and no logos, images or text from the site. Corners are kept between 4 and 16px.
- **Fonts by name only.** It uses the site's font names (sanitised) followed by `system-ui`; it never loads a font file or anything else.
- **Re-checks** when the page switches between light and dark (a class or theme attribute on `<html>`/`<body>`, or the system setting changing).

To include more reviews, open "See more reviews" yourself. FiveStarSift reads those pages only when you open them; it never loads pages or makes requests on its own.

## The six signals

Thresholds are in [`src/signals/config.js`](../src/signals/config.js). They were fixed before validation and not tuned on the datasets.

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

Four amazon.ae product pages and one "See more reviews" page, saved in December 2026 (kept locally in the git-ignored `test/fixtures/real/`, not in this repo):

| Page | Reviews on page | Read | Reviews not in English | Panel |
|---|---:|---:|---:|---|
| Collagen powder | 13 (8 UAE + 5 other countries) | 13 | 1 | "No suspicious signals in 13 visible reviews", low confidence, "Rating unchanged" (Amazon 4.3) |
| 100W USB-C charger | 13 (8 + 5) | 13 | 2 | "No suspicious signals in 13 visible reviews", low confidence, "Rating unchanged" (Amazon 4.2) |
| Wireless earbuds | 5 | 5 | 2 | "No suspicious signals in 5 visible reviews", low confidence, "Rating unchanged" (Amazon 2.8); burst and unverified checks need more reviews |
| Phone stand | 1 | 1 | 1 | "No suspicious signals in 1 visible review", low confidence, "Rating unchanged" (Amazon 3.5); most checks need more reviews |
| 100W USB-C charger, "See more reviews" (`/portal/customer-reviews/`) | 10 | 10 | 0 | "1 suspicious signal found" in 10 visible reviews, low confidence: very short, generic reviews (3 of 10), information only; "Rating unchanged" (Amazon 4.2) |

"Reviews on page" is an independent count of review blocks, dates and star icons in the whole saved document; all three matched the parser on every page. amazon.ae uses newer markup (`reviewTitle`, `reviewRichContentContainer`, and a separate "Top reviews from other countries" list); a synthetic copy of that structure (`test/fixtures/synthetic/product-page-ae.html`) keeps it under test in the repo.

The "See more reviews" page at `/portal/customer-reviews/` uses a different layout again: no `data-hook` markers; each review is marked `data-testid="arp-review"` (with `arp-review-stars`, `-title`, `-date`, `-verified`, `-body` inside), and the star rating is only in an `aria-label` ("5.0 out of 5 stars"). The parser tries these after the `data-hook` selectors, so product and `/product-reviews/` pages read exactly as before (checked field by field on the four saved product pages and every synthetic page). A trimmed, redacted copy of the real page is in the repo as `test/fixtures/redacted/portal-reviews-ae.html`: [`scripts/redact-portal-page.mjs`](../scripts/redact-portal-page.mjs) keeps only the structure the parser reads and the review text, drops reviewer names, avatars, every link target and the Helpful/Report buttons, and replaces Amazon's review ids with made-up ones.

### Known gaps in v1.0

- **"See more reviews" pages.** The amazon.ae `/portal/customer-reviews/` layout is checked against one real saved page (the first 10 reviews). Reviews added by **Load more reviews** should be read too, since the panel re-reads when the page changes, but that hasn't been checked on a live page yet. If a "See more reviews" page uses yet another layout, the panel says "Couldn't read reviews on this page" instead of guessing.
- **Product pages on every store except amazon.ae.** Only amazon.ae product pages have been checked against real saved pages (and live in Chrome). The other 20 storefronts are matched and their languages handled, but checked only on synthetic pages (an amazon.de one is in the repo).
- **Firefox: the toolbar button on Firefox's own `about:` pages does nothing visible.** On other pages it can't run (e.g. addons.mozilla.org) it shows the "!" badge and explains why, as in Chrome.
- **Firefox on a real Amazon page and on Android.** The Firefox checks used local copies of the synthetic pages, not live Amazon, and no phone.

## When Amazon's layout changes

The parser ([`src/parser.js`](../src/parser.js)) never reports an empty-but-successful result. Every page ends in one of:

- `ok`: reviews read. Partial problems are listed under "Couldn't check" (e.g. dates unreadable, so bursts aren't checked).
- `no-reviews`: a recognised reviews section says there are none.
- `not-found` / `unreadable`: the panel shows **"Couldn't read reviews on this page"** and no rating.

Specific guards:
- If more than 20% of reviews are missing their rating or text, the page is unreadable.
- If ≥8 reviews are read and none has a "Verified Purchase" badge, the badge selector is assumed broken, and the unverified check is skipped rather than firing.
- "No customer reviews" text anywhere else on the page (scripts, other widgets) is ignored, so it can't hide a missing section.

There are tests for each of these cases.

## Validation

Full numbers: [`validation/RESULTS.md`](../validation/RESULTS.md). Method and dataset details: [`validation/README.md`](../validation/README.md).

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
- **Non-English text:** the wording checks only understand English, so non-English reviews are left out of them and the panel says how many. Language is detected from script and common function words (`src/language.js`); on the English Salminen and Ott corpora it wrongly calls 36 of 42,032 reviews non-English (0.09%, mostly ones actually in Spanish), so a very few English reviews may be skipped.
- **Non-English dates:** reported as unreadable rather than guessed, so the burst check is skipped on most non-English storefronts.

### Credits and licences for the data

- **Salminen et al., "Fake Reviews Dataset"** (https://osf.io/tyue9/). Licensed CC BY 4.0, used unmodified; only derived statistics are published.
  - Salminen, J., Kandpal, C., Kamel, A. M., Jung, S.-G., & Jansen, B. J. (2022). *Creating and detecting fake reviews of online products.* Journal of Retailing and Consumer Services, 64, 102771.
- **Ott et al., Deceptive Opinion Spam Corpus v1.4.** Licensed **CC BY-NC-SA 3.0**; used locally only, never committed; only numbers are published.
  - Ott, M., Choi, Y., Cardie, C., & Hancock, J. T. (2011). *Finding deceptive opinion spam by any stretch of the imagination.* ACL-HLT 2011.
  - Ott, M., Cardie, C., & Hancock, J. T. (2013). *Negative deceptive opinion spam.* NAACL-HLT 2013.
  - The copy in Aston University's FOLD repository is labelled CC0. **That label is wrong**: the authors' own page and the `LICENSE` file in the corpus say CC BY-NC-SA 3.0.
- **Rayana & Akoglu Yelp datasets** (KDD 2015). No public licence; on request from the authors; local use only, numbers only (pending).

## Privacy

- **Reads only the page you're on.** The content script runs automatically only on Amazon product and "See more reviews" pages on the 21 storefronts listed in [`extension/manifest.json`](../extension/manifest.json). It reads reviews that Amazon has already rendered.
- **Other sites only when you click.** On any other page nothing from FiveStarSift runs until you click its toolbar button. The click gives it temporary access to that one tab (`activeTab`), and it then injects its reader with `scripting.executeScript`. The access ends when you leave the page. The reader only parses the schema.org data in the page; it never runs the page's scripts.
- **Sends nothing.** No `fetch`, XHR, WebSocket or beacon calls, no analytics, no remote code. A test ([`test/privacy.test.js`](../test/privacy.test.js)) fails the build if any of these appear in the source or in the built bundle, including the bundled third-party code.
- **Stores one setting, in memory only.** Whether you pressed **Hide**: one true/false value, kept by FiveStarSift's background script in `storage.session`. The browser holds it in memory, never writes it to disk and clears it when it closes, and the page can't read it. Nothing else is stored: not where you moved the panel (that lives only in the page's memory and is gone when you leave the page), no reviews, results or history, and no cookies, `localStorage`, `sessionStorage`, IndexedDB or `storage.local`/`sync`.
- **One internal message, and only one.** The script on the page can't use storage itself (Firefox doesn't allow it), so it asks the background script "is Hide on?" or "set Hide to true/false" ([`src/messages.js`](../src/messages.js)). The background answers only that exact message, only from FiveStarSift's own script in the top frame of a tab, and ignores everything else. The page can't send or read it: there's no `externally_connectable`, no listener for other extensions, and no `postMessage`. The privacy test fails if any other message, sender or receiver appears in the source or the built bundles, and it was checked by planting six different rogue messages.
- **Three permissions: `storage`, `activeTab`, `scripting`.** `storage` is for the Hide setting; `activeTab` and `scripting` let the toolbar button check the current tab after a click. Chrome shows no install warning for any of the three. There are no `host_permissions`, no `optional_permissions` and no `<all_urls>`, so Chrome never shows "Read and change all your data on all websites". The only site access is the Amazon content script, which Chrome lists as access to the Amazon sites; you can see exactly what it has on the extension's **Details** page in `chrome://extensions` (the "Permissions" and "Site access" sections). The background script ([`src/background.js`](../src/background.js)) does two things: it keeps the Hide setting, and it injects the reader when you click the button. The privacy test runs the built script and checks that it injects nothing until a click, only into the clicked tab, answers only the Hide message, and makes no other calls.
- **Reads the page's look, locally.** To match the panel to the site it reads a handful of computed styles (`getComputedStyle`) from the page, read-only. They're used to colour the panel and are never stored or sent; no new permission, message or storage is involved.
- **Never acts on your behalf.** It doesn't load other pages, click "See more reviews", or make requests to Amazon or any other site.
- **Test pages you save stay on your machine.** They live in `test/fixtures/real/` and `test/fixtures/real-web/`, which are git-ignored because they contain other people's reviews and may show your name or address. The one page built from a real one is `test/fixtures/redacted/portal-reviews-ae.html`: the markup, stars, dates and badges of a saved "See more reviews" page, with reviewer names, profile links and review ids removed by [`scripts/redact-portal-page.mjs`](../scripts/redact-portal-page.mjs) and every title and review text replaced with invented text. The script refuses to write output that still contains a name, link, id or real text, and `test/no-real-data.test.js` checks the committed page against your saved pages.
- **Same rules in Firefox.** The Firefox build uses the same code and the same three permissions, and declares that it collects no data (`data_collection_permissions: none`). The privacy test checks both builds.

## Development

```
npm install
npm test               # builds both browsers, then runs all tests (Vitest + jsdom)
npm run build          # Chrome/Edge/Brave/Opera → dist/
npm run build:firefox  # Firefox → dist-firefox/
npm run fixtures       # regenerates the synthetic test pages
node scripts/make-theme-pages.mjs             # regenerates the four synthetic store-style pages
node scripts/inspect.mjs test/fixtures/real   # what the parser reads from your saved pages
node scripts/redact-portal-page.mjs <saved page> <out.html>   # redacted fixture from a saved "See more reviews" page
node scripts/check-schema-sites.mjs           # what the toolbar button reads from pages in test/fixtures/real-web
npm run validate       # validation (needs datasets in validation/data/)
npm run screenshots    # re-renders docs/*.png with your installed Chrome (headless)
npm run package        # release/fivestarsift-{chrome,firefox}-vX.Y.Z.zip (reproducible), prints each sha256
npm run check-release  # loads the Chrome zip into a fresh profile, checks it on synthetic pages, all requests answered locally
npm run demo           # records docs/demo.gif and docs/demo.mp4 on a synthetic page (Playwright's Chromium + ffmpeg)
npm run video          # voices the script with Orpheus (local), mixes music, renders video-out/fivestarsift-{youtube,shorts}.mp4 and the thumbnail (see docs/video/)
npm run video:samples  # still frames of both layouts at a few moments (video-out/stills/)
npm run privacy-sweep  # scans every commit and blob for personal data; see docs/privacy-sweep.md
```

`check-release` and `demo` use Playwright's Chromium (`npx playwright install chromium`), because branded Chrome no longer loads unpacked extensions from the command line. If that Chromium won't start, set `FSS_CHROMIUM` to another Chromium's `chrome.exe`.

`npm run build` empties `dist/` rather than deleting it, so it works while Chrome has the unpacked extension loaded (deleting the folder fails with EPERM on Windows).

**Layout:**
- `src/content.js` → `src/app.js`: runs on Amazon pages; `src/ondemand.js`: injected on a toolbar click
- `src/background.js`: the toolbar click; `src/ext.js`: `chrome.*` / `browser.*`
- `src/parser.js`: Amazon page → reviews; `src/schema.js`: schema.org data → reviews
- `src/stores.js`: the Amazon storefronts and URL patterns; `scripts/manifest.mjs` builds both manifests from them
- `src/language.js`: is a review in English?
- `src/signals/`: the six signals
- `src/analyze.js`: adjusted rating
- `src/panel.js`: the UI (header, tiles, checklist, rating, footer, pill), including moving the panel by its title bar or the arrow keys
- `src/theme.js`: reads the page's colours, font and radius, enforces contrast, and builds the panel's CSS variables
- `src/placement.js`: where the panel goes (beside the reviews or above the pill, off the header, image and buy box, shortened if need be) and keeping a moved panel inside the window
- `src/prefs.js`: remembers Hide for the session; `src/messages.js`: the one message it sends to the background script
- `src/strings.js`: every user-facing string; a test enforces the "never say fake or detected" rule

**Licence:** MIT ([`LICENSE`](../LICENSE)). Bundled third-party code: [VADER sentiment, JavaScript port](https://github.com/vaderSentiment/vaderSentiment-js), Apache-2.0; see [`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).
