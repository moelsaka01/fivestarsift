# Privacy sweep before going public

Date: 2026-12-20. Scope: the whole repository, every commit on every ref, every file version (text and binary), every commit message, and every author and committer identity.

The first pass rewrote nothing. After your decisions, real review text was removed from the repo and from history; see **Decisions** and **History rewrite**.

## How

- [`scripts/privacy-sweep.mjs`](../scripts/privacy-sweep.mjs) (read-only): `node scripts/privacy-sweep.mjs <folder with saved pages>`. It walks `git rev-list --all --objects`, reads every blob with `git cat-file`, and reads every commit's metadata and message.
- **Real-page comparison.** The 9 saved real pages (the 5 in the git-ignored `test/fixtures/real/` and the 4 in the separate saved-pages folder outside the repo) were parsed to collect:
  - 34 reviewer names;
  - 19 review titles of three or more words;
  - 72 Amazon review IDs;
  - every run of six words from 74 real reviews.

  Every blob in history was searched for all of these.
- `git grep` over every commit for your name as shown in the saved pages' Amazon header, your Windows username, your email's local part, and the "Hello, …" / "Delivering to …" header text.
- `.gitignore` was checked with `git check-ignore -v` against sample paths.

Scanned: 13 commits, 251 unique blobs (198 text, 53 binary), 8.4 MB.

| Check | How | Result |
|---|---|---|
| Saved Amazon pages / HTML outside `test/fixtures/synthetic` or `redacted` | Every path in history | **None** |
| Anything ever committed under `test/fixtures/real/` or `real-web/` | Every path in history | Only `test/fixtures/real/README.md` (instructions) |
| Validation datasets (Ott, Yelp, Salminen) | Paths under `validation/data/` | **None** |
| Real reviewer names | 34 names, whole-word, every text blob and every binary's bytes | Only "Alex", see below |
| Real review titles and text | 19 titles and every six-word run, every text blob and commit message | First pass: the redacted portal fixture, one test, two v0.2 lines and one commit message. **None after the rewrite**; see below |
| Amazon review IDs | The 72 real IDs plus the `R` + 11–15 characters pattern | **None** (one false positive: the word "REPRODUCTION" in a licence) |
| Profile / account links | `amazon.*/gp/profile`, `/gp/customer-reviews/`, `amzn1.account` | **None** |
| Email addresses in files | Pattern, every blob | **None** |
| Email addresses in commit metadata | `git log --all` | Your personal address in every commit: kept, by your decision |
| Phone numbers | Pattern, every blob | **None** |
| API keys, tokens, private keys, `password=` | Common key formats (AWS, GitHub, OpenAI-style, Slack, Google, GitLab, PEM) | **None** |
| `.env`, key, cookie, HAR or MHTML files | Every path in history | **None** |
| Absolute paths showing a username | `C:\Users\…`, `/Users/…`, `/home/…`, every blob | **None** |
| Your name, Windows username, account header text | `git grep` over every commit | **None**. The GitHub handle `moelsaka01` appears only in the README's clone command |
| Image metadata (PNG text/EXIF chunks) | Every PNG version in history | **None** |
| Screenshots showing real pages | Every version of `scripts/screenshots.mjs` reads only `test/fixtures/synthetic/`; every committed PNG is one it makes | **None**. Checked by `test/no-real-data.test.js` on every run |
| Large blobs (> 300 KB) | Blob sizes | **None** |

## Decisions (2026-12-20)

1. **Commit email: kept.** Your personal address is the author and committer of every commit, and you're fine with it being public. Commits keep using it.
2. **Real review text: removed from the repo and from history.**
   - `test/fixtures/redacted/portal-reviews-ae.html` held the titles and text of 10 real reviews from an amazon.ae "See more reviews" page (names, links and review IDs were already removed). Its titles and text are now invented. The markup, star ratings, dates and Verified Purchase badges are unchanged, so the parser tests still prove the portal layout.
   - `test/portal-layout.test.js` quoted one real title and the start of one real review. It now asserts on the invented text.
   - Two short lines in v0.2's synthetic amazon.ae page were too close to real reviews (one verbatim, one a paraphrase). They were replaced in f82712b (9da164e before the rewrite), and are now also removed from history, together with that commit message's quotes of them.
   - `scripts/redact-portal-page.mjs` no longer copies titles or text: it writes placeholders and refuses to write output that contains any real title or text.
   - `test/no-real-data.test.js` now checks the redacted fixture against your saved pages too (no real title, no five-word run from a real review), as well as the synthetic pages.
   - The sweep now also checks commit messages for real titles and six-word runs.

   The history rewrite is described under **History rewrite** below.

## Not a problem

- **"Alex":** the invented synthetic reviewer "Alex P." has been there since the first commit, before any real page was saved. A real reviewer on one saved page is called "Alex" (first name only). This is a common first name, not real text.
- **Product IDs:** the real ASIN `B0C1GPZXN4` appears in two test files as a URL example. ASINs are public catalogue numbers, not personal data.

## .gitignore

Already ignored: `test/fixtures/real/*` (except its README), `test/fixtures/real-web/`, `validation/data/`, `dist/`, `dist-firefox/`, `node_modules/`.

Added in this sweep:
- `release/` and `*.zip` (release zips);
- `video-out/`, `recordings/`, `*.webm` and `*.wav` (recordings and large video in progress);
- `*_files/`, `*.mhtml`, `*.mht` and `*.har` (saved pages and browser captures anywhere);
- `.env` and `.env.*`.

## History rewrite

Done on 2026-12-20 with `git filter-repo`, after a full backup bundle of the repo was made outside the repo folder.

- Every past version of `test/fixtures/redacted/portal-reviews-ae.html` was replaced with the invented version.
- In every other file version, these were replaced:
  - the two v0.2 lines, with the invented text that replaced them in f82712b;
  - the real title and review opening quoted in old versions of `test/portal-layout.test.js` and of this file, with the invented ones.
- In one commit message (f82712b), the quotes of the two v0.2 lines were replaced by a description.
- Author, committer, dates and everything else are unchanged.
- The final file tree is byte-identical to the one before the rewrite (`9432592`).

**Checked before the force-push:**
- This sweep, run on the rewritten history against all 9 saved real pages (74 reviews, 19 titles, 34 names): **0 real titles and 0 six-word runs** in any file version or commit message. The only name match is the invented "Alex P." (see above).
- All tests pass on a fresh clone of the rewritten repo.

**Commit hashes.** 15 of 16 commits changed; only the first commit is the same. Any copy made before the rewrite (for example your own clone) still has the old commits and must be re-cloned, or reset with `git fetch` then `git reset --hard origin/main`.

| Before | After | Commit |
|---|---|---|
| `9432592` | `94aaac1` | Invent the redacted portal fixture's review text; redaction script never |
| `646ee5e` | `66348e9` | Give the all-fixtures wording test room on a busy machine; record the sw |
| `76576f6` | `1db06b6` | Launch prep for v1.0.0: release zips, short README, demo GIF, privacy sw |
| `0b97737` | `fca97b2` | Keep the taller panel off the header, image and buy box; make it compact |
| `9da164e` | `f82712b` | Make the rating wording consistent; keep real review text out of fixture |
| `41c58c2` | `968ad86` | Redesign the panel and match it to the site's look |
| `945eabf` | `2482988` | Let the user move the panel; open it next to the pill on a pill click |
| `1b0d978` | `c063bf1` | Read the /portal/customer-reviews/ "See more reviews" layout |
| `fedb932` | `8f6ee3e` | Hide lasts the browser session in Firefox too, via one internal message |
| `a3d447a` | `56867a8` | README: Firefox 162 test results; Hide lasts per page in Firefox |
| `58f7684` | `1cbc3fa` | v0.3: every Amazon store, "See more reviews" pages, toolbar button for o |
| `b19b891` | `867bc65` | Keep panel off the product image, pill always on screen, Windows build f |
| `9a84c40` | `d1fec65` | Panel starts as a pill, sits beside the reviews, neutral low-confidence  |
| `03a0c3f` | `7f06bbb` | Panel leads with a one-line verdict; rating shown only when it changes |
| `c9c834e` | `b017cef` | v0.2: amazon.ae support; only duplicate and incentive signals change the |
| `fb1b62c` | `fb1b62c` | FiveStarSift v0.1: local-only Amazon review signal checker |
