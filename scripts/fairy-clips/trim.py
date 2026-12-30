# Cuts the silence at both ends of her clips, so she answers at once and stitched lines ("it's" + "eight in the
# morning") flow. Run from the repo root:  python3 scripts/fairy-clips/trim.py [file.mp3 ...]   (default: every clip)
# Cuts whole mp3 frames (24 ms) without re-encoding, so nothing is lost, and running it twice changes nothing.
import glob, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

LEAD, TAIL = 0.06, 0.16  # seconds of quiet kept: a breath after a line, nearly none before it


def bounds(path):
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", "silencedetect=n=-45dB:d=0.05", "-f", "null", "-"], capture_output=True, text=True).stderr
    h, m, s, start = re.search(r"Duration: (\d+):(\d+):([\d.]+), start: ([\d.]+)", log).groups()
    total = int(h) * 3600 + int(m) * 60 + float(s) - float(start)  # the header counts the encoder's padding too
    starts = [float(x) for x in re.findall(r"silence_start: (-?[\d.]+)", log)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", log)]
    first = ends[0] if starts and starts[0] <= 0.03 and ends else 0.0
    last = starts[-1] if starts and (len(ends) < len(starts) or ends[-1] >= total - 0.1) else total
    return first, last, total


def trim(path):
    first, last, total = bounds(path)
    if last <= first:  # nothing but quiet: leave it for a person to look at
        return 0.0
    a, b = max(0.0, first - LEAD), min(total, last + TAIL)
    if a < 0.05 and total - b < 0.05:
        return 0.0
    out = path + ".cut.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{a:.3f}", "-i", path, "-t", f"{b - a:.3f}", "-c", "copy", "-map_metadata", "-1", out], check=True)
    os.replace(out, path)
    return a + total - b


if __name__ == "__main__":
    files = sys.argv[1:] or sorted(glob.glob("public/fairy-clips/[0-9]*.mp3"))
    with ThreadPoolExecutor() as pool:
        cut = list(pool.map(trim, files))
    print(f"{sum(c > 0 for c in cut)} of {len(files)} clips trimmed, {sum(cut):.0f} s of silence gone")
