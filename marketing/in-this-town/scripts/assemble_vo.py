"""Cut a full narration take into its lines and re-time it.

    python3 scripts/assemble_vo.py take.mp3 words.json voice/ep1/lines.json out/vo

take.mp3 is the whole script read in one Higgsfield request; words.json is
scripts/transcribe.py's output for it; lines.json is the script, one string
per line. It aligns Whisper's words to the script, finds each line's edges on
the waveform, shortens any silence inside a line to MAXSIL, places the lines
with the gaps in `gap` (the comedy beats live there: the long gaps before
"Then one morning", "But he didn't know" and "So I looked him in the eye"),
then speeds the whole take up by TEMPO. It writes out/vo/vo.wav and
out/vo/timeline.json; convert the wav to public/audio/epN-vo.flac and copy the
json to src/epN-timeline.json.

`speakers`, `gap` and `MAXSIL` are Episode 1's (27 lines). A new episode
edits them first: one speaker letter per line (M Milo, D Dot, V villain,
X anyone else), and a gap per line in seconds before the speed-up.
"""
# Split the narration take into its 27 lines (Whisper words aligned to the script),
# refine each line's edges on the waveform, then re-space the lines and speed up slightly.
import json, re, subprocess, sys, difflib, numpy as np
SR = 48000
take, words_json, lines_json, out_dir = sys.argv[1:5]
TEMPO = 1.07
MAXSIL = {i: 0.30 for i in range(27)}
MAXSIL.update({0: 0.42, 16: 0.42, 17: 0.4, 25: 0.4, 26: 0.4})
speakers = ["M"]*8 + ["D"] + ["M"]*3 + ["V"] + ["M"] + ["D"] + ["M"]*4 + ["D"] + ["M"]*2 + ["D"] + ["M"]*2 + ["X"] + ["M"]
# gap BEFORE line i (seconds, pre-tempo)
gap = {i: 0.28 for i in range(27)}
gap.update({0: 0.0, 8: 0.22, 9: 0.65, 12: 0.25, 14: 0.2, 15: 0.55, 18: 1.0, 19: 0.18, 20: 0.35, 22: 0.18, 23: 0.25, 24: 0.6, 25: 0.45, 26: 0.7})

raw = subprocess.run(['ffmpeg','-v','error','-i',take,'-f','s16le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout
x = np.frombuffer(raw, np.int16).astype(np.float32)/32768
hop = int(0.01*SR)
env = np.array([np.sqrt((x[i:i+hop]**2).mean()) for i in range(0, len(x)-hop, hop)])
thr = max(0.004, np.percentile(env, 20)*2.5)

W = json.load(open(words_json))
# merge "-ups" / "-On" into previous token
ww = []
for w in W:
    if w['w'].startswith('-') and ww: ww[-1] = {**ww[-1], 'w': ww[-1]['w']+w['w'], 'e': w['e']}
    else: ww.append(dict(w))
norm = lambda t: re.sub(r"[^a-z0-9']", "", t.lower().replace('-', ''))
lines = json.load(open(lines_json))
script_tokens = []
for li, t in enumerate(lines):
    t = re.sub(r"\[[^\]]*\]", "", t)
    for tok in t.split():
        if norm(tok): script_tokens.append((li, tok))
A = [norm(t) for _, t in script_tokens]
B = [norm(w['w']) for w in ww]
B = [{'neighbors':"neighbour's",'practicing':'practising','ooms':'ums','umps':'ums'}.get(b,b) for b in B]
A2 = [a.replace("'", "") for a in A]; B2 = [b.replace("'", "") for b in B]
sm = difflib.SequenceMatcher(None, A2, B2, autojunk=False)
tok_time = [None]*len(A)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag in ('equal', 'replace') and (i2-i1) == (j2-j1):
        for k in range(i2-i1): tok_time[i1+k] = (ww[j1+k]['s'], ww[j1+k]['e'])
    elif tag != 'equal':
        print('mismatch', tag, A[i1:i2], B[j1:j2], file=sys.stderr)
# interpolate missing tokens
for k in range(len(A)):
    if tok_time[k] is None:
        prev = next((tok_time[j][1] for j in range(k-1, -1, -1) if tok_time[j]), 0)
        nxt = next((tok_time[j][0] for j in range(k+1, len(A)) if tok_time[j]), prev+0.5)
        tok_time[k] = (prev+0.05, min(prev+0.45, nxt-0.05) if nxt > prev+0.15 else prev+0.3)
        print('interpolated', script_tokens[k], tok_time[k], file=sys.stderr)

def frame(t): return int(round(t/0.01))
segs = []
for li in range(27):
    ks = [k for k, (l, _) in enumerate(script_tokens) if l == li]
    s, e = tok_time[ks[0]][0], tok_time[ks[-1]][1]
    # refine start: walk back while there is voice, at most 0.35 s
    f = frame(s)
    lo = frame(segs[-1]['src_e']) if segs else 0
    while f > lo and f > frame(s-0.35) and env[f-1] > thr: f -= 1
    s2 = max(f*0.01 - 0.03, lo*0.01)
    # refine end: walk forward while voice continues, up to next line's start
    nk = [k for k, (l, _) in enumerate(script_tokens) if l == li+1]
    nxt = tok_time[nk[0]][0] - 0.06 if nk else len(x)/SR
    g = frame(e)
    while g < frame(nxt) and g < len(env)-1 and (env[g] > thr or env[g+1] > thr or env[min(g+2,len(env)-1)] > thr): g += 1
    e2 = min(g*0.01 + 0.06, nxt)
    segs.append({'i': li+1, 'speaker': speakers[li], 'src_s': s2, 'src_e': e2, 'tokens': [(script_tokens[k][1], tok_time[k][0], tok_time[k][1]) for k in ks]})

# assemble
out = []; t = 0.0; fade = int(0.006*SR)
timeline = []
for li, sg in enumerate(segs):
    t += gap[li]
    fs, fe = frame(sg['src_s']), frame(sg['src_e'])
    # find internal silences longer than MAXSIL and cut them down (keep their middle)
    quiet = env[fs:fe] < thr
    cuts = []  # (src_start, src_end) seconds removed
    k = 0
    while k < len(quiet):
        if quiet[k]:
            j = k
            while j < len(quiet) and quiet[j]: j += 1
            run = (j-k)*0.01
            if k > 0 and j < len(quiet) and run > MAXSIL[li]:
                excess = run - MAXSIL[li]
                c0 = (fs+k)*0.01 + MAXSIL[li]/2
                cuts.append((c0, c0+excess))
            k = j
        else: k += 1
    pieces = []; cur = sg['src_s']
    for c0, c1 in cuts: pieces.append((cur, c0)); cur = c1
    pieces.append((cur, sg['src_e']))
    def warp(ts):
        acc = 0.0
        for p0, p1 in pieces:
            if ts <= p1: return acc + max(0.0, ts - p0)
            acc += p1 - p0
        return acc
    chunks = []
    for p0, p1 in pieces:
        c = x[int(p0*SR):int(p1*SR)].copy(); f2 = min(int(0.004*SR), len(c)//2)
        if f2: c[:f2] *= np.linspace(0, 1, f2); c[-f2:] *= np.linspace(1, 0, f2)
        chunks.append(c)
    a = np.concatenate(chunks)
    a[:fade] *= np.linspace(0, 1, fade); a[-fade:] *= np.linspace(1, 0, fade)
    pad = int(t*SR) - sum(len(o) for o in out)
    if pad > 0: out.append(np.zeros(pad, np.float32))
    timeline.append({'line': sg['i'], 'speaker': sg['speaker'], 'text': lines[li], 'start': t, 'end': t + len(a)/SR,
                     'words': [{'w': w, 's': t + warp(s), 'e': t + warp(e)} for w, s, e in sg['tokens']]})
    out.append(a); t += len(a)/SR
y = np.concatenate(out)
y = np.concatenate([y, np.zeros(int(0.3*SR), np.float32)])
pre = f"{out_dir}/vo-pre.wav"
import wave
with wave.open(pre, 'wb') as wv:
    wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR)
    wv.writeframes((np.clip(y, -1, 1)*32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg','-v','error','-y','-i',pre,'-af',f'atempo={TEMPO}','-ar',str(SR),'-c:a','pcm_s16le',f'{out_dir}/vo.wav'], check=True)
for L in timeline:
    L['start'] /= TEMPO; L['end'] /= TEMPO
    for w in L['words']: w['s'] = round(w['s']/TEMPO, 3); w['e'] = round(w['e']/TEMPO, 3)
    L['start'] = round(L['start'], 3); L['end'] = round(L['end'], 3)
json.dump({'duration': round(len(y)/SR/TEMPO, 3), 'lines': timeline}, open(f'{out_dir}/timeline.json', 'w'), indent=1)
print('duration', round(len(y)/SR/TEMPO, 2))
for L in timeline: print(L['line'], L['speaker'], f"{L['start']:.2f}-{L['end']:.2f}", ' '.join(w['w'] for w in L['words']))
