// Builds one spoken line out of Titli's recorded clips, the way a sentence is built out of words: "Agastya, it's
// eight in the morning. Time for your Metformin, one tablet." becomes the clips "it's", "eight in the morning",
// ". Time for your" and the rest, with only the parts nobody could record ahead (a name, a medicine, a dose) left for
// the phone voice. Pure, so the app and the clip scripts stitch the same way. native/android/Speaker.java does the
// same for reminders that ring while Asha is closed: keep the two in step.

/** A clip's lookup key: "lang|letters and digits only", so punctuation and spacing never stop a match. */
export const clipKey = (lang: string, text: string) => `${lang}|${text.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "")}`;

/** The key for an entry of fairy-clips/index.json. An entry written "en|~seven" is a word piece, recorded to be
 * stitched into other lines (an hour, a minute): only such pieces may stand in for one word on its own, so a line's
 * "oh" in "seven oh five" never becomes her "Oh!". */
export function indexKey(raw: string) {
  const bar = raw.indexOf("|");
  const lang = raw.slice(0, bar);
  const text = raw.slice(bar + 1);
  return text.startsWith("~") ? `${lang}|~${clipKey(lang, text).slice(bar + 1)}` : clipKey(lang, text);
}

export type Stitched = { text: string; file: string | null };

/** At least this share of the words must come from her clips, else the whole piece is said in one voice
 * (a sentence that hops between two voices on every other word is worse than the phone voice alone). */
export const MIN_SHARE = 0.5;

/**
 * Splits `text` into runs of words, each a recorded clip (longest first) or a gap for the phone voice.
 * `has(key)` returns the clip file for a key (see clipKey), or undefined.
 */
export function stitch(text: string, lang: string, has: (key: string) => string | undefined): Stitched[] {
  const head = `${lang}|`;
  const whole = clipKey(lang, text).slice(head.length);
  const wholeFile = has(head + whole) ?? has(`${head}~${whole}`);
  if (wholeFile) return [{ text, file: wholeFile }];
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  // each word's key part once: a run's key is its words' parts joined, so no run is cut or cleaned twice
  // (a long line on a slow phone stalled the app when every run was rebuilt and cleaned: run 206)
  const part = words.map((w) => clipKey(lang, w).slice(head.length));
  const out: Stitched[] = [];
  let gap: string[] = [];
  let recorded = 0;
  let counted = 0;
  for (let i = 0; i < words.length; ) {
    let hit: { j: number; file: string } | null = null;
    let key = "";
    for (let j = i + 1; j <= Math.min(words.length, i + MAX_RUN); j++) {
      key += part[j - 1];
      // a run of only punctuation ("—") is not a clip
      if (!key) continue;
      // one word alone only from a word piece (indexKey); a longer run from any clip
      const file = j - i === 1 ? has(`${head}~${key}`) : (has(head + key) ?? has(`${head}~${key}`));
      if (file) hit = { j, file };
    }
    if (hit) {
      if (gap.length) out.push({ text: gap.join(" "), file: null });
      gap = [];
      out.push({ text: words.slice(i, hit.j).join(" "), file: hit.file });
      recorded += hit.j - i;
      counted += hit.j - i;
      i = hit.j;
    } else {
      gap.push(words[i]);
      if (part[i]) counted++;
      i++;
    }
  }
  if (gap.length) out.push({ text: gap.join(" "), file: null });
  if (!recorded || recorded / Math.max(counted, 1) < MIN_SHARE) return [{ text, file: null }];
  return out;
}

/** No clip is longer than this many words, so a run never needs to be. */
const MAX_RUN = 64;
