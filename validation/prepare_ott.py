"""Converts op_spam_v1.4.zip (Ott et al.) into validation/data/ott/ott.jsonl.

Reads the zip in memory (no extraction, avoids Windows path-length limits).
Usage: python -I validation/prepare_ott.py validation/data/ott/op_spam_v1.4.zip
The corpus is CC BY-NC-SA 3.0 and is never committed (validation/data/ is git-ignored).
"""
import json
import sys
import zipfile
from pathlib import PurePosixPath

src = sys.argv[1]
out = str(PurePosixPath(src).parent / "ott.jsonl")
z = zipfile.ZipFile(src)
rows = 0
with open(out, "w", encoding="utf-8") as f:
    for name in z.namelist():
        if not name.endswith(".txt"):
            continue
        p = PurePosixPath(name)
        polarity = "positive" if "positive_polarity" in name else "negative"
        stem = p.stem  # e.g. d_hilton_1
        label, hotel = stem.split("_")[0], stem.split("_")[1]
        text = z.read(name).decode("utf-8", errors="replace").strip()
        f.write(json.dumps({"label": "deceptive" if label == "d" else "truthful", "polarity": polarity, "hotel": hotel, "fold": p.parent.name, "text": text}) + "\n")
        rows += 1
print(f"wrote {rows} rows to {out}")
