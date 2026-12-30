import { create } from "zustand";
import type { Lang } from "@/lib/asha/types";
import { apiTts } from "@/lib/asha/api";
import { AshaNative, isNative } from "@/lib/asha/native";
import { todayKey } from "@/lib/asha/time";
import { useAsha } from "@/lib/asha/store";
import { clipSegments, spokenPart } from "@/lib/asha/clip-segments";
import { clipKey, indexKey, stitch } from "@/lib/asha/clip-stitch";
import { appShown, fairyDrawn, whenHidden } from "@/lib/asha/onscreen";
import { fairySound, type Sfx } from "@/lib/asha/sfx";

/**
 * Asha's voice, in order of preference:
 *   1. warm cloud voice  (server: xAI, then Google)   — needs internet
 *      Titli has her own: the childlike ElevenLabs voice picked in Settings, never a grown-up one
 *   2. the phone's own voice (Android TextToSpeech)   — free, offline
 *   3. the browser's voice (when used as a website)
 * If one fails, the next one speaks. She never goes silent because a service stopped.
 */

type SpeechState = {
  active: boolean;
  lastSaid: string;
  source: "warm" | "phone" | null;
  failed: boolean;
};

export const useSpeech = create<SpeechState>(() => ({ active: false, lastSaid: "", source: null, failed: false }));

const set = (patch: Partial<SpeechState>) => useSpeech.setState(patch);

let audio: HTMLAudioElement | null = null;
let generation = 0;
const cache = new Map<string, string>();
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
let unlocked = false;
/** After a warm-voice failure, rest the cloud for a while instead of retrying every sentence. */
let warmRestUntil = 0;

export function unlockAudio() {
  if (unlocked || typeof window === "undefined") return;
  unlocked = true;
  const primer = new Audio(SILENCE);
  primer.volume = 0.01;
  void primer.play().catch(() => {
    unlocked = false;
  });
}

let hushUntil = 0;
/** Quiet mode ("I'm going to an event, be quiet"): she says nothing until then, except lines marked loud. */
export function setHush(until: number) {
  hushUntil = until;
  if (until > Date.now()) stopSpeaking();
}

export function stopSpeaking() {
  generation += 1;
  audio?.pause();
  audio = null;
  if (isNative) void AshaNative.stopSpeaking().catch(() => undefined);
  else if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  set({ active: false });
}

// Asha's allowance counts clips. Titli's counts letters: the free ElevenLabs plan gives about 20,000 letters
// a month, so she gets ~600 new letters a day; lines she has said before come from the phone and cost nothing.
const DAILY_WARM = 40;
const DAILY_FAIRY_LETTERS = 600;
function warmAllowed(fairy: boolean, letters: number) {
  try {
    const raw = localStorage.getItem(fairy ? "asha.tts.fairy" : "asha.tts");
    const p = raw ? (JSON.parse(raw) as { day: string; n: number }) : null;
    if (!p || p.day !== todayKey()) return true;
    return fairy ? p.n + letters <= DAILY_FAIRY_LETTERS : p.n < DAILY_WARM;
  } catch {
    return true;
  }
}
function countWarm(fairy: boolean, letters: number) {
  try {
    const day = todayKey();
    const slot = fairy ? "asha.tts.fairy" : "asha.tts";
    const raw = localStorage.getItem(slot);
    const p = raw ? (JSON.parse(raw) as { day: string; n: number }) : { day, n: 0 };
    const add = fairy ? letters : 1;
    localStorage.setItem(slot, JSON.stringify({ day, n: p.day === day ? p.n + add : add }));
  } catch {
    /* ignore */
  }
}

// Titli's clips are kept on the phone for good, so each sentence is paid for once
const KEEP = "titli-voice-v1";
const keepUrl = (key: string) => `https://asha.local/titli/${encodeURIComponent(key)}`;
async function kept(key: string) {
  try {
    if (typeof caches === "undefined") return null;
    const hit = await (await caches.open(KEEP)).match(keepUrl(key));
    return hit ? await hit.text() : null;
  } catch {
    return null;
  }
}
function keep(key: string, b64: string) {
  if (typeof caches === "undefined") return;
  void caches
    .open(KEEP)
    .then((c) => c.put(keepUrl(key), new Response(b64)))
    .catch(() => undefined);
}

/** "Phone voice" chosen in Settings: Titli uses the phone's own voice, free and offline. */
export const PHONE_VOICE = "phone";
/** Her voice until one is chosen: the recorded clips that ship in the app. A line with no clip (a name, a medicine,
 * a family note) is said live in Jessica, one of ElevenLabs' own voices, free on its free plan, then by the phone. */
export const DEFAULT_FAIRY_ID = "cgSgspJ2msm6clMCkdW9";
const DEFAULT_FAIRY = { id: DEFAULT_FAIRY_ID, owner: "" };

// Titli's own child voice, recorded ahead of time (scripts/fairy-clips/README.md): "lang|line" -> file in
// fairy-clips/. Shipped inside the app, so these lines cost nothing and work offline. Read once, when first needed.
// Lines match whatever their punctuation and spacing, as the pack was sorted (build-pack.py): a piece cut around a
// name ("! I love it!") finds the clip recorded as "I love it!".
let shippedIndex: Promise<Map<string, string>> | null = null;
function loadShipped() {
  shippedIndex ??= fetch(`${import.meta.env.BASE_URL}fairy-clips/index.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Record<string, string>>) : {}))
    .catch(() => ({}) as Record<string, string>)
    .then((raw) => {
      const map = new Map<string, string>();
      for (const [k, file] of Object.entries(raw)) {
        const key = indexKey(k);
        if (!map.has(key)) map.set(key, file);
      }
      return map;
    });
  return shippedIndex;
}
async function shippedFile(file: string): Promise<string | null> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}fairy-clips/${file}`);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  } catch {
    return null;
  }
}
async function shippedClip(text: string, lang: Lang): Promise<string | null> {
  const file = (await loadShipped()).get(clipKey(lang, text));
  return file ? shippedFile(file) : null;
}
/** A piece of a line as recorded clips plus gaps (a name, a medicine): see clip-stitch.ts. */
async function stitched(text: string, lang: Lang) {
  const index = await loadShipped();
  return stitch(text, lang, (k) => index.get(k));
}

let fairyRestUntil = 0;
async function warmClip(text: string, lang: Lang, fairy?: { id: string; owner: string }, offline = false) {
  const key = `${fairy?.id ?? "asha"}|${lang}|${text}`;
  const hit = cache.get(key) ?? (fairy ? await kept(key) : null);
  if (hit) return hit;
  // lines recorded ahead of time ship inside the app, in the default voice only
  if (fairy?.id === DEFAULT_FAIRY_ID) {
    const shipped = await shippedClip(text, lang);
    if (shipped) {
      cache.set(key, shipped);
      return shipped;
    }
  }
  if (offline) throw new Error("offline");
  if (Date.now() < (fairy ? fairyRestUntil : warmRestUntil) || !warmAllowed(!!fairy, text.length)) throw new Error("rest");
  const res = await apiTts(text, lang, fairy);
  if (!res.ok) {
    const until = Date.now() + (res.status === 429 ? 30 : 5) * 60 * 1000;
    if (fairy) fairyRestUntil = until;
    else warmRestUntil = until;
    throw new Error(res.error);
  }
  countWarm(!!fairy, text.length);
  if (fairy) keep(key, res.audio);
  if (cache.size > 40) cache.delete(cache.keys().next().value as string);
  cache.set(key, res.audio);
  return res.audio;
}

function pickWebVoice(lang: Lang) {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  const score = (v: SpeechSynthesisVoice) => {
    const n = `${v.name} ${v.lang}`.toLowerCase();
    let s = 0;
    if (lang === "hi" && (n.includes("hi-in") || n.includes("hindi"))) s += 6;
    if (lang === "en" && n.includes("en-in")) s += 5;
    if (n.includes("female")) s += 2;
    if (n.includes("google")) s += 1;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a))[0];
}

/** When her ElevenLabs voice can't speak (offline, or the day's allowance is used): the phone's voice, a little
 * higher and slower. Only gently higher: at 1.6 it sounded squeaky and strange. */
const FAIRY = { rate: 0.95, pitch: 1.25 };

function phoneVoice(text: string, lang: Lang, mine: number, fairy = false) {
  return new Promise<void>((resolve) => {
    if (isNative) {
      set({ active: true, lastSaid: text, source: "phone", failed: false });
      AshaNative.speak(fairy ? { text, lang, ...FAIRY } : { text, lang, rate: 0.92 })
        .then((r) => {
          if (mine === generation) set({ active: false, failed: !r.ok });
        })
        .catch(() => {
          if (mine === generation) set({ active: false, failed: true });
        })
        .finally(resolve);
      return;
    }
    if (typeof window === "undefined" || !window.speechSynthesis) {
      if (mine === generation) set({ active: false, failed: true, source: "phone" });
      resolve();
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "hi" ? "hi-IN" : "en-IN";
    u.rate = fairy ? FAIRY.rate : 0.92;
    if (fairy) u.pitch = FAIRY.pitch;
    const v = pickWebVoice(lang);
    if (v) u.voice = v;
    u.onend = () => {
      if (mine === generation) set({ active: false });
      resolve();
    };
    u.onerror = () => {
      if (mine === generation) set({ active: false, failed: true });
      resolve();
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    set({ active: true, lastSaid: text, source: "phone", failed: false });
  });
}

function playClip(b64: string) {
  return new Promise<void>((resolve, reject) => {
    const next = new Audio(`data:audio/mpeg;base64,${b64}`);
    audio = next;
    next.onended = () => resolve();
    next.onpause = () => resolve();
    next.onerror = () => reject(new Error("play"));
    next.play().then(() => set({ active: true, source: "warm" }), reject);
  });
}

export const knownNames = () => {
  const s = useAsha.getState();
  // the people she names in a line (the person, herself, whoever Help rings) are said live; the rest is recorded
  return [s.name, s.fairyName, ...s.contacts.map((c) => c.name), s.emergencyNumber]
    .map((n) => n?.trim() ?? "")
    .filter((n) => n.length >= 2);
};

// Asha left the screen: she stops mid-sentence rather than talk from nowhere
whenHidden(() => {
  if (useSpeech.getState().active || audio) stopSpeaking();
});

/** The emulator test reads these lines (logcat "Capacitor/Console") to check she is drawn whenever she speaks. */
function report(what: string, text: string) {
  try {
    console.info(`AshaVoice ${what} ${text.slice(0, 120)}`);
  } catch {
    /* ignore */
  }
}

// "*yawn* Good night!": what is between stars is something she does (spokenPart, in clip-segments.ts). The bubble
// shows it; out loud it is her recorded sound, then the words.
const ACTION_SFX: Record<string, Sfx> = { yawn: "yawn", stretch: "stretch", sniff: "sad", giggle: "giggle" };

export async function speak(text: string, lang: Lang, prefer: "warm" | "device" | "fairy", opts: { loud?: boolean; offline?: boolean } = {}) {
  const { loud = false } = opts;
  // offline: only what is already on the phone, so nothing waits for the internet (Help), and nothing is sent out
  // when "Use the warmer voice when online" is off
  const offline = !!opts.offline || !useAsha.getState().richVoice;
  const { words, acts } = spokenPart(text);
  if (prefer === "fairy") for (const a of acts) fairySound(ACTION_SFX[a]);
  const clean = words;
  if (!clean || (!loud && hushUntil > Date.now())) return;
  // never a voice from nowhere: not while Asha is in the background (her timers keep running there)
  if (!appShown()) {
    report("BLOCKED hidden", clean);
    return;
  }
  const mine = ++generation;
  // she is drawn as she starts (the speaking peek appears on screens without her); the test checks this line
  // (she may still be fading or flying in, so look a few times over the first moments)
  const look = (left: number) =>
    window.setTimeout(() => {
      if (mine !== generation || !useSpeech.getState().active) return;
      const drawn = fairyDrawn();
      if (drawn || left === 0) report(`SAY drawn=${drawn}`, clean);
      else look(left - 1);
    }, 400);
  look(3);
  audio?.pause();
  audio = null;
  if (!isNative && typeof window !== "undefined") window.speechSynthesis?.cancel();
  set({ active: true, lastSaid: clean, failed: false, source: null });
  // Titli speaks in her ElevenLabs voice (the default until one is chosen), unless "Phone voice" was chosen
  const chosen = useAsha.getState().fairyVoice;
  const fairyVoice = prefer === "fairy" && chosen?.id !== PHONE_VOICE ? (chosen ?? DEFAULT_FAIRY) : null;
  if (prefer === "warm" || fairyVoice) {
    try {
      // Titli's name is said on its own, so the rest of the line is one clip the phone keeps for good
      const cut = fairyVoice ? clipSegments(clean, knownNames()) : [clean];
      // her default voice ships as clips: a piece is built from them like words (clip-stitch.ts), so only what
      // nobody could record ahead (a name, a medicine, a dose) is left over
      const pieces =
        fairyVoice?.id === DEFAULT_FAIRY_ID
          ? (await Promise.all(cut.map((p) => stitched(p, lang)))).flat()
          : cut.map((text) => ({ text, file: null as string | null }));
      const parts = pieces.map((p) => p.text);
      // a piece with no clip (her recorded lines don't have the user's name, say) is said by the phone on its own,
      // so the rest of the line still comes in her recorded voice
      const clips = await Promise.all(
        pieces.map((p) =>
          (p.file ? shippedFile(p.file) : Promise.resolve(null))
            .then((b64) => b64 ?? warmClip(p.text, lang, fairyVoice ?? undefined, offline))
            .catch((e: unknown) => (fairyVoice ? null : Promise.reject(e))),
        ),
      );
      if (clips.every((c) => c === null)) throw new Error("no clips");
      for (const [i, b64] of clips.entries()) {
        if (mine !== generation) return;
        // the clip took a moment to arrive; if Asha left the screen meanwhile, stay silent
        if (!appShown()) {
          report("BLOCKED hidden", clean);
          if (mine === generation) set({ active: false });
          return;
        }
        if (b64) await playClip(b64);
        else {
          await phoneVoice(parts[i], lang, mine, true);
          if (mine === generation) set({ active: true, lastSaid: clean });
        }
      }
      if (mine === generation) set({ active: false });
      return;
    } catch {
      if (mine !== generation) return;
    }
  }
  if (!appShown()) {
    report("BLOCKED hidden", clean);
    set({ active: false });
    return;
  }
  await phoneVoice(clean, lang, mine, prefer === "fairy");
}
