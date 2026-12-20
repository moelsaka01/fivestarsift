# Privacy sweep before going public

Date: 2026-12-20. Scope: the whole repository, every commit on every ref, every file version (text and binary), every commit message, and every author and committer identity.

Nothing was rewritten or deleted. The findings that would need a history rewrite are listed under **Needs a decision** below.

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
| Real review titles and text | 19 titles and every six-word run, every text blob | The redacted portal fixture and the two v0.2 lines; see below |
| Amazon review IDs | The 72 real IDs plus the `R` + 11–15 characters pattern | **None** (one false positive: the word "REPRODUCTION" in a licence) |
| Profile / account links | `amazon.*/gp/profile`, `/gp/customer-reviews/`, `amzn1.account` | **None** |
| Email addresses in files | Pattern, every blob | **None** |
| Email addresses in commit metadata | `git log --all` | **Your personal address in all 13 commits**, see below |
| Phone numbers | Pattern, every blob | **None** |
| API keys, tokens, private keys, `password=` | Common key formats (AWS, GitHub, OpenAI-style, Slack, Google, GitLab, PEM) | **None** |
| `.env`, key, cookie, HAR or MHTML files | Every path in history | **None** |
| Absolute paths showing a username | `C:\Users\…`, `/Users/…`, `/home/…`, every blob | **None** |
| Your name, Windows username, account header text | `git grep` over every commit | **None**. The GitHub handle `moelsaka01` appears only in the README's clone command |
| Image metadata (PNG text/EXIF chunks) | Every PNG version in history | **None** |
| Screenshots showing real pages | Every version of `scripts/screenshots.mjs` reads only `test/fixtures/synthetic/`; every committed PNG is one it makes | **None**. Checked by `test/no-real-data.test.js` on every run |
| Large blobs (> 300 KB) | Blob sizes | **None** |

## Needs a decision (nothing changed)

1. **Your personal email address is the author and committer of all 13 commits.** It becomes visible to anyone once the repo is public: in `git log`, in each commit's `.patch` URL on GitHub, and through the API. To change it you would rewrite all 13 commits with your GitHub noreply address, then force-push. For future commits only, without a rewrite:
   - `git config user.email <id>+moelsaka01@users.noreply.github.com` in your clone (the ID is shown at github.com/settings/emails);
   - "Block command line pushes that expose my email" in the same settings.
2. **The redacted portal fixture holds 10 real reviews' text.** This is `test/fixtures/redacted/portal-reviews-ae.html` (commit 1b0d978, still at HEAD).
   - Kept: the titles, review text, dates, star ratings and Verified Purchase marks of 10 real reviews from the amazon.ae "See more reviews" page.
   - Removed: names, avatars, profile links and all other links. Review IDs were replaced with `RPORTAL01–10`.
   - `test/portal-layout.test.js` also quotes the start of one real review ("Charger stopped working after eight months").

   This is what you asked for at the time ("keep only the structure and the review text needed"). The text is still other people's writing, and it would be published. The options:
   - **Keep it.** No names or links, and the text matches what's on Amazon's public page.
   - **Replace the text with invented text from now on.** Same structure and star ratings; the tests keep passing. The real text stays in history.
   - **Replace it and rewrite history** (force push). This can be combined with option 1.

## Already decided, no action

- The two short review lines from v0.2 stay in history: one line verbatim and one close paraphrase of real reviews (not repeated here). They are in old versions of `test/fixtures/make-synthetic.mjs` and `product-page-ae.html` (commits c9c834e to 41c58c2), and were replaced in 9da164e.
- "Alex": the invented synthetic reviewer "Alex P." has been there since the first commit, before any real page was saved. A real reviewer on one saved page is called "Alex" (first name only). It's a coincidence of a common first name.
- Product IDs: the real ASIN `B0C1GPZXN4` appears in two test files as a URL example. ASINs are public catalogue numbers, not personal data.

## .gitignore

Already ignored: `test/fixtures/real/*` (except its README), `test/fixtures/real-web/`, `validation/data/`, `dist/`, `dist-firefox/`, `node_modules/`.

Added in this sweep:
- `release/` and `*.zip` (release zips);
- `video-out/`, `recordings/`, `*.webm` and `*.wav` (recordings and large video in progress);
- `*_files/`, `*.mhtml`, `*.mht` and `*.har` (saved pages and browser captures anywhere);
- `.env` and `.env.*`.

## Re-run after the launch-prep commit (76576f6)

14 commits, 276 blobs. The new commit adds nothing personal:
- `docs/demo.gif` (1.0 MB) and `docs/demo.mp4` (0.7 MB) exceed the 300 KB flag. Both were recorded on the synthetic demo page only.
- Two "phone number" matches in `scripts/video/sample-frames.mjs` are SVG `viewBox` numbers.
- The email-, path- and review-ID-shaped matches in this file are the search patterns and the noreply example above, not real data.
- Everything else is the items listed above.
