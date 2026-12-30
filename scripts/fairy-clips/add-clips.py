# Adds clips to the ones the app ships, without rebuilding the rest (build-pack.py rebuilds everything).
# Run from the repo root:  python3 scripts/fairy-clips/add-clips.py PACK LIST
#   PACK: the unzipped pack folder
#   LIST: a .json list of {"lang", "text", "file"} (file is relative to PACK), or a .csv with the columns
#         id, language, text and file (time-lines.csv as ChatGPT sends it back, see README.md)
# The text is the line as the app writes it ("सुबह 8 बजकर 5 मिनट"), which is what the app looks up; how it was
# said may differ (the take says "पाँच"). Clips are re-encoded to the app's size (mono 24 kHz, 64 kbps), trimmed of silence at both ends (trim.py), and numbered
# after the last one. A line that already has a clip keeps it unless REPLACE=1.
import csv, json, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trim import trim

pack, list_path = sys.argv[1:3]
clips = "public/fairy-clips"
index_path = f"{clips}/index.json"
index = json.load(open(index_path, encoding="utf-8"))
key = lambda lang, s: f"{lang}|" + re.sub(r"[^\w]", "", s.lower())
have = {key(*k.split("|", 1)): k for k in index}
replace = os.environ.get("REPLACE") == "1"

if list_path.endswith(".csv"):
    rows = [{"lang": r["language"], "text": r["text"], "file": r["file"]} for r in csv.DictReader(open(list_path, encoding="utf-8-sig"))]
else:
    rows = json.load(open(list_path, encoding="utf-8"))

nums = [int(f[:4]) for f in os.listdir(clips) if re.fullmatch(r"\d{4}\.mp3", f)]
n = max(nums, default=0)
added = skipped = missing = 0
for r in rows:
    k = key(r["lang"], r["text"])
    src = os.path.join(pack, r["file"])
    if k in have and not replace:
        skipped += 1
        continue
    if not os.path.exists(src):
        print("missing file:", r["file"])
        missing += 1
        continue
    if k in have:
        del index[have[k]]
    n += 1
    out = f"{n:04d}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ac", "1", "-ar", "24000", "-b:a", "64k", f"{clips}/{out}"], check=True)
    trim(f"{clips}/{out}")
    index[f"{r['lang']}|{r['text'].strip()}"] = out
    have[k] = f"{r['lang']}|{r['text'].strip()}"
    added += 1
json.dump(index, open(index_path, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"added {added}, already had {skipped}, missing files {missing}; {len(index)} lines now")
