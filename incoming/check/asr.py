# Transcribes every clip of Titli pack 3 with faster-whisper large-v3, shard i of n.
import csv, glob, json, os, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
i, n = int(sys.argv[1]), int(sys.argv[2])
root = os.path.dirname(glob.glob("incoming/pack/**/time-lines.csv", recursive=True)[0])
rows = [r for f in ("time-lines.csv", "extra-lines.csv") for r in csv.DictReader(open(f"{root}/{f}", encoding="utf-8-sig"))][i::n]
m = WhisperModel("large-v3", device="cpu", compute_type="int8", cpu_threads=4)
out = []
for r in rows:
    path = f"{root}/{r['file']}"
    if not os.path.exists(path):
        continue
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    segs, _ = m.transcribe(np.frombuffer(pcm, np.float32), language=r["language"], beam_size=5, condition_on_previous_text=False, vad_filter=False)
    heard = " ".join(s.text.strip() for s in segs)
    out.append({"id": r["id"], "lang": r["language"], "file": r["file"], "text": r["text"], "say": r["say"], "note": r["note"], "heard": heard})
    print(r["id"], "|", r["say"], "|", heard, flush=True)
json.dump(out, open(f"asr-{i}.json", "w"), ensure_ascii=False, indent=0)
