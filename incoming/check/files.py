# Checks pack 3 against what was asked: files there, silence, loudness, sizes, transparency.  python3 files.py PACK
import csv, glob, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
import numpy as np
root = os.path.dirname(os.path.dirname(glob.glob(f"{sys.argv[1]}/**/time-lines.csv", recursive=True)[0]))
rows = [r for f in ("time-lines.csv", "extra-lines.csv") for r in csv.DictReader(open(f"/mnt/project-files/asha/astra-pack-3/{f}", encoding="utf-8-sig"))]
def clip(r):
    p = f"{root}/voice/{r['file']}"
    if not os.path.exists(p): return r["id"], "missing"
    x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", "24000", "-f", "f32le", "-"], capture_output=True).stdout, np.float32)
    if len(x) < 1200: return r["id"], "broken"
    loud = np.where(np.abs(x) > 0.0056)[0]
    if not len(loud): return r["id"], "silent"
    s = x[loud[0]:loud[-1]]
    return r["id"], loud[0] / 24000, (len(x) - loud[-1]) / 24000, len(s) / 24000, 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
res = list(ThreadPoolExecutor().map(clip, rows))
bad = [x for x in res if len(x) == 2]; ok = [x for x in res if len(x) > 2]
print(f"clips {len(ok)}/{len(rows)}", "bad:", bad)
if ok:
    print("lead max %.2f tail max %.2f" % (max(x[1] for x in ok), max(x[2] for x in ok)), "level min/max", *(round(f(x[4] for x in ok), 1) for f in (min, max)))
    print("odd level:", [(x[0], round(x[4], 1)) for x in ok if not -24 < x[4] < -14]); print("very short:", [(x[0], round(x[3], 2)) for x in ok if x[3] < .15])
want = {f"faces/{p}-{e}": None for p in "point wave asking thinking".split() for e in "mouth-closed mouth-half mouth-open blink".split()}
want |= {f"flowers/{f}": 512 for f in "pink-blossom lavender blue-forget-me-not coral-flower white-daisy golden-marigold magenta-lotus".split()}
want |= {f"chintu/chintu-{f}": 1024 for f in "peek tumble letter happy".split()} | {"garden-tall": (1440, 3200)}
want |= {f"medicine/{f}": 768 for f in "tablet capsule syrup drops insulin inhaler cream powder".split()} | {f"meals/{f}": 768 for f in "breakfast lunch snack dinner water".split()}
for k, size in want.items():
    p = f"{root}/art/{k}.png"
    if not os.path.exists(p): print("NO ART", k); continue
    im = Image.open(p); a = np.array(im.convert("RGBA"))[..., 3]; note = []
    if size is None:
        ref = Image.open(f"/mnt/project-files/asha/astra-pack-3/refs/{k[6:].split('-')[0]}.png").convert("RGBA")
        if im.size != ref.size: note.append(f"size {im.size} want {ref.size}")
        else:
            d = np.abs(np.array(im.convert("RGBA")).astype(int) - np.array(ref).astype(int)).max(-1) > 24
            ys, xs = np.where(d)
            if len(ys): note.append(f"changed {d.mean():.1%} box {xs.min()},{ys.min()}-{xs.max()},{ys.max()} of {im.size}")
            else: note.append("IDENTICAL to the original")
    elif im.size != (size if isinstance(size, tuple) else (size, size)): note.append(f"size {im.size}")
    corners = [a[0, 0], a[0, -1], a[-1, 0], a[-1, -1]]
    if k != "garden-tall" and max(corners) > 10: note.append("NOT TRANSPARENT")
    print(k, im.size, *note)
