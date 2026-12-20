"""Speak the video's lines with Orpheus TTS, locally on the CPU.

    python scripts/video/tts_orpheus.py <lines.json> <out dir> <models dir>

lines.json: [{"id": "b1a", "voice": "leo", "say": "..."}]. Voices are the
model's built-in speakers (tara, leo, ...); nothing is cloned.
Models (downloaded once into <models dir>, see scripts/video/render.mjs):
  orpheus/Orpheus-3b-FT-Q4_K_M.gguf   Orpheus 3B fine-tune, Q4_K_M (Apache-2.0; built on Llama 3.2)
  snac/config.json, snac/pytorch_model.bin   SNAC 24 kHz audio decoder (MIT)
Writes <out dir>/<id>.wav (mono, 24 kHz, 16-bit), caches by voice and text,
and prints {"id": seconds} on the last line of stdout.

Orpheus is a language model, so a take can come out wrong (cut short, too
long, long gaps). Each line gets up to four takes with fixed seeds; a take is
kept if its length fits the text and it has no long silence, otherwise the
closest one is kept and reported. Nobody listens here: check the result.
"""
import hashlib
import json
import os
import sys

import numpy as np
import soundfile as sf
import torch

if not hasattr(torch.jit, "script"):  # torch >= 2.16 dropped it; snac only uses it to speed up one function
    torch.jit.script = lambda fn: fn
from llama_cpp import Llama  # noqa: E402
from snac import SNAC  # noqa: E402

VERSION = "orpheus-1"  # bump to force new takes
RATE = 24000
SAMPLING = dict(temp=0.6, top_p=0.9, top_k=40, repeat_penalty=1.1)
MAX_TOKENS = 2600  # about 30 s of audio
START_HUMAN, END_TEXT, END_HUMAN, START_AI, START_SPEECH, END_SPEECH = 128259, 128009, 128260, 128261, 128257, 128258
AUDIO_BASE = 128266

lines_file, out_dir, models = sys.argv[1:4]
lines = json.load(open(lines_file, encoding="utf-8"))
os.makedirs(out_dir, exist_ok=True)
manifest_path = os.path.join(out_dir, "manifest.json")
manifest = json.load(open(manifest_path, encoding="utf-8")) if os.path.exists(manifest_path) else {}

llm = None
snac = None


def load():
    global llm, snac
    if llm is not None:
        return
    llm = Llama(model_path=os.path.join(models, "orpheus", "Orpheus-3b-FT-Q4_K_M.gguf"), n_ctx=3072, n_threads=4, n_batch=256, verbose=False)
    snac = SNAC.from_config(os.path.join(models, "snac", "config.json"))
    snac.load_state_dict(torch.load(os.path.join(models, "snac", "pytorch_model.bin"), map_location="cpu", weights_only=True))
    snac.eval()


def take(voice, text, seed):
    llm.set_seed(seed)
    prompt = [START_HUMAN] + llm.tokenize(f"{voice}: {text}".encode("utf-8"), add_bos=True, special=False) + [END_TEXT, END_HUMAN, START_AI, START_SPEECH]
    codes = []
    hit_max = True
    for i, tok in enumerate(llm.generate(prompt, reset=True, **SAMPLING)):
        if tok == END_SPEECH or tok == llm.token_eos():
            hit_max = False
            break
        if tok >= AUDIO_BASE:
            codes.append(tok - AUDIO_BASE)
        if i >= MAX_TOKENS:
            break
    n = len(codes) // 7
    l1, l2, l3 = [], [], []
    for i in range(n):
        c = codes[7 * i: 7 * i + 7]
        l1.append(c[0]); l2.append(c[1] - 4096); l3.append(c[2] - 2 * 4096); l3.append(c[3] - 3 * 4096)
        l2.append(c[4] - 4 * 4096); l3.append(c[5] - 5 * 4096); l3.append(c[6] - 6 * 4096)
    bad = sum(1 for v in l1 + l2 + l3 if v < 0 or v >= 4096)
    if n == 0 or bad:
        return None, {"frames": n, "bad_codes": bad, "hit_max": hit_max}
    with torch.inference_mode():
        audio = snac.decode([torch.tensor([l1]), torch.tensor([l2]), torch.tensor([l3])])
    return audio.squeeze().cpu().numpy().astype(np.float32), {"frames": n, "bad_codes": 0, "hit_max": hit_max}


def longest_gap(samples):
    win = int(RATE * 0.02)
    rms = np.sqrt(np.convolve(samples ** 2, np.ones(win) / win, mode="valid")[::win] + 1e-12)
    voiced = rms > 10 ** (-40 / 20)
    idx = np.flatnonzero(voiced)
    if len(idx) < 2:
        return 99.0
    inner = voiced[idx[0]: idx[-1] + 1]
    best = cur = 0
    for v in inner:
        cur = 0 if v else cur + 1
        best = max(best, cur)
    return best * 0.02


def expected_seconds(text):
    words = len([w for w in text.replace("...", " ").split() if not w.startswith("<")])
    return words / 2.7 + 0.35


durations = {}
for line in lines:
    key = hashlib.sha1(f"{VERSION}|{line['voice']}|{line['say']}".encode("utf-8")).hexdigest()[:16]
    path = os.path.join(out_dir, line["id"] + ".wav")
    if manifest.get(line["id"], {}).get("key") == key and os.path.exists(path):
        durations[line["id"]] = manifest[line["id"]]["seconds"]
        print(f"{line['id']}: cached {durations[line['id']]:.2f}s", file=sys.stderr)
        continue
    load()
    want = expected_seconds(line["say"])
    best = None
    for attempt in range(4):
        seed = int(key[:6], 16) + attempt
        samples, info = take(line["voice"], line["say"], seed)
        if samples is None:
            print(f"{line['id']}: take {attempt + 1} unusable {info}", file=sys.stderr)
            continue
        secs = len(samples) / RATE
        ratio = secs / want
        gap = longest_gap(samples)
        ok = 0.6 <= ratio <= 1.9 and gap < 1.0 and not info["hit_max"]
        score = abs(np.log(ratio)) + max(0.0, gap - 0.6) + (5 if info["hit_max"] else 0)
        print(f"{line['id']}: take {attempt + 1} {secs:.2f}s (expected ~{want:.1f}s, longest gap {gap:.2f}s){'' if ok else ' - retrying'}", file=sys.stderr)
        if best is None or score < best[0]:
            best = (score, samples, seed, ok, secs, gap)
        if ok:
            break
    if best is None:
        sys.exit(f"{line['id']}: no usable take")
    _, samples, seed, ok, secs, gap = best
    peak = float(np.max(np.abs(samples))) or 1.0
    sf.write(path, samples / max(peak, 1e-6) * 0.9, RATE, subtype="PCM_16")
    manifest[line["id"]] = {"key": key, "seed": seed, "seconds": round(secs, 3), "checked": ok, "longest_gap": round(gap, 2)}
    json.dump(manifest, open(manifest_path, "w", encoding="utf-8"), indent=1)
    durations[line["id"]] = round(secs, 3)
    if not ok:
        print(f"{line['id']}: WARNING kept the closest take; listen to it", file=sys.stderr)
print(json.dumps(durations))
