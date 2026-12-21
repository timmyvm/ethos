"""Music and sound effects for "In this town", episode 1, made in code.

Everything is synthesised with numpy (no samples, no generated audio) and
timed from the narration's own word times in src/ep1-timeline.json, so a hit
lands on the word it belongs to. The music ducks under the voice, drops out
for the big moments ("purple", "paused", "whispered") and stops dead every
time Dot shouts her catchphrase.

    python3 scripts/make_audio.py            # writes public/media/music/bed.wav

The voice itself stays in public/audio/ep1-vo.flac; Remotion plays both.
Needs numpy and ffmpeg on the path.
"""

import json
import os
import re
import subprocess
import sys
import wave

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
TIMELINE = os.path.join(ROOT, "src", "ep1-timeline.json")
VO = os.path.join(ROOT, "public", "audio", "ep1-vo.flac")
OUT = os.path.join(ROOT, "public", "media", "music", "bed.wav")

rng = np.random.default_rng(7)

# ---------------------------------------------------------------- timeline
data = json.load(open(TIMELINE))
LINES = {l["line"]: l for l in data["lines"]}
VO_END = data["lines"][-1]["end"]
END_CARD_AT = VO_END + 0.35
TOTAL = END_CARD_AT + 3.6


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())


def W(n, w, nth=1):
    hits = [x for x in LINES[n]["words"] if norm(x["w"]) == norm(w)]
    if len(hits) < nth:
        sys.exit(f'line {n} has no "{w}" #{nth}')
    return hits[nth - 1]["s"]


def L(n):
    return LINES[n]["start"]


def LE(n):
    return LINES[n]["end"]


N = int(TOTAL * SR) + SR
music = np.zeros((N, 2))
sfx = np.zeros((N, 2))


def put(bus, t, sig, gain=1.0, pan=0.0):
    """Add a mono signal to a stereo bus at time t (seconds), panned -1..1."""
    i = int(round(t * SR))
    if i >= N or len(sig) == 0:
        return
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2)
    r = np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
    bus[i : i + len(sig), 0] += sig * gain * l
    bus[i : i + len(sig), 1] += sig * gain * r


def T(dur):
    return np.arange(int(dur * SR)) / SR


def env(t, a=0.003, d=4.0, dur=None, rel=0.04):
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t * d)
    if dur is not None:
        e *= np.clip((dur - t) / rel, 0, 1)
    return e


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def m(name):
    mm = re.match(r"([A-G][#b]?)(-?\d)", name)
    return NOTE[mm.group(1)] + 12 * (int(mm.group(2)) + 1)


def saw(f, t, k=8):
    """Band-limited saw: the first k harmonics."""
    s = np.zeros_like(t)
    for h in range(1, k + 1):
        if f * h > SR / 2.2:
            break
        s += np.sin(2 * np.pi * f * h * t) / h
    return s * 0.6


def brown(n):
    b = np.cumsum(rng.standard_normal(n))
    b -= np.convolve(b, np.ones(400) / 400, mode="same")  # keep it centred
    return b / (np.abs(b).max() + 1e-9)


def hiss(n):
    return np.diff(rng.standard_normal(n + 1)) * 0.5


def smooth_noise(n, k):
    return np.convolve(rng.standard_normal(n), np.ones(k) / np.sqrt(k), mode="same")


# ---------------------------------------------------------------- instruments
def kick(gain=1.0):
    t = T(0.4)
    f = 48 + 110 * np.exp(-t * 32)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) * np.exp(-t * 8) + 0.3 * hiss(len(t)) * np.exp(-t * 400)) * gain


def clap(gain=1.0):
    t = T(0.25)
    n = hiss(len(t))
    e = np.exp(-t * 20)
    for d in (0.0, 0.011, 0.022):
        e = e + 0.6 * np.exp(-np.maximum(0, t - d) * 160) * (t >= d)
    body = np.sin(2 * np.pi * 210 * t) * np.exp(-t * 35) * 0.35
    return (np.convolve(n, [1, 0.5, 0.25], "same") * e * 0.7 + body) * gain


def hat(gain=1.0, open_=False):
    t = T(0.3 if open_ else 0.07)
    return hiss(len(t)) * np.exp(-t * (14 if open_ else 70)) * 0.55 * gain


def crash(gain=1.0, dur=2.4):
    t = T(dur)
    n = hiss(len(t)) + 0.4 * np.diff(hiss(len(t) + 1))
    return n * np.exp(-t * 2.2) * np.minimum(1, t / 0.004) * 0.5 * gain


def tom(f=110, gain=1.0):
    t = T(0.5)
    ff = f * (1 + 0.6 * np.exp(-t * 25))
    return np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t * 7) * gain


def marimba(f, gain=1.0):
    t = T(0.7)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 7) + 0.22 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 22)
    return s * env(t, 0.002, 0) * gain


def bell(f, gain=1.0, dur=1.6, decay=3.0):
    t = T(dur)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * decay)
    s += 0.35 * np.sin(2 * np.pi * f * 2.756 * t) * np.exp(-t * decay * 2)
    s += 0.15 * np.sin(2 * np.pi * f * 5.404 * t) * np.exp(-t * decay * 3.5)
    return s * np.minimum(1, t / 0.002) * gain


def bass(f, dur, gain=1.0):
    t = T(dur + 0.05)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) + 0.12 * np.sin(6 * np.pi * f * t)
    return s * env(t, 0.004, 3.0, dur, 0.03) * gain


def pluck(f, gain=1.0, k=4, decay=14):
    t = T(0.45)
    return saw(f, t, k) * env(t, 0.002, decay) * gain


def pad(freqs, dur, gain=1.0, attack=0.5, release=0.8, k=6):
    t = T(dur + release)
    s = np.zeros_like(t)
    for f in freqs:
        for det in (-0.006, 0.0, 0.007):
            s += saw(f * (1 + det), t, k)
    e = np.minimum(1, t / attack) * np.clip((dur + release - t) / release, 0, 1)
    return s * e * gain / (len(freqs) * 3)


def brass(freqs, dur, gain=1.0):
    t = T(dur + 0.1)
    s = np.zeros_like(t)
    for f in freqs:
        s += saw(f, t, 10) * (0.6 + 0.4 * np.exp(-t * 8))
    return s * env(t, 0.015, 2.5, dur, 0.06) * gain / len(freqs)


# ---------------------------------------------------------------- music
BEAT = 0.5  # 120 bpm
BAR = 4 * BEAT

# chords as (root, [chord tones]) in MIDI numbers
def chord(root, quality="maj"):
    r = m(root)
    third = 3 if quality == "min" else 4
    return r, [r, r + third, r + 7]


THEME_C = [chord("C3"), chord("G2"), chord("A2", "min"), chord("F2")]
THEME_D = [chord("D3"), chord("A2"), chord("B2", "min"), chord("G2")]
# the hook: two bars of eighths over each pair of chords (None = rest)
HOOK = [
    ["E5", "G5", "C6", "G5", "E5", None, "D5", "E5"],
    ["D5", "G5", "B5", "G5", "D5", None, "C5", "D5"],
    ["C5", "E5", "A5", "E5", "C5", None, "B4", "C5"],
    ["A4", "C5", "F5", "C5", "A4", "G4", "A4", None],
]


def theme(t0, t1, prog, transpose=0, level=1.0, drums=True, hook=True, intro=False):
    """The bouncy main theme from t0 to t1 (cut hard at t1)."""
    bar = 0
    t = t0
    while t < t1 - 0.05:
        root, tones = prog[bar % 4]
        root += transpose
        tones = [x + transpose for x in tones]
        for b in range(4):
            tb = t + b * BEAT
            if tb >= t1:
                break
            if drums:
                put(music, tb, kick(0.9 if b % 2 == 0 else 0.55))
                if b % 2 == 1:
                    put(music, tb, clap(0.55), pan=0.1)
                put(music, tb, hat(0.35), pan=0.35)
                put(music, tb + BEAT / 2, hat(0.5), pan=0.35)
            # bass: root, octave bounce on the off-beats
            put(music, tb, bass(hz(root - 12), 0.22, 0.55))
            put(music, tb + BEAT / 2, bass(hz(root), 0.18, 0.35))
            # off-beat chord stabs on a marimba
            for x in tones:
                put(music, tb + BEAT / 2, marimba(hz(x + 12), 0.16), pan=-0.3)
        if hook and not (intro and bar == 0):
            for i, note in enumerate(HOOK[bar % 4]):
                tn = t + i * BEAT / 2
                if note and tn < t1:
                    put(music, tn, bell(hz(m(note) + transpose), 0.2, 1.0, 4.0), pan=0.25)
        bar += 1
        t += BAR
    return t


def villain(t0, t1):
    """Sneaky minor oom-pah: tuba on the beat, pizzicato on the off-beats."""
    prog = [("D2", ["D4", "F4", "A4"]), ("Bb1", ["D4", "F4", "Bb4"]), ("G1", ["D4", "G4", "Bb4"]), ("A1", ["C#4", "E4", "A4"])]
    walk = ["D5", "E5", "F5", "E5", "D5", "C#5", "D5", None, "A4", "Bb4", "A4", "G4", "F4", "E4", "F4", None]
    bar = 0
    t = t0
    while t < t1 - 0.05:
        root, tones = prog[bar % 4]
        for b in range(4):
            tb = t + b * BEAT
            if tb >= t1:
                break
            put(music, tb, brass([hz(m(root))], 0.28, 0.7))
            if b % 2 == 0:
                put(music, tb, tom(70, 0.55))
            put(music, tb + BEAT / 2, sum_sigs([pluck(hz(m(x)), 0.22, 3, 18) for x in tones]), pan=-0.25)
            put(music, tb + BEAT / 2, hat(0.25), pan=0.4)
        for i in range(8):
            note = walk[(bar % 2) * 8 + i]
            tn = t + i * BEAT / 2
            if note and tn < t1:
                put(music, tn, pluck(hz(m(note)), 0.2, 5, 10), pan=0.3)
        bar += 1
        t += BAR


def sum_sigs(sigs):
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for s in sigs:
        out[: len(s)] += s
    return out


def cut(bus, t, fade=0.03):
    """Silence a bus from t on (short fade so nothing clicks)."""
    i = int(t * SR)
    f = int(fade * SR)
    bus[i : i + f] *= np.linspace(1, 0, f)[:, None]
    bus[i + f :] = 0


def window(bus, t0, t1, fade=0.03):
    """Keep only [t0, t1) of a bus."""
    keep = np.zeros(N)
    a, b, f = int(t0 * SR), int(t1 * SR), int(fade * SR)
    keep[a:b] = 1
    keep[max(0, b - f) : b] = np.linspace(1, 0, b - max(0, b - f))
    return bus * keep[:, None]


# Act one: the theme from the first word. It stops dead for "Full stop!",
# comes back soft for line ten and drops out on "purple".
theme(0.0, W(9, "Full") + 0.02, THEME_C, intro=True)
a1 = window(music, 0, W(9, "Full"))
music[:] = 0
theme(L(10) - 0.05, W(10, "purple"), THEME_C, hook=False, drums=False)
a2 = window(music, L(10) - 0.05, W(10, "purple"))
music[:] = 0

# The villain from his name to Dot's gagged "Full...".
villain(L(11) - 0.4, W(15, "Full"))
b1 = window(music, L(11) - 0.4, W(15, "Full"))
music[:] = 0

# "But he didn't know one thing": a pad that builds; a light beat joins on
# "Five minutes a day" and lands on "zero".
prog = [["A3", "C4", "E4"], ["F3", "A3", "C4"], ["C3", "E3", "G3", "C4"], ["G3", "B3", "D4"]]
t = L(16) - 0.2
i = 0
zero = W(17, "zero")
while t < W(18, "paused"):
    put(music, t, pad([hz(m(x)) for x in prog[i % 4]], BAR, 0.9 if t < zero else 0.6))
    put(music, t, bass(hz(m(prog[i % 4][0]) - 12), BAR * 0.9, 0.35))
    i += 1
    t += BAR
t = L(17) - 0.1
k = 0
while t < zero:
    lvl = 0.35 + 0.65 * (t - L(17)) / (zero - L(17))
    put(music, t, kick(0.8 * lvl))
    put(music, t + BEAT / 2, hat(0.45 * lvl), pan=0.3)
    if k % 2 == 1:
        put(music, t, clap(0.4 * lvl))
    put(music, t + BEAT / 2, marimba(hz(m("E5") + (k % 4) * 2), 0.12 * lvl), pan=-0.3)
    k += 1
    t += BEAT
put(music, zero, crash(0.55))
put(music, zero, kick(1.0))
c1 = window(music, L(16) - 0.2, W(18, "paused"))
music[:] = 0

# Triumph: the theme a tone up, from Dot's "stop" until her next "Full
# stop!"; it comes back for "Yes, Dot", then gives way to the whisper.
win = W(20, "stop")
theme(win, W(23, "Full"), THEME_D, transpose=2)
put(music, win, crash(0.9))
e1 = window(music, win, W(23, "Full"))
music[:] = 0
theme(L(24) - 0.05, L(25), THEME_D, transpose=2, hook=False)
put(music, L(25) - 0.02, pad([hz(m(x)) for x in ["D3", "F#3", "A3", "D4"]], 1.0, 0.45, 0.02, 1.0))
e2 = window(music, L(24) - 0.05, W(25, "whispered"), 0.4)
music[:] = 0

# The whisper: a low drone and glassy notes until "boss".
t0 = W(25, "whispered")
dur = W(27, "boss") - t0
tt = T(dur)
drone = (np.sin(2 * np.pi * 55 * tt) + 0.5 * np.sin(2 * np.pi * 58.3 * tt)) * np.minimum(1, tt / 1.2) * 0.25
put(music, t0, drone)
for j, (dt, note) in enumerate([(0.6, "B5"), (1.8, "F6"), (3.1, "C6"), (4.2, "F#5")]):
    put(music, t0 + dt, bell(hz(m(note)), 0.08, 2.5, 1.2), pan=(-0.5 if j % 2 else 0.5))
f1 = window(music, t0, W(27, "boss"), 0.05)
music[:] = 0

# End card: the theme's first two bars and a final chord.
ec = END_CARD_AT
final = ec + 6 * BEAT
theme(ec, final - 0.02, THEME_C)
put(music, final, kick(1.0))
put(music, final, crash(0.7))
put(music, final, sum_sigs([marimba(hz(m(x)), 0.3) for x in ["C5", "E5", "G5", "C6"]]))
put(music, final, bass(hz(m("C2")), 1.0, 0.6))
g1 = window(music, ec, TOTAL - 0.05, 0.3)

music = a1 + a2 + b1 + c1 + e1 + e2 + f1 + g1


# ---------------------------------------------------------------- reverb
def reverb(x, secs=1.3, wet=0.16):
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = np.stack([rng.standard_normal(n), rng.standard_normal(n)], 1) * np.exp(-t * 4.5)[:, None]
    ir[: int(0.012 * SR)] = 0
    ir /= np.sqrt((ir**2).sum(0))
    size = 1 << int(np.ceil(np.log2(len(x) + n)))
    out = np.zeros_like(x)
    for c in range(2):
        out[:, c] = np.fft.irfft(np.fft.rfft(x[:, c], size) * np.fft.rfft(ir[:, c], size), size)[: len(x)]
    return x + out * wet


music = reverb(music)


# ---------------------------------------------------------------- sound effects
def sweep(f0, f1, dur, shape="exp"):
    t = T(dur)
    k = t / dur
    f = f0 * (f1 / f0) ** k if shape == "exp" else f0 + (f1 - f0) * k
    return np.sin(2 * np.pi * np.cumsum(f) / SR), t


def sparkle(t, n=7, base=84, gain=0.5, spread=0.07):
    scale = [0, 2, 4, 7, 9]
    for i in range(n):
        note = base + scale[int(rng.integers(0, 5))] + 12 * int(rng.integers(0, 2))
        put(sfx, t + i * spread, bell(hz(note), gain * (0.6 + 0.4 * rng.random()), 0.8, 6), pan=float(rng.uniform(-0.6, 0.6)))


def whoosh(t, dur=0.6, gain=0.6, pan0=-0.7, pan1=0.7, bright=0.3):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    e = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2
    s = (brown(n) * (1 - bright) + hiss(n) * bright) * e * gain
    half = n // 2
    put(sfx, t - dur / 2, s[:half], 1, pan0)
    put(sfx, t, s[half:], 1, pan1)


def pop(t, f=700, gain=0.5, pan=0.0):
    s, tt = sweep(f, f * 2.2, 0.06)
    put(sfx, t, s * np.exp(-tt * 55) * gain, pan=pan)


def boing(t, f0=180, f1=520, dur=0.45, gain=0.5, pan=0.0):
    tt = T(dur)
    f = f0 + (f1 - f0) * (1 - np.exp(-tt * 9)) + 30 * np.sin(2 * np.pi * 14 * tt) * np.exp(-tt * 6)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    put(sfx, t, s * env(tt, 0.004, 5) * gain, pan=pan)


def bonk(t, gain=0.7):
    tt = T(0.4)
    s = np.sin(2 * np.pi * 820 * tt) * np.exp(-tt * 38) + 0.7 * np.sin(2 * np.pi * 1290 * tt) * np.exp(-tt * 55)
    s += 1.2 * np.sin(2 * np.pi * 95 * tt) * np.exp(-tt * 14)
    put(sfx, t, s * gain)


def tweet(t, n=3, gain=0.25):
    for i in range(n):
        s, tt = sweep(2400, 3400, 0.09)
        put(sfx, t + i * 0.14, s * env(tt, 0.005, 20) * gain, pan=(-0.4 if i % 2 else 0.4))


def thud(t, gain=0.6):
    tt = T(0.3)
    s = np.sin(2 * np.pi * 70 * tt) * np.exp(-tt * 16) + 0.4 * brown(len(tt)) * np.exp(-tt * 30)
    put(sfx, t, s * gain)


def boom(t, gain=1.0, dur=1.6):
    tt = T(dur)
    f = 34 + 70 * np.exp(-tt * 9)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2.6)
    s += 0.5 * brown(len(tt)) * np.exp(-tt * 5)
    put(sfx, t, s * gain)


def riser(t_end, dur=0.85, gain=0.5):
    tt = T(dur)
    k = tt / dur
    s, _ = sweep(180, 1400, dur)
    n = hiss(len(tt))
    put(sfx, t_end - dur, (s * 0.5 + n * 0.8) * k**2.2 * gain)


def heartbeat(t, gain=0.8):
    for dt, g in ((0, 1.0), (0.22, 0.7)):
        tt = T(0.25)
        s = np.sin(2 * np.pi * 52 * tt) * np.exp(-tt * 18)
        put(sfx, t + dt, s * g * gain)


def tick(t, f=1800, gain=0.35):
    tt = T(0.08)
    put(sfx, t, np.sin(2 * np.pi * f * tt) * np.exp(-tt * 90) * gain)


def whip(t, gain=0.7):
    whoosh(t - 0.05, 0.25, 0.35, -0.3, 0.6, 0.7)
    tt = T(0.03)
    put(sfx, t, hiss(len(tt)) * np.exp(-tt * 120) * 3.0 * gain, pan=0.5)


def stretch(t, dur=0.9, gain=0.35):
    tt = T(dur)
    f = 260 + 120 * np.sin(2 * np.pi * 2.2 * tt) + 160 * tt / dur
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.4 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    put(sfx, t, s * np.sin(np.pi * tt / dur) * gain)


def squeak(t, gain=0.3):
    for dt, (a, b) in ((0, (520, 620)), (0.16, (640, 470))):
        s, tt = sweep(a, b, 0.13)
        put(sfx, t + dt, s * np.sin(np.pi * tt / 0.13) * gain)


def coins(t0, t1, n=22, gain=0.22):
    for i in range(n):
        tt = t0 + (t1 - t0) * rng.random()
        put(sfx, tt, bell(hz(96 + int(rng.integers(0, 7))), gain * (0.5 + 0.5 * rng.random()), 0.4, 9), pan=float(rng.uniform(-0.8, 0.8)))


def pat(t, gain=0.5):
    for i in range(3):
        tt = T(0.09)
        put(sfx, t + i * 0.11, np.sin(2 * np.pi * 190 * tt) * np.exp(-tt * 50) * gain)


def stab_villain(t, gain=0.6):
    put(sfx, t, brass([hz(m(x)) for x in ["D2", "D3", "F3", "Ab3"]], 0.7, gain))
    put(sfx, t, tom(55, 0.8))


def sting(t, gain=0.45):
    for x in ["F5", "B5", "C6"]:
        put(sfx, t, bell(hz(m(x)), gain / 2, 2.2, 1.4), pan=0.0)
    put(sfx, t, tom(45, 0.6))


# Line 1: the superpower sparkle.
sparkle(W(1, "superpower") + 0.1)
# Line 2: the neighbour zooms off.
whoosh(W(2, "speed") + 0.15, 0.4, 0.35)
whoosh(W(2, "Tuesday") + 0.1, 0.7, 0.7)
# Line 3: the teacher vanishes, homework lands anyway.
tt = T(0.5)
put(sfx, W(3, "invisible") + 0.05, brown(len(tt)) * np.exp(-tt * 9) * 0.6)
sparkle(W(3, "invisible") + 0.1, 5, 88, 0.3, 0.05)
thud(W(3, "homework") + 0.1)
thud(W(3, "homework") + 0.32, 0.45)
# Line 4: thumbs-ups, then everywhere.
for i in range(3):
    pop(W(4, "thumbs-ups") + i * 0.09, 600 + 150 * i, 0.4, pan=(i - 1) * 0.5)
for i in range(4):
    pop(W(4, "like", 2) + i * 0.07, 700 + 100 * i, 0.35, pan=(i - 1.5) * 0.4)
for i in range(26):
    pop(W(4, "everywhere") + i * 0.045, float(rng.uniform(500, 1300)), 0.3, pan=float(rng.uniform(-0.9, 0.9)))
# Line 5: every um lifts him.
boing(W(5, "um", 1), 220, 440, 0.4, 0.4)
boing(W(5, "um", 2), 260, 560, 0.45, 0.45)
boing(W(5, "inch"), 300, 640, 0.35, 0.3)
# Line 6: the ceiling.
bonk(W(6, "ceiling") + 0.05)
tweet(W(6, "ceiling") + 0.35)
# Line 7: Dot pops in.
pop(W(7, "Dot"), 500, 0.6)
sparkle(W(7, "Dot") + 0.05, 5, 91, 0.35, 0.05)
# Line 9: "Full stop!"
whoosh(W(9, "stop") - 0.05, 0.3, 0.35, -0.6, 0.2, 0.5)
bonk(W(9, "stop") + 0.08, 0.8)
# Line 10: the sky goes purple.
whoosh(W(10, "purple"), 1.0, 0.7, -0.5, 0.5, 0.2)
boom(W(10, "purple"), 0.7)
# Line 11: Lord Run-On.
stab_villain(W(11, "Run-On"))
# Line 12: the full stops are stolen, the town gets tangled.
whoosh(W(12, "stole") + 0.1, 0.35, 0.45, 0.6, -0.6, 0.6)
sparkle(W(12, "stole") + 0.15, 6, 84, 0.25, 0.05)
stretch(W(12, "tangled") - 0.15)
# Line 14: the lasso.
whip(W(14, "grabbed") + 0.05)
# Line 15: the gag.
squeak(W(15, "mmf"))
# Line 16: "I'd been practising."
for i, note in enumerate(["C6", "E6", "G6", "C7"]):
    put(sfx, W(16, "practising") + i * 0.08, bell(hz(m(note)), 0.18, 1.0, 4), pan=-0.3 + i * 0.2)
# Line 17: the count down.
tick(W(17, "Fourteen"), 1500)
tick(W(17, "six"), 1700)
tick(W(17, "two"), 1950)
put(sfx, W(17, "zero"), bell(hz(m("G6")), 0.5, 2.0, 1.8))
sparkle(W(17, "zero") + 0.05, 6, 88, 0.25, 0.06)
# Line 18: the breath, then the pause.
whoosh(W(18, "breath") + 0.25, 0.9, 0.22, 0.0, 0.0, 0.15)
heartbeat(W(18, "paused") + 0.1)
heartbeat(W(18, "paused") + 0.65, 0.65)
# Line 19: "Your sentence is over."
riser(W(19, "over"), 0.9)
boom(W(19, "over"), 1.0)
put(sfx, W(19, "over"), crash(0.5))
# Line 20: Dot hits the ribbon end.
boom(W(20, "stop"), 0.9, 1.2)
for i in range(14):
    pop(W(20, "stop") + 0.02 + i * 0.03, float(rng.uniform(600, 1500)), 0.3, pan=float(rng.uniform(-0.9, 0.9)))
sparkle(W(20, "stop") + 0.1, 10, 86, 0.3, 0.05)
# Line 21: he flies.
whoosh(W(21, "float") + 0.1, 0.5, 0.25, -0.2, 0.2, 0.2)
whoosh(W(21, "flew") + 0.15, 0.9, 0.8, -0.8, 0.9, 0.45)
# Line 22: the full stops rain back down.
coins(W(22, "back") - 0.4, W(22, "back") + 1.3)
sparkle(W(22, "back"), 7, 88, 0.3, 0.06)
# Line 23: "Full stop!" (happy).
boing(W(23, "stop"), 300, 700, 0.35, 0.35)
# Line 24: pats.
pat(W(24, "Thank") - 0.05)
# Line 25: the whisper.
tt = T(1.2)
rev = hiss(len(tt)) * (tt / 1.2) ** 3
put(sfx, W(25, "whispered") - 0.9, rev * 0.5)
# Line 26: "you know?"
sting(W(26, "know"))
# Line 27: "has a boss."
boom(W(27, "boss") + 0.05, 1.0, 1.0)
put(sfx, W(27, "boss") + 0.05, crash(0.45, 1.0))
# End card: the words pop on.
pop(END_CARD_AT + 0.15, 600, 0.45)
pop(END_CARD_AT + 0.45, 800, 0.5)
sparkle(END_CARD_AT + 0.5, 8, 88, 0.3, 0.05)

# Nothing from the scene before may ring into the cut to black at "boss".
cut_at = W(27, "boss") + 0.06
quiet = np.ones(N)
a, b = int((cut_at + 1.0) * SR), int(END_CARD_AT * SR)
quiet[a:b] = np.linspace(1, 0, b - a) if b > a else 1
sfx *= quiet[:, None]


# ---------------------------------------------------------------- duck and write
def read_vo(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float64) / 32768


vo = read_vo(VO)
v = np.zeros(N)
v[: len(vo)] = vo[:N]
hop = 480
rms = np.sqrt(np.convolve(v**2, np.ones(hop) / hop, mode="same"))[::hop]
speak = np.clip(rms / 0.04, 0, 1)
# attack fast, release slow
g = np.zeros_like(speak)
for i in range(1, len(speak)):
    k = 0.5 if speak[i] > g[i - 1] else 0.06
    g[i] = g[i - 1] + (speak[i] - g[i - 1]) * k
duck = 1 - 0.55 * np.repeat(g, hop)[:N]
music *= duck[:, None]

music *= 0.32 / (np.abs(music).max() + 1e-9)
sfx *= 0.55 / (np.abs(sfx).max() + 1e-9)
bed = music + sfx
end = int(TOTAL * SR)
bed = bed[:end]
peak = np.abs(bed).max()
if peak > 0.95:
    bed *= 0.95 / peak

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((bed * 32767).astype(np.int16).tobytes())
print(f"{OUT}: {len(bed) / SR:.2f}s, peak {20 * np.log10(np.abs(bed).max()):.1f} dBFS")
