FiveStarSift explains warning signs in the reviews you're already looking at: near-duplicate wording, incentive phrases, star rating vs text, bursts of reviews, unverified 5-star reviews, and generic reviews. Each comes with example reviews you can jump to. It runs entirely in your browser and sends nothing anywhere.

Signals are hints, not proof. It never calls a review fake.

Not affiliated with, endorsed by, or sponsored by Amazon or any store.

**Watch:** [the 1-minute video](https://youtu.be/1r8YVMfMEDc) or [the Short](https://youtube.com/shorts/zckB8o4FH8I).

## Install

FiveStarSift isn't in the Chrome Web Store or Firefox Add-ons, so you load it yourself.

### Chrome, Edge, Brave, Opera

1. Download `fivestarsift-chrome-v1.0.0.zip` below and unzip it into a folder you'll keep (Chrome loads the extension from that folder each time it starts).
2. Go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder (the one that contains `manifest.json`).
5. Optional: pin FiveStarSift from the puzzle-piece menu so the toolbar button is visible.

### Firefox (140 or later)

1. Download `fivestarsift-firefox-v1.0.0.zip` below.
2. Go to `about:debugging#/runtime/this-firefox` (or `about:debugging` → **This Firefox**).
3. Click **Load Temporary Add-on…** and choose the zip file.

**A temporary add-on lasts until Firefox restarts.** After a restart, load it again. (A permanent install needs Mozilla's signing, which this release doesn't have.)

### Try it

Open an Amazon product page. A small **FiveStarSift** pill appears at the bottom left; scroll to the reviews or click it. On any other site, click the toolbar button.

## What's new in 1.0.0

- Release zips for Chrome and Firefox, built reproducibly, with checksums below.
- The panel no longer covers Amazon's category bar, product image or buy box at common screen sizes; it gets shorter or moves corner when space is tight.
- A more compact panel: a one-line non-English note and a shorter "See more reviews" hint.
- A clearer rating line when the signals change the rating by less than 0.1.

Full history: [CHANGELOG.md](https://github.com/moelsaka01/fivestarsift/blob/main/CHANGELOG.md).

## Privacy

Permissions: `storage` (remembers **Hide** for the browser session, in memory only), `activeTab` and `scripting` (check the current tab after you click the toolbar button), and site access to Amazon storefronts (show the pill automatically there). No host permissions, no access to all websites, no network requests.

## Limits

- The wording checks understand English only.
- It sees only the reviews visible on the page.
- Signals are hints, not proof. A small sample means low confidence.

## Checksums (sha256)

```
537e38c6560ee8bf30bd5e630cedfc441358ea0e45b0026a90daada3ad769421  fivestarsift-chrome-v1.0.0.zip
c8ddaef33c2175382d6f1dcb53673b166b2e728e58caa9dd0adf0bc9b9de42f9  fivestarsift-firefox-v1.0.0.zip
```
