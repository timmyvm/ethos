"""Word timestamps for a narration take, with faster-whisper.

    pip install faster-whisper
    python3 scripts/transcribe.py take.mp3 words.json [model]

Writes [{w, s, e, p}] (word, start, end, probability) and prints the words
with their starts. The default model is small.en; the prompt primes the
fillers and names so Whisper writes "um", "like" and "Run-On" as said.
Edit the prompt's names for a new episode.
"""
import sys, json, subprocess, numpy as np
from faster_whisper import WhisperModel
def load(p):
    raw = subprocess.run(['ffmpeg','-v','error','-i',p,'-f','s16le','-ac','1','-ar','16000','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,np.int16).astype(np.float32)/32768
m = WhisperModel(sys.argv[3] if len(sys.argv)>3 else 'small.en', device='cpu', compute_type='int8')
segs,_ = m.transcribe(load(sys.argv[1]), word_timestamps=True, initial_prompt="Um, like, you know. Full stop. Lord Run-On. Dot.")
words=[{"w":w.word.strip(),"s":round(w.start,3),"e":round(w.end,3),"p":round(w.probability,3)} for s in segs for w in s.words]
json.dump(words, open(sys.argv[2],'w'), indent=0)
print(' '.join(f"{x['w']}@{x['s']:.2f}" for x in words))
