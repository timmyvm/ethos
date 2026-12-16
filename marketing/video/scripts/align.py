"""CTC forced alignment of a voiceover take to its own script, so each
caption word gets the start the voice has; scripts/word-starts.py then
combines it with Whisper's starts and the take's energy.

usage: python3 align.py MODEL_DIR VO.flac WORDS.json OUT.json "TTS TEXT"

MODEL_DIR is facebook/wav2vec2-base-960h from Hugging Face (characters);
it needs torch (CPU is enough) and transformers. WORDS.json is the take's
caption words (src/vo-words-*.json); TTS TEXT is the text the voice was made
from (public/media.json), so spoken words map to caption words: 1000 is
"a thousand", Demos is "Deemos", speakethos.com is "speak ethos dot com".
OUT.json gets each caption word's aligned start and end.
"""
import sys, json, re, subprocess, numpy as np, torch
from transformers import Wav2Vec2Processor, Wav2Vec2ForCTC
mdir, wav, wj, out, text = sys.argv[1:6]
proc = Wav2Vec2Processor.from_pretrained(mdir)
model = Wav2Vec2ForCTC.from_pretrained(mdir).eval()
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, dtype=np.float32).copy()
iv = proc(x, sampling_rate=16000, return_tensors="pt").input_values
with torch.no_grad():
    em = torch.log_softmax(model(iv).logits[0], dim=-1).numpy()
T = em.shape[0]; dt = len(x) / 16000 / T
vocab = proc.tokenizer.get_vocab(); blank = vocab["<pad>"]; sep = vocab["|"]
spoken = [re.sub(r"[^A-Z']", "", w.upper()) for w in text.split()]
spoken = [w for w in spoken if w]
tokens = []; owner = []
for wi, w in enumerate(spoken):
    for ch in w:
        tokens.append(vocab[ch]); owner.append(wi)
    if wi < len(spoken) - 1:
        tokens.append(sep); owner.append(-1)
N = len(tokens)
# trellis (torchaudio tutorial): stay on blank or move to next token
tr = np.full((T + 1, N + 1), -np.inf); tr[0, 0] = 0
tr[1:, 0] = np.cumsum(em[:, blank])
for t in range(T):
    stay = tr[t, 1:] + em[t, blank]
    move = tr[t, :-1] + em[t, tokens]
    tr[t + 1, 1:] = np.maximum(stay, move)
# backtrack
t, j = T, N; path = []
while j > 0:
    stay = tr[t - 1, j] + em[t - 1, blank]
    move = tr[t - 1, j - 1] + em[t - 1, tokens[j - 1]]
    if move >= stay:
        path.append((j - 1, t - 1)); j -= 1
    t -= 1
path.reverse()
first = {}; last = {}
for j, t in path:
    w = owner[j]
    if w < 0: continue
    first.setdefault(w, t); last[w] = t
sp = [{"word": spoken[i], "start": round(first[i] * dt, 3), "end": round((last[i] + 1) * dt, 3)} for i in range(len(spoken))]
# map caption words to spoken words
cap = json.load(open(wj))
groups = {"1000.": 2, "speakethos.com.": 4}
res = []; k = 0
for c in cap:
    n = groups.get(c["word"], 1)
    g = sp[k:k + n]; k += n
    res.append({"word": c["word"], "spoken": " ".join(s["word"] for s in g), "whisper": c["start"], "align": g[0]["start"], "align_end": g[-1]["end"]})
assert k == len(sp), (k, len(sp))
json.dump(res, open(out, "w"), indent=1)
for i, r in enumerate(res):
    d = r["align"] - r["whisper"]
    print(f'{i:3d} {r["word"]:16s} {r["spoken"]:20s} whisper {r["whisper"]:6.2f} align {r["align"]:6.3f} ({d*30:+.1f} f)')
