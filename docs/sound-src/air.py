"""`air`: the huge tier's bright top, cut hit-first. Original to Ethos.

Standalone on purpose (critique: provenance): this script alone, run whole, rebuilds the file
byte for byte. Its random stream is its own (seed 571), so nothing else has to be drawn first.
No samples, no reference audio: sine partials (the library's glass voice ratios), band-passed
noise and envelopes.

Shape (critic-feel #9):
  - full level within 10 ms
  - three glass pings inside the first 150 ms, on E7, B7, F#8: in D major, and on no partial
    of any huge landing (D6, F#6, A6, D7 glass, the D major brass and pads), so the layer never
    sums with a note at an arbitrary phase (the first cut, on D7 F#7 A7 D8, made mastered swing
    from -12.7 to -15.0 LUFS-M with its start time alone)
  - a high hiss 10 dB under the pings
  - down to -40 dB under its peak by 450 ms, 0.5 s long
Peak-normalised to -6 dBFS (a layer, never a sound alone). 44.1 kHz, 16-bit, mono.

Run: python3 -I air.py <out_dir>    -> <out_dir>/air.wav
"""
import sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 44100
LEN = 0.50
rng = np.random.default_rng(571)


def hz(name):
    names = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}
    p, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((names[p] + 12 * (o + 1) - 69) / 12)


def tt(d):
    return np.arange(int(round(d * SR))) / SR


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype="band", fs=SR, output="sos"), x)


def ping(name, dur, tau):
    """A small glass ping: the glass voice's partial ratios, the upper ones dying first."""
    f = hz(name)
    t = tt(dur)
    y = np.zeros_like(t)
    for r, a, k in ((1, 1.0, 1.0), (2.76, 0.35, 0.5), (5.40, 0.12, 0.25)):
        if f * r > SR / 2 - 500:
            continue
        y += a * np.sin(2 * np.pi * f * r * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / (tau * k))
    return y * np.minimum(1, t / 0.0015)


def place(total, events):
    y = np.zeros(int(round(total * SR)))
    for off, s, g in events:
        i = int(round(off * SR))
        s = s[: len(y) - i]
        y[i : i + len(s)] += g * s
    return y


# Three pings, all inside 150 ms, rising, each a touch quieter (the first is the hit).
PINGS = [("E7", 0.000, 1.00), ("B7", 0.045, 0.80), ("F#8", 0.095, 0.62)]
TAU = 0.085  # exp(-t/tau): -40 dB at 4.6 tau = 0.39 s after each ping
y = place(LEN, [(off, ping(n, LEN - off, TAU), g) for n, off, g in PINGS])

# The hiss: 6 to 12 kHz, in at 4 ms, gone with the pings, 10 dB under them.
t = tt(LEN)
noise = band(rng.standard_normal(len(t)), 6000, 12000)
env = np.minimum(1, t / 0.004) * np.exp(-t / 0.07)
hiss = noise * env
rms = lambda x: np.sqrt(np.mean(x[: int(0.15 * SR)] ** 2))
hiss *= (rms(y) / max(rms(hiss), 1e-12)) * 10 ** (-10 / 20)
y = y + hiss

# A small dry room of its own (the kit plays the layer with wet 0).
ir_t = tt(0.18)
ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.03)
ir /= np.sqrt(np.sum(ir**2))
wet = np.convolve(y, ir)[: len(y)]
y = 0.88 * y + 0.12 * wet

y -= np.mean(y)
fade = int(0.04 * SR)
y[-fade:] *= np.linspace(1, 0, fade) ** 2
y[:32] *= np.linspace(0, 1, 32)
y = y / np.max(np.abs(y)) * 10 ** (-6 / 20)
wavfile.write(f"{sys.argv[1]}/air.wav", SR, (y * 32767).astype(np.int16))
print("air.wav", f"{LEN:.2f}s")
