# FiveStarSift

A free, open-source browser extension that explains warning signs in the reviews you're already looking at, without sending anything anywhere.

![FiveStarSift on a synthetic test page: the pill, the panel opening beside the reviews, a flagged check expanded, an example review highlighted, the panel moved, then hidden](docs/demo.gif)

<sub>Recorded on a synthetic test page (invented product and reviews), not a real store page.</sub>

**Watch:** [the 1-minute video](https://youtu.be/1r8YVMfMEDc) or [the Short](https://youtube.com/shorts/zckB8o4FH8I).

- **Plain-language signals.** Near-duplicate wording, incentive phrases, star rating vs text, bursts of reviews, and more, each with links to example reviews on the page.
- **Hints, not verdicts.** It never calls a review fake. It shows what it noticed, how sure it can be, and what it couldn't check.
- **Runs only where you are.** Amazon product and review pages automatically; any other site only when you click its toolbar button.
- **Private by design.** Everything runs in your browser. No account, no server, nothing sent.

Not affiliated with, endorsed by, or sponsored by Amazon or any store.

## Install

FiveStarSift isn't in the Chrome Web Store or Firefox Add-ons. Install it from a release zip on the [Releases](https://github.com/moelsaka01/fivestarsift/releases) page.

**Chrome, Edge, Brave, Opera**
1. Download `fivestarsift-chrome-vX.Y.Z.zip` and unzip it into a folder you'll keep.
2. Go to `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin FiveStarSift from the puzzle-piece menu so its toolbar button is visible.

**Firefox (140 or later)**
1. Download `fivestarsift-firefox-vX.Y.Z.zip`.
2. Go to `about:debugging#/runtime/this-firefox` and click **Load Temporary Add-on…**.
3. Choose the zip file.

A temporary add-on stays installed until Firefox restarts; load it again after a restart.

To build it yourself instead, see [Development](#development).

## How it works

On an Amazon product or "See more reviews" page, a small **FiveStarSift** pill appears at the bottom left. Scroll to the reviews, or click the pill, and a panel opens beside them. On other sites, click the toolbar button: it reads the reviews the page publishes as structured data (schema.org), and says so if there are none.

It runs six checks on the reviews that are visible:

| Check | What it looks for |
|---|---|
| Near-duplicate wording | Reviews that share most of their phrasing |
| Incentive phrases | "Received this free in exchange for my honest review" and similar, outside Amazon's labelled Vine programme |
| Rating vs text | Five stars with clearly negative text, or one or two stars with praise |
| Bursts of reviews | Many reviews landing within a few days |
| Unverified 5-star reviews | An unusually high share of 5-star reviews without "Verified Purchase" |
| Generic reviews | Very short reviews made of stock praise ("great product, works well") |

Each check shows how many reviews it flagged (with examples you can jump to), **none**, or that it **couldn't check** (for example, no dates on the page). Only near-duplicate wording and incentive phrases change the adjusted rating; the other four are shown for information, because testing on public datasets gave them little or no support. The panel also shows how many reviews it could see and how confident that makes it.

Thresholds, validation numbers and data credits are in [docs/technical.md](docs/technical.md).

## Privacy

- **Everything runs in your browser.** There's no server and no account. FiveStarSift makes no network requests: no analytics, no remote code. A test fails the build if any network call appears in the source or the built extension.
- **It reads only the page you're on.** It never opens other pages, clicks "See more reviews", or contacts Amazon or any other site.
- **It stores one thing:** whether you pressed **Hide**, as a true/false value in memory for the browser session. Nothing about reviews, products or your browsing is stored.

**Permissions, and why each is needed:**

| Permission | Why |
|---|---|
| `storage` | To remember **Hide** for the browser session (`storage.session`, kept in memory, cleared when the browser closes) |
| `activeTab` | When you click the toolbar button, to get temporary access to that one tab, and only until you leave the page |
| `scripting` | To run the review reader in that tab after your click |
| Site access to Amazon storefronts | To show the pill automatically on Amazon product and review pages (21 storefronts, listed in [`src/stores.js`](src/stores.js)) |

There are no host permissions and no "all websites" access. Full details: [docs/technical.md#privacy](docs/technical.md#privacy).

## Limits

- **The wording checks understand English only.** Reviews in other languages still count for stars and verified purchases, and the panel says how many it left out.
- **It only sees the reviews visible on the page**, usually the top 8 to 10. It doesn't load more.
- **Signals are hints, not proof.** Genuine reviews trigger them too, and a review can be fake without triggering any.
- **A small sample means low confidence**, and the panel says so.
- **If a store changes its layout**, the panel says "couldn't read reviews" instead of guessing.

## Development

Needs Node.js 20 or later.

```
npm install
npm test                # builds Chrome and Firefox, then runs all tests
npm run build           # Chrome, Edge, Brave, Opera → dist/
npm run build:firefox   # Firefox → dist-firefox/
npm run package         # both zips in release/, with their sha256
npm run check-release   # loads the Chrome zip fresh and checks it on synthetic pages
npm run demo            # records docs/demo.gif and docs/demo.mp4 (needs ffmpeg)
npm run privacy-sweep   # scans the whole git history for personal data
```

To load a build: in Chrome, **Load unpacked** → `dist/`; in Firefox, **Load Temporary Add-on…** → `dist-firefox/manifest.json`.

Code layout, test pages, validation and the remaining scripts: [docs/technical.md](docs/technical.md).

## Licence

MIT ([LICENSE](LICENSE)). Bundled third-party code: [VADER sentiment (JavaScript port)](https://github.com/vaderSentiment/vaderSentiment-js), Apache-2.0; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Validation data credits: Salminen et al. 2022 (CC BY 4.0) and Ott et al. 2011 and 2013 (CC BY-NC-SA 3.0, used locally only), details in [docs/technical.md](docs/technical.md).
