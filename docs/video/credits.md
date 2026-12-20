# Video credits and licences

Everything in the video is made locally with free, open-source tools. Nothing uses a paid API, a cloud TTS service or voice cloning.

## Voices

**Kokoro-82M** text-to-speech, by hexgrad. Model weights and voice packs are under the **Apache License 2.0**: https://huggingface.co/hexgrad/Kokoro-82M
- Apache 2.0 allows commercial use, and the model card welcomes deployment in real products. A monetised YouTube video is fine.
- Apache 2.0 asks that redistributed copies of the model keep the licence and notices. We don't redistribute the model; only the generated audio is in the video. We credit it anyway, below.
- Voices used: `am_michael` (shopper) and `af_heart` (FiveStarSift). Both are built-in Kokoro voice packs, not clones of any real person.

**kokoro-onnx** (the ONNX runtime wrapper), by thewh1teagle, **MIT licence**: https://github.com/thewh1teagle/kokoro-onnx

**espeak-ng** (phonemes, used by Kokoro), **GPL-3.0**: https://github.com/espeak-ng/espeak-ng
- This is a tool run locally. The GPL covers the program, not the audio it helps produce, so it puts no conditions on the video.

**Fallback.** If Kokoro can't run, the renderer would fall back to the Windows voices (Microsoft David and Zira), and this file would say so. That isn't planned. Microsoft's terms for those voices are less clear for published videos, which is another reason to prefer Kokoro.

## Footage and artwork

- **Demo footage:** `docs/demo.mp4`, recorded by `npm run demo` on a synthetic test page (an invented product with invented reviews), served offline. No real store page, review or reviewer appears.
- **Characters:** the shopper and the FiveStarSift character are drawn in SVG by `scripts/video/characters.mjs`, based on the project's own icon. They are not modelled on any real person or existing character.
- **No store logos or brand marks.** Amazon is named in plain text only.

## Music

None.

## Tools

- Playwright and Chromium render the frames.
- FFmpeg (LGPL/GPL) encodes the video.

## Text for the YouTube description

> Voices: Kokoro-82M by hexgrad (Apache 2.0), via kokoro-onnx (MIT). Demo recorded on a synthetic test page with an invented product and invented reviews. No music. Not affiliated with, endorsed by, or sponsored by Amazon or any store.
