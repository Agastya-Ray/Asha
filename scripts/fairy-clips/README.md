# Titli's voice

Titli speaks in a recorded child voice that ships inside the app (`public/fairy-clips/`), so her fixed lines cost
nothing, need no internet and sound the same every time.

- **Where the clips come from:** a voice pack made with ChatGPT (December 2026): XTTS-v2 (coqui-tts 0.27.2) with a
  synthetic child voice reference, 24 kHz mono MP3, about -18 LUFS. The pack's own README and manifest list every take.
- **Hindi is left out for now** (built with `SKIP_LANGS=hi`): in the December 2026 pack about half the Hindi takes
  came back garbled from a speech-recognition check (mispronounced consonants, extra mumbled syllables at the end),
  while English was near perfect. Hindi lines are said live until a better Hindi take exists.
- **Licence:** XTTS-v2 is under the Coqui Public Model License, which allows **non-commercial use only**. Asha is not
  commercial today. If that changes, her voice must be re-made with a voice whose licence allows it.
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
