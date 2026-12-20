# FiveStarSift video: script

**Status:** version 2 (2026-12-20). Version 1 was approved with two fixes: the pointing hand reaches the laptop screen, and captions never cover the laptop. After watching it, the feedback was: add music, make it livelier, and make the voices sound less robotic. Version 2:
- **Voices:** Orpheus TTS instead of Kokoro (more natural, with sighs and chuckles), and more casual lines.
- **Motion:** the camera moves (push-ins on whoever talks, a zoom into the laptop screen for the demo). The shopper rolls in on a chair and gestures. Sifty peeks out, hops between the desk, the toolbar and the shopper's shoulder, and spins.
- **Captions:** two or three words at a time, with the spoken word highlighted, reel-style.
- **Sound:** background music and small synthesised effects.

The lines and timing live in `scripts/video/timeline.mjs`; `npm run video` renders everything.

- **Length:** set by the voiced lines (Orpheus speaks slowly, so lines play 7% faster in the YouTube cut and 12% faster in the Shorts cut, pitch kept, with long pauses shortened).
  - YouTube: 1920×1080, 16:9, about 69 s.
  - Shorts: 1080×1920, 9:16, under 60 s (about 59 s). To fit, the Shorts cut says the five signs in one line ("copied wording, "free product" mentions, stars that don't match the text, review bursts, and short, generic reviews."), with the same five cards popping in on those words, and leaves out the shopper's "Huh. Okay, that's actually nice." A Short over 60 s is allowed now, but YouTube blocks one that gets a music copyright claim, so it stays under 60 s.
- **Cast:**
  - **Shopper:** a flat-SVG person on a rolling chair, not modelled on anyone.
  - **Sifty:** the FiveStarSift icon as a character. "Sifty" is only a label in this script; on screen and in speech it's "FiveStarSift". The yellow star on the navy tile has eyes and eyebrows. The row of white sieve dots under the star is its "mouth": the dots light up with its voice, and it bounces as it talks.
- **Voices:** Orpheus built-in speakers, run locally (see [credits.md](credits.md)). Shopper: `leo`. Sifty: `tara`.
- **Captions:** big white words with a dark outline; the word being spoken takes the speaker's colour (shopper light blue `#9CC8FF`, Sifty star yellow `#FFC42E`), under a small name tag. They sit below the scene, and every camera shot keeps the laptop above them.
- **Footage:** only `docs/demo.mp4`, recorded on the synthetic test page (an invented 65W charger with 11 invented reviews). No store logos, no real reviews, no real names. A "Synthetic test page" label stays visible whenever footage is on screen.
- **Music:** "Carefree" by Kevin MacLeod (CC BY 4.0), ducked under the voices.
- **Colours:** no green anywhere (nothing that reads as "approved").

---

## 1. Hook

*The shopper rolls in on a chair to the laptop (whoosh). The screen shows "Example 65W USB-C Charger", "★★★★☆ 4.2" and short review cards. The camera pushes in on the screen while the shopper points at it, then cuts to the shopper, hand on chin.*

**SHOPPER:** Okay… this charger has 4.2 stars. But a lot of these just say "great product"? *(sigh)* Can I actually trust them?

## 2. Sifty peeks out

*Sifty slides out from behind the laptop and peeks (pop). The shopper turns, eyebrows up. Sifty hops out onto the desk in a burst of little stars; the camera pushes in on it.*

**SIFTY:** Hi! I'm FiveStarSift. Want me to take a look?

## 3. The question

*Close on the shopper, leaning back, both hands up.*

**SHOPPER:** Whoa. Wait, you can tell which reviews are fake?

## 4. Warning signs

*Two-shot. Sifty frowns and shakes, while the shopper folds their arms.*

**SIFTY:** Not "fake". I can't prove that. But I can spot warning signs:

*Sifty does a spinning hop. The camera pushes in on the screen. For each sign, a numbered card pops in (ding, rising pitch), and the laptop example slides in. The shopper leans in, hand on chin, then points.*

| Sifty says | Card | Example on the laptop |
|---|---|---|
| reviews with nearly the same wording, | 1 Near-duplicate wording | Two reviews with the same sentence, both highlighted |
| phrases like "free product for review", | 2 Incentive phrases | A review with "free product for review" underlined |
| star ratings that don't match the text, | 3 Rating vs text | "★★★★★ Broke after two days." / "★☆☆☆☆ Love it…" |
| bursts of reviews on the same days, | 4 Bursts of reviews | A reviews-per-day chart with a three-day spike |
| and very short, generic reviews. | 5 Generic reviews | "Great product." / "Good product. Recommended." / "Nice, love it." |

## 5. The demo

*The camera zooms into the laptop screen, which becomes a browser window playing `docs/demo.mp4` (panel opens, "Generic reviews 3 of 11" expands, the example chip jumps to a review). Sifty hops in beside it; an arrow draws from Sifty to the panel.*

**SIFTY:** Look: 3 of 11 reviews here are generic. Worth a look, but the rating doesn't change.

*The demo slides away and a plain "Other shop" page slides in. On "other sites", Sifty hops up into the toolbar and becomes the button; a cursor clicks it (click) and the panel opens.*

**SIFTY:** On Amazon I start by myself. On other sites? Just click me.

## 6. Privacy

*The browser zooms back into the laptop. Close on the shopper, squinting, hands up.*

**SHOPPER:** Okay, but… do you send my browsing anywhere?

*Sifty hops onto the shopper's shoulder. A dashed outline marches around the laptop and a "your browser" badge with a padlock pops up.*

**SIFTY:** *(chuckles)* Nope! Everything happens right in your browser. Nothing leaves your computer.

*The shopper smiles and gives a thumbs-up.*

**SHOPPER:** Huh. Okay, that's actually nice.

## 7. Ending

*Sifty does a spinning hop to the middle; the shopper waves. The navy end card opens in a circle from Sifty, which winks.*

**SIFTY:** FiveStarSift: free and open source. Link below!

**End card (on screen, no voice):**
- FiveStarSift (logo tile)
- Free · open source · runs in your browser
- Small print, readable for at least 3 s:
  - Signals are hints, not proof. Wording checks: English only.
  - Amazon pages automatically; other sites when you click.
  - Demo on a synthetic test page (invented product and reviews).
  - Not affiliated with, endorsed by, or sponsored by Amazon or any store.
  - Music: "Carefree" by Kevin MacLeod (incompetech.com), CC BY 4.0.

---

## Claims check

| Line | True? |
|---|---|
| "4.2 stars" | Demo page shows 4.2 out of 5 (invented). |
| "Not fake, I can't prove that" | Matches the product's rule: it never calls a review fake. |
| The five warning signs | Five of the six checks (the sixth, unverified 5-star reviews, is left out for time). |
| "3 of 11 reviews here are generic" | What the panel shows on the demo page. |
| "the rating doesn't change" | The generic check is information only; the panel says "Information only: doesn't change the rating." |
| "On Amazon I start by myself. On other sites, just click me." | Content script on Amazon storefronts; `activeTab` + `scripting` elsewhere. |
| "Nothing leaves your computer" | No network requests; enforced by `test/privacy.test.js`. |
| "free and open source" | MIT licence. |

## Thumbnail

Sifty large on the left with both eyebrows raised high, wide eyes and dots lit. On the right, the title "★★★★★?" in big type, with the question mark in yellow. Navy background, no store names or logos. 1280×720 PNG.
