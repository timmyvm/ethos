"""
Checks Ethos's AHAP files before a phone ever parses them (the YAY wave,
plan 5.2 and 5.5, WP4). Nobody here has a Taptic Engine, so this is the
gate a laptop can run; the XCTest under native/ios-tests is the gate a
Mac runs with Apple's own AHAP reader.

    python3 -I scripts/haptics/validate_ahap.py public/haptics/*.ahap
    node scripts/haptics/onsets.mts > /tmp/score.json
    python3 -I scripts/haptics/validate_ahap.py --score /tmp/score.json --twin native/www/haptics public/haptics/*.ahap

Every file:
  - is JSON with only Version (1.0), Metadata and Pattern at the top, and
    a name the plugin takes ([a-z0-9-], at most 40, then .ahap);
  - holds only HapticTransient and HapticContinuous events (no audio, no
    file paths, no ParameterCurve or dynamic Parameter: a curve would scale
    the transients under it), each parameter known and between 0 and 1;
  - keeps the plugin's limits, which EthosHapticsPlugin enforces again on
    the phone: at most 2.6 s, at most 64 events, no continuous event over
    1.2 s;
  - keeps the score's budget: transients at least 80 ms apart, each at 0.5
    or more, at most one continuous event, not before the first transient,
    at most 300 ms at 0.30 or less, or the huge tier's boom (180 to 300 ms
    at 0.40/0.10 or less);
  - is listed in the manifest.json beside it, with its bytes and sha256
    (the plugin refuses a download that does not match).
With --score (onsets.mts's dump): every file says exactly what lib/haptics.ts
says, every pattern in the score has its file, the manifest lists nothing
else, and each transient sits on a hit of its sound, 0 to 18 ms after it.
With --twin DIR: DIR holds byte-identical copies, its manifest included.

Exit 0 when all pass; 1 with each failure named.
"""

import hashlib
import json
import re
import sys
from pathlib import Path

NAME = re.compile(r"^[a-z0-9-]{1,40}\.ahap$")
LIMITS = {"patternMs": 2600, "events": 64, "continuousMs": 1200}
KNOWN = {"HapticIntensity", "HapticSharpness", "AttackTime", "DecayTime", "ReleaseTime", "Sustained"}
GAP_MS = 80
FLOOR = 0.5
GLOW = (300, 0.30)
BOOM = (180, 300, 0.40, 0.10)
ATTACK_MS = 18


def ms(x):
    return round(float(x) * 1000)


def read_events(path, fail):
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001 - any parse failure is the finding
        fail(f"{path.name}: not JSON ({e})")
        return None
    if not isinstance(doc, dict):
        fail(f"{path.name}: not an object")
        return None
    extra = set(doc) - {"Version", "Metadata", "Pattern"}
    if extra:
        fail(f"{path.name}: unexpected top-level keys {sorted(extra)}")
    if doc.get("Version") != 1.0:
        fail(f"{path.name}: Version {doc.get('Version')!r}, not 1.0")
    pattern = doc.get("Pattern")
    if not isinstance(pattern, list) or not pattern:
        fail(f"{path.name}: no Pattern")
        return None
    events = []
    for k, item in enumerate(pattern):
        if not isinstance(item, dict) or list(item) != ["Event"]:
            fail(f"{path.name}: item {k} is {list(item) if isinstance(item, dict) else item!r}, only Event is allowed")
            continue
        e = item["Event"]
        kind = e.get("EventType")
        if kind not in ("HapticTransient", "HapticContinuous"):
            fail(f"{path.name}: item {k} is a {kind}, only haptic events are allowed")
            continue
        if "EventWaveformPath" in e:
            fail(f"{path.name}: item {k} names a waveform file")
        t = e.get("Time")
        if not isinstance(t, (int, float)) or t < 0:
            fail(f"{path.name}: item {k} has Time {t!r}")
            continue
        params = {}
        for prm in e.get("EventParameters", []):
            pid, val = prm.get("ParameterID"), prm.get("ParameterValue")
            if pid not in KNOWN:
                fail(f"{path.name}: item {k} has an unknown parameter {pid!r}")
            elif not isinstance(val, (int, float)) or not 0 <= val <= 1:
                fail(f"{path.name}: item {k} {pid} is {val!r}, outside 0 to 1")
            else:
                params[pid] = float(val)
        ev = {"kind": kind, "at": ms(t), "i": params.get("HapticIntensity"), "s": params.get("HapticSharpness")}
        if ev["i"] is None or ev["s"] is None:
            fail(f"{path.name}: item {k} states no intensity or sharpness")
        if kind == "HapticContinuous":
            d = e.get("EventDuration")
            if not isinstance(d, (int, float)) or d <= 0:
                fail(f"{path.name}: item {k} has EventDuration {d!r}")
                continue
            ev["ms"] = ms(d)
        events.append(ev)
    return doc, events


def check_budget(name, events, fail):
    ts = sorted((e for e in events if e["kind"] == "HapticTransient"), key=lambda e: e["at"])
    cs = [e for e in events if e["kind"] == "HapticContinuous"]
    if not ts:
        fail(f"{name}: no transient")
        return
    end = max([e["at"] for e in ts] + [c["at"] + c["ms"] for c in cs])
    if end > LIMITS["patternMs"]:
        fail(f"{name}: runs {end} ms, over the plugin's {LIMITS['patternMs']}")
    if len(events) > LIMITS["events"]:
        fail(f"{name}: {len(events)} events, over the plugin's {LIMITS['events']}")
    for a, b in zip(ts, ts[1:]):
        if b["at"] - a["at"] < GAP_MS:
            fail(f"{name}: transients at {a['at']} and {b['at']} closer than {GAP_MS} ms")
    for t in ts:
        if t["i"] is not None and t["i"] < FLOOR:
            fail(f"{name}: transient at {t['at']} at {t['i']}, under {FLOOR}")
    if len(cs) > 1:
        fail(f"{name}: {len(cs)} continuous events, at most one")
    for c in cs:
        if c["ms"] > LIMITS["continuousMs"]:
            fail(f"{name}: a continuous event of {c['ms']} ms, over the plugin's {LIMITS['continuousMs']}")
        if c["at"] < ts[0]["at"]:
            fail(f"{name}: a continuous event swells before its first transient")
        glow = c["ms"] <= GLOW[0] and (c["i"] or 0) <= GLOW[1] + 1e-9
        boom = BOOM[0] <= c["ms"] <= BOOM[1] and (c["i"] or 0) <= BOOM[2] + 1e-9 and (c["s"] or 0) <= BOOM[3] + 1e-9
        if not (glow or boom):
            fail(f"{name}: a continuous event of {c['ms']} ms at {c['i']}/{c['s']} is neither a glow nor the boom")


def check_manifest(folder, files, fail):
    mpath = folder / "manifest.json"
    if not mpath.exists():
        fail(f"{folder}: no manifest.json beside the patterns")
        return None
    try:
        manifest = json.loads(mpath.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        fail(f"{mpath}: not JSON ({e})")
        return None
    rows = {r.get("file"): r for r in manifest.get("patterns", [])}
    if not isinstance(manifest.get("contract"), int):
        fail(f"{mpath}: no contract")
    for f in files:
        r = rows.get(f.name)
        if not r:
            fail(f"{mpath}: does not list {f.name}")
            continue
        data = f.read_bytes()
        if r.get("bytes") != len(data):
            fail(f"{mpath}: {f.name} is {len(data)} bytes, the manifest says {r.get('bytes')}")
        if r.get("sha256") != hashlib.sha256(data).hexdigest():
            fail(f"{mpath}: {f.name}'s sha256 is not the manifest's")
        if r.get("name") != f.name[: -len(".ahap")]:
            fail(f"{mpath}: {f.name} is listed as {r.get('name')!r}")
    for name in rows:
        if not (folder / name).exists():
            fail(f"{mpath}: lists {name}, which is not there")
    return manifest


def check_score(score, parsed, manifest, folder, fail):
    by_file = {p["file"]: p for p in score["patterns"]}
    for p in score["patterns"]:
        if p["file"] not in parsed:
            fail(f"{p['file']}: in the score (lib/haptics.ts) but not given here")
    if manifest is not None:
        listed = {r.get("file") for r in manifest.get("patterns", [])}
        if listed != set(by_file):
            fail(f"{folder}/manifest.json lists {sorted(listed ^ set(by_file))} unlike the score")
        if manifest.get("contract") != score["contract"]:
            fail(f"{folder}/manifest.json is contract {manifest.get('contract')}, the page speaks {score['contract']}")
    for fname, events in parsed.items():
        p = by_file.get(fname)
        if not p:
            fail(f"{fname}: not a pattern of the score (lib/haptics.ts ahapPatterns)")
            continue
        want = [{"kind": "HapticTransient", "at": t["at"], "i": round(t["i"], 3), "s": round(t["s"], 3)} for t in p["transients"]]
        c = p["continuous"]
        if c:
            want.append({"kind": "HapticContinuous", "at": c["at"], "ms": c["ms"], "i": round(c["i"], 3), "s": round(c["s"], 3)})
        got = [{k: (round(v, 3) if isinstance(v, float) else v) for k, v in e.items()} for e in events]
        key = lambda e: (e["at"], e["kind"])  # noqa: E731
        if sorted(got, key=key) != sorted(want, key=key):
            fail(f"{fname}: says {sorted(got, key=key)}, the score says {sorted(want, key=key)}: run make_ahap.py again")
        sound = score["sounds"].get(p["sound"]) if p["sound"] else None
        if sound:
            for t in p["transients"]:
                if not any(0 <= t["at"] - h <= ATTACK_MS for h in sound["hits"]):
                    fail(f"{fname}: the transient at {t['at']} ms sits on no hit of {p['sound']} ({sound['hits']})")


def main(argv):
    args = argv[1:]
    score_path = twin = None
    files = []
    while args:
        a = args.pop(0)
        if a == "--score":
            score_path = args.pop(0)
        elif a == "--twin":
            twin = Path(args.pop(0))
        elif a in ("-h", "--help"):
            print(__doc__)
            return 0
        else:
            files.append(Path(a))
    findings = []
    fail = findings.append
    if not files:
        fail("no .ahap files given")
    parsed = {}
    for f in files:
        if not NAME.match(f.name):
            fail(f"{f.name}: not a name the plugin takes ([a-z0-9-], at most 40, then .ahap)")
        got = read_events(f, fail)
        if got is None:
            continue
        _doc, events = got
        check_budget(f.name, events, fail)
        parsed[f.name] = events
    manifests = {}
    for folder in sorted({f.parent for f in files}):
        manifests[folder] = check_manifest(folder, [f for f in files if f.parent == folder], fail)
    if score_path:
        score = json.loads(Path(score_path).read_text(encoding="utf-8"))
        for folder, manifest in manifests.items():
            check_score(score, {f.name: parsed[f.name] for f in files if f.parent == folder and f.name in parsed}, manifest, folder, fail)
    if twin:
        for f in files + sorted({f.parent / "manifest.json" for f in files}):
            other = twin / f.name
            if not other.exists():
                fail(f"{twin}: has no {f.name}")
            elif other.read_bytes() != f.read_bytes():
                fail(f"{twin}/{f.name} differs from {f}")
        theirs = {p.name for p in twin.glob("*.ahap")}
        ours = {f.name for f in files}
        for extra in sorted(theirs - ours):
            fail(f"{twin}/{extra} has no twin here")
    for line in findings:
        print(f"FAIL  {line}")
    total = sum(f.stat().st_size for f in files if f.exists())
    print(f"{len(files)} patterns, {total} bytes: {'all pass' if not findings else f'{len(findings)} failures'}")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
