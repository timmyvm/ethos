"""Caption word starts from the voice itself.

Whisper's word starts trail the voice at the start of a phrase and wander
inside one, so a caption timed on them pops late (review D1). This sets each
word's start from three measures of the take:

1. After a pause (a run of at least 90 ms under -45 dBFS, read in 5 ms
   windows): the energy onset, the first window at or above -30 dBFS.
2. Inside a phrase: the quietest 5 ms window between the previous word's end
   and this word's start as the forced aligner places them (align.py). Under
   -45 dBFS it is a closure, and when the rise after it comes before both
   Whisper's and the aligner's start, the word starts there. Otherwise the
   start is the median of Whisper's start, the aligner's, and the rise after
   that window (to -30 dBFS after a closure, 10 dB over a dip).

usage: python3 word-starts.py VO.wav WORDS.json ALIGN.json [SAME.json UNTIL]
With SAME.json and UNTIL (seconds), words that start before UNTIL are copied
from SAME.json: the store take is the now take, sample for sample, up to
23.56 s, so its shared words keep the now take's starts exactly.
Rewrites WORDS.json in place: `start` from the rules, `end` kept (raised to
start + 0.04 if it fell before), and prints each word's source.
Needs ffmpeg and numpy.
"""
import json
import subprocess
import sys

import numpy as np

wav, wj, aj = sys.argv[1:4]
same = json.load(open(sys.argv[4])) if len(sys.argv) > 5 else None
until = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
SR, HOP = 48000, 240  # 5 ms windows
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                     capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32)
n = len(x) // HOP
db = 10 * np.log10(np.mean(x[: n * HOP].reshape(n, HOP) ** 2, axis=1) + 1e-12)
ON, SIL, PAUSE = -30.0, -45.0, 18  # onset level, silence level, a pause is 18 windows (90 ms)

words = json.load(open(wj))
align = json.load(open(aj))
assert len(words) == len(align), "align.json is for another take"


def rise(k, target):
    while k < n and db[k] < target:
        k += 1
    return k * 0.005


def pause_onset(i):
    """The onset after a pause that ends within 0.25 s of the word, or None."""
    s = align[i]["align"]
    lo = 0 if i == 0 else int((align[i - 1]["align_end"] - 0.06) / 0.005)
    hi = int((s + 0.15) / 0.005)
    k, found = max(lo, 0), None
    while k < min(hi, n):
        if db[k] < SIL:
            j = k
            while j < n and db[j] < SIL:
                j += 1
            if (j - k >= PAUSE or (i == 0 and k == 0)) and j * 0.005 <= s + 0.1:
                found = j
            k = j
        else:
            k += 1
    if found is None:
        return None
    on = rise(found, ON)
    return on if abs(on - s) < 0.25 else None


out = []
for i, (w, a) in enumerate(zip(words, align)):
    whisper, s = w["start"], a["align"]
    if same is not None and whisper < until:
        assert same[i]["word"] == w["word"], f"word {i} differs between the takes"
        out.append(dict(same[i]))
        print(f"{i:3d} {w['word']:16s} {same[i]['start']:7.3f}  same take")
        continue
    on = pause_onset(i)
    if on is not None:
        start, why = on, "pause onset"
    else:
        lo = int(max(0.0, align[i - 1]["align_end"] - 0.03) / 0.005) if i else 0
        hi = max(lo + 1, int((s + 0.03) / 0.005) + 1)
        m = lo + int(np.argmin(db[lo:hi]))
        closure = db[m] < SIL
        r = rise(m, ON if closure else db[m] + 10)
        if closure and r < min(whisper, s) and min(whisper, s) - r < 0.15:
            start, why = r, "closure onset"
        else:
            start, why = float(np.median([whisper, s, r])), "median"
    start = round(start, 3)
    out.append({**w, "start": start, "end": round(max(w["end"], start + 0.04), 3)})
    print(f"{i:3d} {w['word']:16s} {start:7.3f}  {why:13s} whisper {whisper:6.2f}  align {s:6.3f}")

for i in range(1, len(out)):
    assert out[i]["start"] > out[i - 1]["start"], f"word {i} starts before word {i - 1}"
json.dump(out, open(wj, "w"), indent=1)
