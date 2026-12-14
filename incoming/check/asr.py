# Transcribes every distinct Titli clip (Voice-review.csv) with faster-whisper large-v3, shard i of n.
import csv, json, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
i, n = int(sys.argv[1]), int(sys.argv[2])
rows = list(csv.DictReader(open("incoming/audio/Voice-review.csv", encoding="utf-8-sig")))[i::n]
m = WhisperModel("large-v3", device="cpu", compute_type="int8", cpu_threads=4)
out = []
for r in rows:
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f"incoming/audio/{r['file']}", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    segs, info = m.transcribe(np.frombuffer(pcm, np.float32), language=r["language"], beam_size=5,
                              condition_on_previous_text=False, vad_filter=False)
    text = " ".join(s.text.strip() for s in segs)
    out.append({"id": r["id"], "lang": r["language"], "file": r["file"], "display": r["display_text"],
                "spoken": r["spoken_text"], "heard": text, "dur": r["duration_sec"]})
    print(r["id"], "|", r["spoken_text"], "|", text, flush=True)
json.dump(out, open(f"asr-{i}.json", "w"), ensure_ascii=False, indent=0)

