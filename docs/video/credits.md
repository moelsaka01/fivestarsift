# Video credits and licences

Everything in the video is made locally with free tools. Nothing uses a paid API, a cloud TTS service or voice cloning.

## Voices

**Orpheus TTS** (3B, fine-tuned), by Canopy Labs: https://github.com/canopyai/Orpheus-TTS
- The voices are two of the model's built-in speakers: `leo` (shopper) and `tara` (FiveStarSift). Neither is a clone of a real person, and no reference recording was used.
- Model file: `Orpheus-3b-FT-Q4_K_M.gguf`, a 4-bit quantisation published at https://huggingface.co/lex-au/Orpheus-3b-FT-Q4_K_M.gguf (Apache-2.0). It runs on the CPU with llama-cpp-python (MIT).
- Orpheus is built on Meta's Llama 3.2 3B, so the **Llama 3.2 Community License** also applies to the model: https://www.llama.com/llama3_2/license/. It allows this use (well under its user limit) and asks for "Built with Llama" credit, given below. We don't redistribute the model; only the generated audio is in the video.

**SNAC** 24 kHz audio decoder (turns Orpheus's tokens into sound), by Hubert Siuzdak, **MIT licence**: https://huggingface.co/hubertsiuzdak/snac_24khz

**Model files used:** downloaded once into the git-ignored `video-out/models/` by `scripts/video/render.mjs`. All speech in the video comes from Orpheus.

## Music

**"Carefree"** by Kevin MacLeod (incompetech.com)
Licensed under Creative Commons: By Attribution 4.0 License
http://creativecommons.org/licenses/by/4.0/
- Source: https://incompetech.com/music/royalty-free/mp3-royaltyfree/Carefree.mp3, downloaded into the git-ignored `video-out/music/`.
- CC BY 4.0 allows commercial use, including monetised videos, with credit. The credit is on the end card and in the description text below.
- Kevin MacLeod tracks are sometimes claimed by mistake through YouTube's Content ID. If that happens, dispute the claim and cite the licence above.

## Sound effects

The pops, whooshes, dings, clicks and sparkles are synthesised by `scripts/video/render.mjs` (sine tones and filtered noise). No samples are used.

## Footage and artwork

- **Demo footage:** `docs/demo.mp4`, recorded by `npm run demo` on a synthetic test page (an invented product with invented reviews), served offline. No real store page, review or reviewer appears.
- **Characters:** the shopper and the FiveStarSift character are drawn in SVG by `scripts/video/characters.mjs`, based on the project's own icon. They are not modelled on any real person or existing character.
- **No store logos or brand marks.** Amazon is named in plain text only.

## Tools

- Playwright and Chromium render the frames.
- FFmpeg (LGPL/GPL) encodes the video and mixes the sound.

## Text for the YouTube description

> Voices: Orpheus TTS by Canopy Labs, built-in voices (not cloned). Built with Llama. Audio decoder: SNAC (MIT).
> Music: "Carefree" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License. http://creativecommons.org/licenses/by/4.0/
> Demo recorded on a synthetic test page with an invented product and invented reviews. Not affiliated with, endorsed by, or sponsored by Amazon or any store.
