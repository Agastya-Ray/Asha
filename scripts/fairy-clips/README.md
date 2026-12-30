# Titli's voice

Titli speaks in a recorded child voice that ships inside the app (`public/fairy-clips/`), so her fixed lines cost
nothing, need no internet and sound the same every time.

- **Where the clips come from:** the second ChatGPT voice pack (December 2026, "Titli reviewed audio"): Kokoro 1.0
  (voice hf_alpha, speed 0.94, pitch factor 1.38), one voice for both English and Hindi, re-encoded here to 24 kHz
  mono MP3 at 64 kbps to keep the app small (about 24 MB for 600 lines). It replaced the first pack's XTTS voice.
- **How it was checked (2026-12-14):** every distinct take was transcribed with Whisper large-v3 and compared with
  its line. English: median 0 word errors; the misses were one-word fragments, numbers written as digits and names.
  Hindi: median 5% letter difference, mostly spelling noise and some soft consonants (प heard as ब, छ as च); no
  garbled takes like the first pack. A fluent Hindi speaker should still listen before a public release.
- **Licence:** Kokoro is Apache 2.0, so the voice may be used commercially too.
- **How the app finds a clip:** `public/fairy-clips/index.json` maps `"lang|line"` to a file. `speak()` in
  `src/lib/asha/voice.ts` cuts each line around names (`clipSegments`) and drops actions like `*yawn*`
  (`spokenPart`, played as her recorded yawn instead). Each piece with a clip plays from the app; a piece without
  one (a name, a medicine, a family note, a line not recorded yet) is said live: Jessica on ElevenLabs while the
  free daily allowance lasts, otherwise the phone's voice. Those pieces sound different from her recorded voice.
- **Her sounds:** `public/fairy-clips/sfx/*.mp3`, used by `src/lib/asha/sfx.ts` (falls back to made-up tones).
- **Lines still missing:** `missing-lines.json` (written by the import). Prompts for ChatGPT: see the project's
  `asha/titli-voice-prompts.md`.

## Bringing in a new pack

1. List the lines the app says: `DRY=json node --experimental-strip-types scripts/fairy-clips/render.mjs > needed.json`
2. Unzip the pack and run `python3 scripts/fairy-clips/build-pack.py PACK needed.json OUT [exclude.txt]`.
3. Copy `OUT/public/fairy-clips` over `public/fairy-clips` (or, when the files can't reach this repo directly,
   serve `OUT` as a .tgz and push its address to `scripts/fairy-clips/pack.txt`; the
   "Bring in Titli's voice pack" workflow does the rest).

## Lines built from pieces (clip-stitch.ts)

A line that has no clip of its own is built from clips like a sentence from words: `src/lib/asha/clip-stitch.ts`
finds the longest runs of words that have a clip, and only the rest (a name, a medicine, a dose) is said live. So
"Agastya, it's eight in the morning. Time for your Metformin…" plays the clips ", it's", "eight in the morning",
"Time for your", … Reminders that ring while Asha is closed do the same on Android (`native/android/Speaker.java`,
`stitchLine`; keep the two in step).

- A key written `en|~seven` in `index.json` is a **word piece**: recorded to be joined to others (an hour, a
  minute). Only word pieces may stand in for a single word, so the "oh" in "seven oh five" never plays her "Oh!".
- At least half of a piece's words must come from clips, or the piece is said in one voice.

## Adding clips without rebuilding (add-clips.py)

`python3 scripts/fairy-clips/add-clips.py PACK LIST` adds clips after the last number and keeps the rest. LIST is
JSON (`[{lang, text, file}]`) or a CSV with `language`, `text` and `file` columns.

Times are `time-lines.csv` here (made by speakClock in `src/lib/asha/time.ts`: whole times for :00/:15/:30/:45,
plus hour, minute and "in the morning" pieces for the rest). The prompt that asks ChatGPT for them is in the project
files (`asha/titli-time-pack/chatgpt-prompt.md`). When `Titli-Time-Pack.zip` arrives, unzip it and run
`python3 scripts/fairy-clips/add-clips.py PACK PACK/time-lines.csv`. Nothing else changes: the app and Android pick
the new clips up by their text.

Note: `build-pack.py` rebuilds from one full pack and drops clips added this way; run add-clips.py again after it.

Silence at the ends of each clip is trimmed on import (`trim.py`). After `build-pack.py`, run `python3 scripts/fairy-clips/trim.py`
once; it cuts whole mp3 frames without re-encoding and is safe to run again.
