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
   - Two short lines in v0.2's synthetic amazon.ae page were too close to real reviews (one verbatim, one a paraphrase). They were replaced in 9da164e, and are now also removed from history, together with that commit message's quotes of them.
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

HISTORY_REWRITE_PLACEHOLDER
