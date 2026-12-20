# FiveStarSift video: script

**Status:** draft for approval. Nothing is rendered or voiced beyond the two sample frames.

- **Length:** about 55 seconds. One soundtrack for both cuts:
  - YouTube: 1920×1080, 16:9.
  - Shorts: 1080×1920, 9:16, under 60 s.
- **Cast:**
  - **Shopper:** a flat-SVG person, not modelled on anyone.
  - **Sifty:** the FiveStarSift icon as a character. "Sifty" is only a label in this script; on screen and in speech it's "FiveStarSift". The yellow star on the navy tile has eyes and eyebrows. The row of white sieve dots under the star is its "mouth": the dots light up and grow with the loudness of its voice. A soft yellow glow pulses with it too.
- **Voices:** local Kokoro TTS, two clearly different voices (see [credits.md](credits.md)).
  - Shopper: `am_michael` (American English, male).
  - Sifty: `af_heart` (American English, female), slightly faster and brighter.
  - Both can be swapped before rendering.
- **Captions:** large, burned in, at the bottom (16:9) or lower third (9:16), one line at a time, with speaker colours:
  - Shopper: light blue `#9CC8FF`.
  - Sifty: star yellow `#FFC42E`.
  - Both on a dark translucent band.
- **Footage:** only `docs/demo.mp4`, recorded on the synthetic test page (an invented 65W charger with 11 invented reviews). No store logos, no real reviews, no real names. A small "Synthetic test page" label stays visible whenever footage is on screen.
- **Music:** none.
- **Colours:** no green anywhere (nothing that reads as "approved").

---

## 1. Hook (0:00–0:06)

*Shopper at a laptop. The screen shows a simple product card: "Example 65W USB-C Charger", "★★★★☆ 4.2", and a list of short review cards, three of which say "Great product." The shopper squints and leans in. Sifty is not on screen yet.*

**SHOPPER:** This charger has 4.2 stars… but a lot of these reviews just say "great product". Can I trust them?

> Changed from your draft: "half these reviews" became "a lot of these reviews", because the demo page has 3 generic reviews out of 11, and Sifty says "3 of 11" in beat 5. Say if you'd rather keep "half"; it would then need a demo page where about half are generic.

## 2. Sifty pops in (0:06–0:10)

*Sifty bounces up from the bottom right corner of the laptop screen with a little squash and stretch. Its eyebrows go up, then it blinks once.*

**SIFTY:** Hi! I'm FiveStarSift. Want me to take a look?

## 3. The question (0:10–0:13)

*Shopper turns to Sifty, hopeful.*

**SHOPPER:** You can tell which reviews are fake?

## 4. Warning signs (0:13–0:29)

*Sifty frowns slightly and shakes once ("no"), then perks up. Eyebrows go back to neutral.*

**SIFTY:** Not "fake". I can't prove that. But I can spot warning signs.

*Quick beats. Each phrase pops up as a chip next to Sifty while the shopper's screen shows a matching mini example (all invented text). One beat per line, about 2.5 s each:*

| Sifty says | Chip | Mini example on the laptop |
|---|---|---|
| Reviews with nearly the same wording… | Near-duplicate wording | Two review cards, with the same sentence highlighted in both |
| …phrases like "free product for review"… | Incentive phrases | A card whose phrase "free product for review" is underlined |
| …star ratings that don't match the text… | Rating vs text | "★★★★★ Broke after two days." |
| …bursts of reviews on the same days… | Bursts of reviews | A small calendar strip with one tall spike |
| …and very short, generic reviews. | Generic reviews | "Great product." / "Nice, love it." |

## 5. The demo (0:29–0:42)

*Cut to `docs/demo.mp4`, in a rounded browser frame with no address bar or logos, with the "Synthetic test page" label. Sifty sits small in the bottom corner, pointing at the panel. Shown in order:*
- *the panel opening beside the reviews;*
- *the "Generic reviews 3 of 11" row expanding;*
- *the example chip jumping to a highlighted review.*

**SIFTY:** Here: 3 of 11 reviews are generic. Worth a look, but the rating doesn't change.

*Then a short cut of the toolbar-button idea: a simple browser toolbar with the FiveStarSift icon being clicked on a plain "Other shop" page.*

**SIFTY:** On Amazon I start by myself. On other sites, just click me.

> Added so the video states where it runs, as you asked (Amazon automatically, other sites on click). It costs about 3 seconds.

## 6. Privacy (0:42–0:50)

*Back to the two characters. The shopper raises an eyebrow and half closes the laptop.*

**SHOPPER:** Do you send my browsing anywhere?

*Sifty shakes its head, then gestures in a circle. A dotted outline appears around the laptop, labelled "your browser"; nothing crosses it.*

**SIFTY:** Nope. Everything happens in your browser. Nothing leaves your computer.

## 7. Ending (0:50–0:56)

*Shopper smiles. Sifty winks: one eye closes, its eyebrow dips, and its dots flash. The end card fades in.*

**SIFTY:** FiveStarSift: free and open source. Link below.

**End card (on screen, no voice):**
- FiveStarSift (logo tile)
- Free · open source · runs in your browser
- Small print, always readable for at least 3 s:
  - Signals are hints, not proof.
  - Wording checks: English only.
  - Amazon pages automatically; other sites when you click.
  - Demo on a synthetic test page.
  - Not affiliated with, endorsed by, or sponsored by Amazon or any store.

---

## Claims check

| Line | True? |
|---|---|
| "4.2 stars" | Demo page shows 4.2 out of 5 (invented). |
| "Not fake, I can't prove that" | Matches the product's rule: it never calls a review fake. |
| The five warning signs | Five of the six checks (the sixth, unverified 5-star reviews, is left out for time). |
| "3 of 11 reviews are generic" | What the panel shows on the demo page. |
| "the rating doesn't change" | The generic check is information only; the panel says "Information only: doesn't change the rating." |
| "On Amazon I start by myself. On other sites, just click me." | Content script on Amazon storefronts; `activeTab` + `scripting` elsewhere. |
| "Nothing leaves your computer" | No network requests; enforced by `test/privacy.test.js`. |
| "free and open source" | MIT licence. |

## Thumbnail

Sifty large on the left with both eyebrows raised high, wide eyes and dots lit. On the right, the title "★★★★★?" in big type, with the question mark in yellow. Navy background, no store names or logos. 1280×720 PNG.
