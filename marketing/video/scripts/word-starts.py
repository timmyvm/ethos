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
3. A word that begins with s, f or th begins with its hiss, which carries
   little of the broadband energy the rules above read: "speak" has its
   hiss at 3.32 s and its stop closure after it, so rule 2 put the start
   inside the hiss, 2.4 frames late (review 2, D2). For these words the
   start moves back to the hiss onset when there is one: the 4 to 11 kHz
   band in 1024-sample windows, the start of the run that stays within
   12 dB of the band's peak around the word, where that peak stands at
   least 10 dB over the 80 to 1500 Hz band (a fricative, not a vowel). It
   only ever moves a start earlier, by at most 150 ms, and never before
   the previous word's start.

usage: python3 word-starts.py VO.wav WORDS.json ALIGN.json [SAME.json UNTIL]
With SAME.json and UNTIL (seconds), words that start before UNTIL are copied
from SAME.json: the store take is the now take, sample for sample, up to
23.56 s, so its shared words keep the now take's starts exactly.
Rewrites WORDS.json in place: `start` from the rules, `end` kept (raised to
start + 0.04 if it fell before), and prints each word's source.
Needs ffmpeg and numpy.
"""
import json
import re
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


FRICATIVE = re.compile(r"^[^a-z]*(s|f|th)", re.I)
FFT = 1024


def band_db(k, f0, f1):
    """Energy (dB) in f0..f1 Hz of a Hann window of FFT samples centred on 5 ms window k."""
    c = k * HOP + HOP // 2
    seg = x[max(0, c - FFT // 2): c + FFT // 2]
    if len(seg) < FFT:
        seg = np.pad(seg, (0, FFT - len(seg)))
    p = np.abs(np.fft.rfft(seg * np.hanning(FFT))) ** 2
    f = np.fft.rfftfreq(FFT, 1 / SR)
    return 10 * np.log10(p[(f >= f0) & (f <= f1)].sum() + 1e-12)


def hiss_onset(start, floor):
    """The onset of the hiss a word starts with, earlier than `start`, or None."""
    k0 = int(start / 0.005)
    lo_k = max(int(floor / 0.005), k0 - 30)
    ks = range(max(lo_k, k0 - 10), min(n, k0 + 21))
    hi = {k: band_db(k, 4000, 11000) for k in range(lo_k, min(n, k0 + 21))}
    peak = max(ks, key=lambda k: hi[k])
    if hi[peak] - band_db(peak, 80, 1500) < 10:
        return None  # no fricative at the word's start
    thr = hi[peak] - 12
    k = k0
    while k < peak and hi[k] < thr:
        k += 1
    while k - 1 >= lo_k and hi[k - 1] >= thr:
        k -= 1
    on = k * 0.005
    return on if on < start and start - on <= 0.15 else None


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
    if FRICATIVE.match(w["word"]):
        floor = out[-1]["start"] + 0.04 if out else 0.0
        h = hiss_onset(start, floor)
        if h is not None:
            start, why = h, f"hiss ({why})"
    start = round(start, 3)
    out.append({**w, "start": start, "end": round(max(w["end"], start + 0.04), 3)})
    print(f"{i:3d} {w['word']:16s} {start:7.3f}  {why:13s} whisper {whisper:6.2f}  align {s:6.3f}")

for i in range(1, len(out)):
    assert out[i]["start"] > out[i - 1]["start"], f"word {i} starts before word {i - 1}"
json.dump(out, open(wj, "w"), indent=1)
