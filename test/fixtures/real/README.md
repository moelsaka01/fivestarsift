# Real saved pages (git-ignored)

Save Amazon pages here yourself; everything in this folder except this file is git-ignored,
because saved pages contain other people's reviews and may show your name or address in the header.

1. In Chrome, open an Amazon product page (or its "See more reviews" page) on amazon.com, .co.uk, .ca, .com.au or .in.
2. Scroll down until the reviews have loaded.
3. Press Ctrl+S, choose **Webpage, Complete**, and save into this folder.
4. Run `npm test` (the "saved real Amazon pages" tests) and `node scripts/inspect.mjs test/fixtures/real`.

A page that comes back `not-found` or `unreadable` means the selectors in `src/parser.js` need updating.
