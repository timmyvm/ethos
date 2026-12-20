"""Caption word times from the voice itself.

For each voiced post in marketing/launch/posts.json (sound "vo"), this reads
public/audio/vo/<id>.m4a, transcribes it with faster-whisper small.en (word
timestamps), and gives every caption word (vo_full, split on spaces) the
time it is spoken. The captions keep the script's spelling ("1000",
"speakethos.com", "Demos"), the times come from the take, which was read
from vo_tts ("a thousand", "speak ethos dot com", "Deemos").

1. Both texts are reduced to spoken tokens (numbers to words, "Q&A" to
   "q and a", "speakethos.com" to "speak ethos dot com", "Deemos" to
   "demos") and aligned with difflib. A caption word takes the start of the
   first Whisper word it matches and the end of the last; a word Whisper
   missed is placed between its neighbours.
2. Whisper's starts trail the voice at the start of a phrase (marketing/
   video/README.md). After a pause (90 ms or more under -45 dBFS, 5 ms
   windows) a word starts at the energy onset, the first window at or over
   -30 dBFS, when that comes before Whisper's start.
3. Whisper's start can also lead the voice: it puts a word's start at the
   end of the word before, ahead of the pause between them (review 1, L4).
   When a word's own span holds a pause (90 ms or more under -45 dBFS)
   within 0.9 s of its start, it starts at the onset after that pause.

Writes src/vo/<id>.json: {id, file, seconds, text, words: [{i, text, start,
end}]} and prints any caption word that matched nothing.

usage: fw/bin/python -I scripts/words.py [id ...]   (run from marketing/posts)
       fw/bin/python -I scripts/words.py --check [id ...]
--check transcribes the rendered out/<id>.mp4 instead and compares what is
heard with vo_full, spoken token by spoken token: prints every word missing
or extra, and exits 1 if any post differs.
Needs ffmpeg, numpy and faster-whisper (the session's venv).
"""
import difflib
import json
import os
import re
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
POSTS = json.load(open(os.path.join(ROOT, "..", "launch", "posts.json")))["posts"]

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def say(n: int) -> list:
    if n < 20:
        return [ONES[n]]
    if n < 100:
        return [TENS[n // 10]] + (say(n % 10) if n % 10 else [])
    if n < 1000:
        head = say(n // 100) + ["hundred"]
        return head + (say(n % 100) if n % 100 else [])
    head = say(n // 1000) + ["thousand"]
    return head + (say(n % 1000) if n % 1000 else [])


def spoken(token: str) -> list:
    """A written token as the words a voice says for it, lowercase."""
    t = token.lower().strip()
    t = t.replace("’", "'").replace("‘", "'").replace("“", "").replace("”", "")
    bare = t.strip(".,:;!?\"' ")
    if bare == "speakethos.com":
        return ["speak", "ethos", "dot", "com"]
    # Whisper splits the address into " speakethos" and ".com." (review 1, M1): each half keeps its own spoken words
    if bare == "speakethos":
        return ["speak", "ethos"]
    if bare == "com" and t.lstrip().startswith("."):
        return ["dot", "com"]
    t = t.replace("q&a", "q and a")
    out = []
    for part in re.split(r"[\s\-]+", t):
        part = part.strip(".,:;!?\"'()")
        if not part:
            continue
        if re.fullmatch(r"\d+\.\d+", part):
            a, b = part.split(".")
            out += say(int(a)) + ["point"] + [ONES[int(c)] for c in b]
        elif re.fullmatch(r"\d+", part):
            n = int(part)
            # "1000" is said "a thousand"; "100" "a hundred" by the take
            if n in (100, 1000):
                out += ["a", "hundred" if n == 100 else "thousand"]
            else:
                out += say(n)
        else:
            part = re.sub(r"[^a-z'&]", "", part)
            if part == "deemos":
                part = "demos"
            # Whisper spells the colour the American way; the captions keep "grey" (h01)
            if part == "gray":
                part = "grey"
            if part:
                out += part.split("&") if "&" in part else [part]
    return out


# A tier's letter as the take says it (h02's vo_tts spells "Eff tier", "Ay tier", "Bee tier", "See tier", "Dee tier"
# so Fraser never reads "uh tier"): before "tier", Whisper's word and the caption's letter are the same token.
TIER_LETTER = {"eff": "f", "ef": "f", "f": "f", "ay": "a", "a": "a", "bee": "b", "b": "b", "see": "c", "sea": "c", "c": "c", "dee": "d", "d": "d"}


def flat(tokens):
    """Spoken tokens of a list of written tokens, each tagged with its owner."""
    seq, owner = [], []
    for i, tok in enumerate(tokens):
        for s in spoken(tok):
            seq.append(s.replace("'", ""))
            owner.append(i)
    for k in range(len(seq) - 1):
        if seq[k + 1] in ("tier", "tear") and seq[k] in TIER_LETTER:
            seq[k] = TIER_LETTER[seq[k]]
            seq[k + 1] = "tier"
    return seq, owner


def energy(path):
    SR, HOP = 48000, 240
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    n = len(x) // HOP
    db = 10 * np.log10(np.mean(x[: n * HOP].reshape(n, HOP) ** 2, axis=1) + 1e-12)
    return db, len(x) / SR


def check(want):
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    bad = 0
    for post in POSTS:
        if post.get("sound") != "vo" or not post.get("vo_full") or post.get("needs_timothy"):
            continue
        pid = post["id"]
        if want and pid not in want:
            continue
        mp4 = os.path.join(ROOT, "out", f"{pid}.mp4")
        if not os.path.exists(mp4):
            print(f"{pid}: no {mp4}")
            bad += 1
            continue
        segs, _ = model.transcribe(mp4, word_timestamps=False, beam_size=5, vad_filter=False,
                                   initial_prompt="Ethos, Demos, speakethos.com, Q&A")
        heard = " ".join(s.text.strip() for s in segs)
        a, _ = flat(post["vo_full"].split())
        b, _ = flat(heard.split())
        sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
        diffs = [(op, " ".join(a[i1:i2]), " ".join(b[j1:j2])) for op, i1, i2, j1, j2 in sm.get_opcodes() if op != "equal"]
        status = "same words" if not diffs else f"{len(diffs)} difference(s)"
        print(f"{pid}: {status} ({len(a)} script tokens, {len(b)} heard)")
        for op, x, y in diffs:
            print(f"   {op}: script [{x}] heard [{y}]")
        bad += 1 if diffs else 0
    sys.exit(1 if bad else 0)


def main():
    if sys.argv[1:2] == ["--check"]:
        return check(set(sys.argv[2:]))
    want = set(sys.argv[1:])
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    for post in POSTS:
        if post.get("sound") != "vo" or not post.get("vo_full"):
            continue
        pid = post["id"]
        if want and pid not in want:
            continue
        audio = os.path.join(ROOT, "public", "audio", "vo", f"{pid}.m4a")
        segs, _ = model.transcribe(audio, word_timestamps=True, beam_size=5, vad_filter=False,
                                   initial_prompt="Ethos, Demos, speakethos.com, Q&A")
        heard = [w for s in segs for w in s.words]
        caption = post["vo_full"].split()
        cseq, cown = flat(caption)
        hseq, hown = flat([w.word for w in heard])
        sm = difflib.SequenceMatcher(a=cseq, b=hseq, autojunk=False)
        starts = [None] * len(caption)
        ends = [None] * len(caption)
        for a, b, size in sm.get_matching_blocks():
            for k in range(size):
                ci, hi = cown[a + k], hown[b + k]
                w = heard[hi]
                starts[ci] = w.start if starts[ci] is None else min(starts[ci], w.start)
                ends[ci] = w.end if ends[ci] is None else max(ends[ci], w.end)
        # the same letters split another way ("a count" heard as "account"): the caption words share the heard span,
        # each by its share of the letters
        for op, i1, i2, j1, j2 in sm.get_opcodes():
            if op != "replace" or "".join(cseq[i1:i2]) != "".join(hseq[j1:j2]):
                continue
            w0, w1 = heard[hown[j1]], heard[hown[j2 - 1]]
            span, total, done = w1.end - w0.start, len("".join(cseq[i1:i2])), 0
            for k in range(i1, i2):
                ci = cown[k]
                s0 = w0.start + span * done / total
                done += len(cseq[k])
                s1 = w0.start + span * done / total
                starts[ci] = s0 if starts[ci] is None else min(starts[ci], s0)
                ends[ci] = s1 if ends[ci] is None else max(ends[ci], s1)
        missed = [caption[i] for i in range(len(caption)) if starts[i] is None]
        # fill a missed word between its neighbours
        for i in range(len(caption)):
            if starts[i] is None:
                prev_end = next((ends[j] for j in range(i - 1, -1, -1) if ends[j] is not None), 0.0)
                nxt = next((starts[j] for j in range(i + 1, len(caption)) if starts[j] is not None), prev_end + 0.3)
                starts[i] = prev_end + 0.02
                ends[i] = max(starts[i] + 0.05, nxt - 0.02)
        # rule 2: the energy onset after a pause
        db, seconds = energy(audio)
        ON, SIL, PAUSE = -30.0, -45.0, 18
        moved = 0
        moved_later = 0
        for i in range(len(caption)):
            lo = int((ends[i - 1] if i else 0.0) / 0.005)
            hi = int((starts[i] + 0.05) / 0.005)
            hi = min(hi, len(db) - 1)
            if hi <= lo:
                continue
            quiet = 0
            onset = None
            for k in range(lo, hi + 1):
                if db[k] < SIL:
                    quiet += 1
                elif db[k] >= ON and quiet >= PAUSE:
                    onset = k * 0.005
                    break
            if onset is not None and onset < starts[i] and starts[i] - onset < 0.3:
                starts[i] = round(onset, 3)
                moved += 1
                continue
            # rule 3: a start that Whisper put before a pause (in the last word's tail or in the
            # silence) moves later, to the onset after that pause
            k0 = int(starts[i] / 0.005)
            # up to 2 s: a held pause Whisper hid inside the next word (h01 opens 1.4 s mid-sentence)
            stop = min(len(db) - 1, k0 + 400, int(ends[i] / 0.005) - 10)
            run = 0
            paused = False
            later = None
            for k in range(k0, max(k0, stop)):
                if db[k] < SIL:
                    run += 1
                    continue
                paused = paused or run >= PAUSE
                if paused and db[k] >= ON:
                    later = k * 0.005
                    break
                if not paused:
                    run = 0
            if later is not None and later - starts[i] > 0.05:
                starts[i] = round(later, 3)
                moved_later += 1
        words = [{"i": i, "text": caption[i], "start": round(float(starts[i]), 3), "end": round(float(max(ends[i], starts[i] + 0.04)), 3)}
                 for i in range(len(caption))]
        out = {"id": pid, "file": f"audio/vo/{pid}.m4a", "seconds": round(seconds, 3), "text": post["vo_full"], "words": words}
        with open(os.path.join(ROOT, "src", "vo", f"{pid}.json"), "w") as f:
            json.dump(out, f, indent=1)
            f.write("\n")
        heard_text = " ".join(w.word.strip() for w in heard)
        print(f"{pid}: {len(words)} words, {seconds:.2f} s, onsets moved earlier {moved}, later {moved_later}, missed {missed}")
        print(f"   heard: {heard_text}")


if __name__ == "__main__":
    main()
