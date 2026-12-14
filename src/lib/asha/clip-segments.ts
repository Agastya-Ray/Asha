// Splits one line of Titli's speech into the pieces that are kept as clips. Pure, so the app and the
// clip renderer (scripts/fairy-clips) cut every line the same way.

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Splits a line at its pauses ("…") and around the names in it: "What a lovely name, Ami. Every…" becomes
 * "What a lovely name,", "Ami" and ". Every…". Only the name changes from person to person, so the rest can be kept. */
export function clipSegments(text: string, names: string[]) {
  const found = names.filter((n) => n.length >= 2);
  // whole words only, so a short name ("Ma") never cuts a word ("Make") in two
  const re = found.length ? new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(${found.map(escape).join("|")})(?![\\p{L}\\p{M}\\p{N}])`, "u") : null;
  return text
    .split(/\s*…\s*/)
    .flatMap((piece) => (re ? piece.split(re) : [piece]))
    .map((p) => p.trim())
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
}

const ACTIONS: [RegExp, string][] = [
  [/yawn|उबासी/i, "yawn"],
  [/stretch|अंगड़ाई/i, "stretch"],
  [/sniff|सुबक/i, "sniff"],
  [/giggle|हँसी/i, "giggle"],
];
/** "*yawn* Good night!" is a yawn, then the words "Good night!": what is between stars is something she does, not
 * something she says. Returns the words to say, and the actions found (yawn, stretch, sniff, giggle). */
export function spokenPart(text: string) {
  const acts = [...text.matchAll(/\*([^*]{1,24})\*/g)]
    .map((m) => ACTIONS.find(([re]) => re.test(m[1]))?.[1])
    .filter((a): a is string => !!a);
  return { words: text.replace(/\*[^*]{1,24}\*/g, " ").replace(/\s+/g, " ").trim(), acts };
}
