# Changelog

All notable changes to FiveStarSift. Versions follow [Semantic Versioning](https://semver.org/).

## 1.0.0 (unreleased)

The first public release. Same checks and permissions as 0.3; this release is about installing it and reading the docs.

- **Release zips.** `npm run package` builds `fivestarsift-chrome-v1.0.0.zip` and `fivestarsift-firefox-v1.0.0.zip` (reproducible: the same source gives the same bytes) and prints a sha256 for each. Both were loaded fresh, Chrome in a new profile and Firefox 162 as a temporary add-on, and checked on synthetic test pages.
- **One version number.** Both manifests now take their version from `package.json`.
- **Panel placement.** The panel no longer covers Amazon's category bar, product image or buy box at 1920×1080 or 1366×768. If there isn't room it gets shorter (with its own scroll bar) or moves to another corner.
- **More compact panel.** Tighter spacing. The non-English note is one line ("2 not in English, wording checks skipped them") with the details a click away. The "See more reviews" hint is shorter.
- **Clearer rating line.** When the signals move the adjusted rating by less than 0.1, the panel says so ("Rating unchanged: the signals moved it by less than 0.1") instead of looking contradictory.
- **Docs.** A short README, with the long version in `docs/technical.md`. Also a demo GIF (`npm run demo`, recorded on a synthetic page), a privacy sweep of the whole git history (`docs/privacy-sweep.md`) and release notes.
- **No real review text in the repo.** The portal-layout fixture keeps Amazon's markup but its review titles and text are now invented, and the redaction script writes placeholders instead of real text. Real review text was also removed from the git history.
- **Tests.** No committed screenshot, synthetic page or redacted page contains real reviewer names or review text. Panel heights are checked at four screen sizes.

## 0.3.0 (2026-12-19)

- Every Amazon storefront (21) and both "See more reviews" layouts (`/product-reviews/` and `/portal/customer-reviews/`).
- Toolbar button for any other site: after a click, it reads the reviews the page publishes as schema.org data (`activeTab` + `scripting`, no host permissions).
- Firefox build (desktop 140+, Android 142+).
- Non-English reviews are left out of the wording checks, and the panel says so.
- **Hide** lasts for the browser session in Chrome and Firefox, through one internal message to the extension's own background script.
- Move the panel by its title bar (mouse, touch, or arrow keys); double-click to put it back.
- Redesigned panel that takes its colours, font and corner radius from the site, with WCAG AA contrast enforced.

## 0.2.0 (2026-12-14)

- amazon.ae support.
- Only near-duplicate wording and incentive phrases change the adjusted rating; the other signals are shown for information, following the validation results.
- The panel starts as a small pill, opens beside the reviews, and leads with a one-line verdict.

## 0.1.0 (2026-12-14)

- First version: six signals on the reviews visible on an Amazon product page, an adjusted rating, all computed locally.
