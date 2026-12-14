"""
The iPhone app's haptic patterns, written from the score (the YAY wave,
plan 2D and 5.2, WP4).

The score lives once, in lib/haptics.ts: each win's transients (ms from
its sound's start, intensity and sharpness) and at most one continuous
event after its landing. scripts/haptics/onsets.mts dumps it as JSON with
the sounds it sits on (lib/sound-recipes.ts), and this writes one AHAP
file per pattern, plus manifest.json, into each folder it is given:

    node scripts/haptics/onsets.mts | python3 -I scripts/haptics/make_ahap.py - public/haptics native/www/haptics

public/haptics/ is what the site serves (the plugin fetches it to retune a
binary without an App Store build); native/www/haptics/ is what the binary
carries (`npx cap sync` copies it to App/App/public/haptics). The two are
written from the same bytes, and scripts/haptics/validate_ahap.py holds
them to each other, to the score, and to the plugin's limits.

Two choices, both so the file says exactly what the score says:
  - every event is written as the score states it: a transient's
    intensity and sharpness unscaled, a continuous event held flat for its
    length. No ParameterCurve: a HapticIntensityControl curve scales every
    event in the pattern while it runs, the transients after it included
    (the milestone's settle at 656 ms sits inside its boom), so a curve
    would quietly take a transient under the budget's 0.5 floor;
  - nothing is dated or random, so a second run writes the same bytes.

Original work: generated from Ethos's own score, nothing taken from any
other app's haptics, sounds or animation.
"""

import hashlib
import json
import math
import sys
from pathlib import Path

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def note_name(freq):
    midi = round(69 + 12 * math.log2(freq / 440.0))
    return f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}"


def num(x):
    """A number as the file writes it: ms to seconds at 1 ms, values at 3 places, never -0."""
    v = round(float(x), 3)
    return 0.0 if v == 0 else v


def hit_of(at, sound, attack_ms):
    """The sound's hit this transient sits on (0 to attack_ms after it), or None."""
    if not sound:
        return None
    best = None
    for h in sound["hits"]:
        d = at - h
        if 0 <= d <= attack_ms and (best is None or d < at - best):
            best = h
    return best


def notes_at(sound, hit):
    """The notes struck on a hit (within 1 ms), named: "D5 mallet, A5 bell"."""
    struck = [n for n in sound["notes"] if abs(n["at"] - hit) <= 1 and n["voice"] != "pad"]
    if not struck:
        struck = [n for n in sound["notes"] if abs(n["at"] - hit) <= 1]
    seen = []
    for n in struck:
        label = f"{note_name(n['freq'])} {n['voice']}" + (" (reversed)" if n.get("env") == "reverse" else "")
        if label not in seen:
            seen.append(label)
    return ", ".join(seen[:4]) if seen else "its hit"


def describe(p):
    who = p["moment"] + (f" step {p['step']}" if p["step"] is not None else "")
    ts = p["transients"]
    landing = next(t for t in ts if t["land"])
    parts = [f"{len(ts)} transient{'s' if len(ts) != 1 else ''}", f"the landing at {landing['at']} ms"]
    c = p["continuous"]
    if c:
        parts.append(f"one continuous event {c['at']} to {c['at'] + c['ms']} ms")
    sound = f", felt with the {p['sound']} sound" if p["sound"] else ""
    return f"Ethos {who}{sound}: {', '.join(parts)}."


def ahap_for(p, contract):
    events = []
    for t in p["transients"]:
        events.append((t["at"], 0, {"Event": {
            "Time": num(t["at"] / 1000),
            "EventType": "HapticTransient",
            "EventParameters": [
                {"ParameterID": "HapticIntensity", "ParameterValue": num(t["i"])},
                {"ParameterID": "HapticSharpness", "ParameterValue": num(t["s"])},
            ],
        }}))
    c = p["continuous"]
    if c:
        events.append((c["at"], 1, {"Event": {
            "Time": num(c["at"] / 1000),
            "EventType": "HapticContinuous",
            "EventDuration": num(c["ms"] / 1000),
            "EventParameters": [
                {"ParameterID": "HapticIntensity", "ParameterValue": num(c["i"])},
                {"ParameterID": "HapticSharpness", "ParameterValue": num(c["s"])},
            ],
        }}))
    events.sort(key=lambda e: (e[0], e[1]))
    meta = {
        "Project": "Ethos",
        "Description": describe(p),
        "EthosPattern": p["name"],
        "EthosMoment": p["moment"],
        "EthosRank": p["rank"],
        "EthosGuardSpanMs": p["guardSpanMs"],
        "EthosContract": contract,
        "EthosSource": "lib/haptics.ts, written by scripts/haptics/make_ahap.py: edit the score, not this file",
    }
    if p["step"] is not None:
        meta["EthosStep"] = p["step"]
    if p["sound"]:
        meta["EthosSound"] = p["sound"]
    if p["size"]:
        meta["EthosSize"] = p["size"]
    return {"Version": 1.0, "Metadata": meta, "Pattern": [e[2] for e in events]}


def sync_lines(p, sound, attack_ms):
    out = []
    for t in p["transients"]:
        hit = hit_of(t["at"], sound, attack_ms)
        on = f"<- {notes_at(sound, hit)} (hit at {hit} ms, +{t['at'] - hit})" if hit is not None else "<- no sound: its own beat"
        land = "  the landing" if t["land"] else ""
        out.append(f"{t['at']:4d} ms  transient  {t['i']:.2f}/{t['s']:.2f}  {on}{land}")
    c = p["continuous"]
    if c:
        out.append(f"{c['at']:4d} ms  continuous {c['ms']} ms  {c['i']:.2f}/{c['s']:.2f}, held flat, after the landing")
    return out


def main(argv):
    if len(argv) < 3:
        print(__doc__)
        return 2
    src = sys.stdin if argv[1] == "-" else open(argv[1], encoding="utf-8")
    score = json.load(src)
    contract = score["contract"]
    limits = score["limits"]
    attack_ms = score["budget"]["attackMs"]
    files = {}
    rows = []
    for p in score["patterns"]:
        sound = score["sounds"].get(p["sound"]) if p["sound"] else None
        text = json.dumps(ahap_for(p, contract), indent=1, ensure_ascii=True) + "\n"
        data = text.encode("utf-8")
        files[p["file"]] = data
        c = p["continuous"]
        end = max([t["at"] for t in p["transients"]] + ([c["at"] + c["ms"]] if c else []))
        events = len(p["transients"]) + (1 if c else 0)
        if end > limits["patternMs"] or events > limits["events"] or (c and c["ms"] > limits["continuousMs"]):
            print(f"{p['name']}: over the plugin's limits ({end} ms, {events} events)", file=sys.stderr)
            return 1
        row = {
            "name": p["name"],
            "file": p["file"],
            "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
            "moment": p["moment"],
            "rank": p["rank"],
            "guardSpanMs": p["guardSpanMs"],
            "durationMs": end,
            "events": events,
            "sync": sync_lines(p, sound, attack_ms),
        }
        if p["step"] is not None:
            row["step"] = p["step"]
        if p["sound"]:
            row["sound"] = p["sound"]
        if p["size"]:
            row["size"] = p["size"]
        rows.append(row)
    manifest = {
        "contract": contract,
        "about": "Ethos's haptic patterns for EthosHapticsPlugin (native/ios/App/App/CapacitorView.swift). "
                 "Written from lib/haptics.ts by scripts/haptics/make_ahap.py; checked by scripts/haptics/validate_ahap.py. "
                 "Times are ms from the pattern's sound's start; each transient sits on a hit of that sound.",
        "limits": limits,
        "patterns": rows,
    }
    manifest_bytes = (json.dumps(manifest, indent=1, ensure_ascii=True) + "\n").encode("utf-8")
    for folder in argv[2:]:
        d = Path(folder)
        d.mkdir(parents=True, exist_ok=True)
        keep = set(files) | {"manifest.json"}
        for old in d.glob("*.ahap"):
            if old.name not in keep:
                old.unlink()
        for name, data in files.items():
            (d / name).write_bytes(data)
        (d / "manifest.json").write_bytes(manifest_bytes)
    total = sum(len(b) for b in files.values())
    print(f"{len(files)} patterns, {total} bytes, manifest {len(manifest_bytes)} bytes, into {', '.join(argv[2:])}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
