# Sorts a Titli voice pack from ChatGPT (ASHA-Titli-Audio.zip, unzipped into PACK) into the clips the app plays.
# Run from the repo root:  python3 scripts/fairy-clips/build-pack.py PACK NEEDED.json OUT [EXCLUDE.txt]
#   NEEDED.json: the lines the app says, from render.mjs with DRY=json (see README.md)
#   EXCLUDE.txt: pack files not to use (one path per line), e.g. takes with a stutter
#   SKIP_LANGS=hi (environment): leave a language out entirely (its lines are then said live)
# Writes OUT/public/fairy-clips/{0001.mp3…, index.json, sfx/*.mp3} and OUT/missing.json (lines with no clip yet).
import csv, json, os, re, shutil, subprocess, sys

pack, needed_path, out = sys.argv[1:4]
exclude = set(open(sys.argv[4]).read().split()) if len(sys.argv) > 4 else set()
skip = set(filter(None, os.environ.get("SKIP_LANGS", "").split(",")))
clips = f"{out}/public/fairy-clips"
shutil.rmtree(out, ignore_errors=True)
os.makedirs(f"{clips}/sfx")

# lines match whatever their punctuation and spacing ("Welcome to my home," is the clip "Welcome to my home")
key = lambda s: re.sub(r"[^\w]", "", s.lower())
rows = [
    r
    for r in csv.DictReader(open(f"{pack}/audio-manifest.csv", encoding="utf-8-sig"))
    # example takes have made-up names and medicines in them, so they are never played
    if r["type"] != "sound effect" and not r["file"].startswith("runtime-examples") and r["file"] not in exclude
    and r["language"] not in skip
]
by_text = {}
for r in rows:
    by_text.setdefault((r["language"], key(r["transcript"])), r)

index, used, missing = {}, {}, []
for n in json.load(open(needed_path)):
    # "*yawn*" is a sound she makes, not words (spokenPart in src/lib/asha/clip-segments.ts)
    text = re.sub(r"\s+", " ", re.sub(r"\*[^*]{1,24}\*", " ", n["text"])).strip()
    if not re.search(r"\w", text):
        continue
    r = by_text.get((n["lang"], key(text)))
    if not r:
        missing.append({"lang": n["lang"], "text": text})
        continue
    if r["file"] not in used:
        used[r["file"]] = f"{len(used) + 1:04d}.mp3"
        shutil.copy(f"{pack}/{r['file']}", f"{clips}/{used[r['file']]}")
    index[f"{n['lang']}|{text}"] = used[r["file"]]
json.dump(index, open(f"{clips}/index.json", "w"), ensure_ascii=False, indent=1)
json.dump(missing, open(f"{out}/missing.json", "w"), ensure_ascii=False, indent=1)

# her sounds, by the names src/lib/asha/sfx.ts uses
SFX = {
    "01-asha-opening-swell": "open", "02-fairy-confirmation-chime": "chime", "03-chintu-envelope-pop": "pop",
    "04-titli-wing-flutter": "flutter", "05-titli-tiny-giggle": "giggle", "06-titli-sleepy-yawn": "yawn",
    "07-titli-soft-aww": "sad", "08-titli-sleep-breathing-loop": "breathe", "09-titli-wake-and-stretch": "stretch",
}
ffmpeg = shutil.which("ffmpeg") or __import__("imageio_ffmpeg").get_ffmpeg_exe()
for f in os.listdir(f"{pack}/sound-effects"):
    name = SFX.get(os.path.splitext(f)[0])
    if name:
        subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", f"{pack}/sound-effects/{f}", "-ac", "1", "-ar", "44100", "-b:a", "128k", f"{clips}/sfx/{name}.mp3"], check=True)
print(f"{len(index)} lines in {len(used)} clips; {len(missing)} lines have no clip yet")
