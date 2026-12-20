# Launch posts (drafts)

Drafts; the user posts them. Video: https://youtu.be/1r8YVMfMEDc (Short: https://youtube.com/shorts/zckB8o4FH8I).

Rules followed: first person, no hype, no "AI-powered", never "fake detector" or "detects fakes", signals are hints.

---

## Show HN

**Title** (75 characters):

> Show HN: FiveStarSift – an extension that explains warning signs in reviews

**URL:** https://github.com/moelsaka01/fivestarsift

**First comment:**

> I used Fakespot for years. When it shut down in 2025 I missed having a second opinion on review pages, but I didn't want another service that sends my browsing to a server. So I built a small open-source extension for Chrome and Firefox that does it all in the browser.
>
> **What it does.** On an Amazon product or reviews page it reads the reviews that are already visible and runs six checks: near-duplicate wording, incentive phrases ("received this free for my honest review"), star rating vs text, bursts of reviews on the same days, a high share of unverified 5-star reviews, and very short generic reviews. Each check says what it found, links to example reviews on the page, or says it couldn't check (no dates, too few reviews). On other sites it runs only when you click its button, and reads the reviews the page publishes as schema.org data.
>
> **How.** Plain JavaScript, Manifest V3. Near-duplicates use word 3-gram overlap, rating vs text uses the VADER sentiment lexicon, and the rest are counts and thresholds. Thresholds are fixed in one config file, and I set them before testing.
>
> **Limits, honestly.** These are hints, not proof, and it never calls a review fake. I tested the checks on two public research datasets. Near-duplicates and incentive phrases held up, so only those two change the adjusted rating. "Generic reviews" actually fired more often on genuine reviews, so it's shown for information only. Bursts and unverified share can't be tested on those datasets at all. The wording checks are English-only. It only sees the 8–10 reviews on the page, so confidence is usually low, and it says so. If Amazon changes its layout, it shows "couldn't read reviews" rather than guessing.
>
> **Privacy.** No server, no account, no network requests. A test fails the build if a fetch, XHR, WebSocket or beacon appears anywhere in the bundle. The only stored data is whether you pressed Hide, kept in memory for the browser session. Permissions: `storage`, `activeTab`, `scripting`, plus the Amazon content script. No host permissions.
>
> It's not in the Chrome Web Store or Firefox Add-ons yet; you load it unpacked from the release zip.
>
> I'd really like feedback on false positives: pages where a check fires and you think it shouldn't, or the wording overstates things. Also on layouts it fails to read, and on whether the panel gets in the way.

---

## LinkedIn (about 120 words, attach docs/demo.gif)

> When Fakespot shut down, I lost the second opinion I used to check product reviews. So I built FiveStarSift, a free, open-source browser extension for Chrome and Firefox.
>
> It reads the reviews already on the page and explains warning signs in plain words: near-duplicate wording, "free product for review" phrases, star ratings that don't match the text, bursts of reviews, and generic one-liners. Each comes with examples you can click.
>
> What I cared about most: it runs entirely in your browser. No server, no account, nothing sent anywhere. And it never calls a review fake. These are hints, not proof, and it tells you when the sample is too small to say much.
>
> Feedback welcome, especially where it gets things wrong: https://github.com/moelsaka01/fivestarsift

---

## X (thread of 3)

**1/3**
> When Fakespot shut down I wanted a replacement that doesn't send my browsing anywhere, so I built one: FiveStarSift, a free, open-source Chrome/Firefox extension that explains warning signs in the reviews you're already looking at. [attach demo.gif]

**2/3**
> It checks the visible reviews for near-duplicate wording, "free product for review" phrases, ratings that contradict the text, bursts on the same days, and generic one-liners, with links to examples. Hints, not proof: it never calls a review fake.

**3/3**
> Everything runs in your browser: no server, no account, no network requests. Wording checks are English-only, and it only sees reviews on the page, so it says when confidence is low. Code and install steps: https://github.com/moelsaka01/fivestarsift

---

## YouTube

Posted by the user: https://youtu.be/1r8YVMfMEDc and the Short https://youtube.com/shorts/zckB8o4FH8I. The title, description and tags used are below; credits match `docs/video/credits.md`.

**Title:** Can you trust those 5-star reviews? Meet FiveStarSift

**Description:**

> Is that 4.2-star rating telling the whole story? FiveStarSift is a free, open-source browser extension for Chrome and Firefox. It points out warning signs in the reviews you're already looking at: near-duplicate wording, "free product" mentions, star ratings that don't match the text, bursts of reviews, and short, generic reviews.
>
> It never calls a review fake. It shows what it noticed, how sure it can be, and what it couldn't check.
>
> Everything runs in your browser. No account, no server, nothing sent. It works automatically on Amazon product and review pages, and on any other site only when you click its button. The wording checks understand English only.
>
> Get it (free): https://github.com/moelsaka01/fivestarsift/releases
> Source code: https://github.com/moelsaka01/fivestarsift
>
> Voices: Orpheus TTS by Canopy Labs, built-in voices (not cloned). Built with Llama. Audio decoder: SNAC (MIT).
> Music: "Carefree" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
> Demo recorded on a synthetic test page with an invented product and invented reviews. Not affiliated with, endorsed by, or sponsored by Amazon or any store.

**Tags:** FiveStarSift, Amazon reviews, review checker, online shopping tips, browser extension, Chrome extension, Firefox add-on, Fakespot alternative, open source, privacy, product reviews, shopping tips, how to read Amazon reviews, review analysis, free extension, consumer tips, smart shopping, ecommerce, tech tips, free software
