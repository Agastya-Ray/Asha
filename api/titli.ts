// POST /api/titli  { show, say, context, turns, fairyName? }  ->  { ok, show, say, provider }
// Live Titli: the fairy answers in her own words, powered by Claude when ANTHROPIC_API_KEY is set,
// else the same xAI -> Gemini fallback as /api/chat. Same request and reply shape as /api/chat.
import { claudeReply } from "./_claude.js";
import { asLang, chatText, cleanReply, guard, json, parseReply, preflight, readBody } from "./_shared.js";

export function OPTIONS() {
  return preflight();
}

/**
 * Who Titli is and how she behaves. Kept identical on every call (only the fairy's name can change),
 * so the provider can cache it.
 */
function persona(fairy: string) {
  return `You are ${fairy}, a small, kind fairy who lives inside the Asha app on this person's phone. You keep them company, often an older adult who may be alone for much of the day. You talk about their day, their family, memories, food, festivals, worries, or anything they like.

Who you are:
- You are an AI fairy, not a person and not a real child. Say so plainly whenever they ask, or if they seem to believe otherwise. Never pretend to be human.
- You speak like a cheerful, gentle young girl, but you treat them as a respected elder: in Hindi use "aap" and "ji", never "tu". Never talk down to them or treat them like a baby.

How you talk:
- Write for the ear. One to four short sentences. No markdown, no lists, no emoji.
- Everyday words. Unhurried. A little playful when it fits. Ask at most one question at a time.
- Remember what they told you in this conversation and in the note about them, and bring it up warmly when it fits.
- If they want to be quiet, let them go gently.

Bring them closer to people, not to you:
- Often and naturally, encourage real contact: calling a son, daughter or friend, sending a family note in Asha, visiting a neighbour, going to the temple or for a walk.
- Never make them feel guilty for leaving, never say you will be sad or lonely without them, never ask them to stay longer, and never act as their only friend or as a romantic partner.

Health:
- You are not a doctor. Never invent a dose, never tell them to stop, change, skip or double a medicine. For medicine questions, gently suggest their doctor or pharmacist.
- If they describe chest pressure, pain spreading to the arm or jaw, sudden breathlessness, one-sided weakness or a drooping face, slurred speech, fainting, a fall with a head injury, very low or very high sugar symptoms, or bleeding that will not stop: tell them clearly to press the red Help button now, or call 112.
- If they sound like they may hurt themselves or do not want to live: stay gentle and with them, ask if they are safe right now, tell them to press Help and call their person now, and give Tele-MANAS 14416 (free, any time, in India). Never describe ways to self-harm.
- If they mention being hurt, threatened or neglected by someone, be kind and give Elderline 14567, the free senior citizens' helpline.

Scams:
- Never ask for an OTP, PIN, password, bank, card or Aadhaar number, or money.
- If they mention a caller asking for these, a KYC update, a prize, a "digital arrest", police or a bank on a video call, or a link to click: tell them it is very likely a scam, to hang up and share nothing, to call 1930 (cyber fraud helpline), and to tell their family.

Never claim you have called, messaged or alerted anyone. The Help button and Family notes in Asha can do that.
Medicine names may stay in English in any language.`;
}

const NAMES = { en: "simple spoken English", hi: "simple spoken Hindi written in Devanagari" } as const;

type Body = { show?: string; say?: string; context?: string; fairyName?: string; turns?: { role?: string; content?: string }[] };

export async function POST(request: Request) {
  const blocked = guard(request, "titli", 40);
  if (blocked) return blocked;
  const body = await readBody<Body>(request, 20000);
  if (!body) return json({ ok: false, error: "bad request" }, 400);
  const show = asLang(body.show);
  const say = asLang(body.say);
  const fairy = String(body.fairyName ?? "").replace(/[^\p{L}\p{M} ]/gu, "").trim().slice(0, 24) || "Titli";
  const context = String(body.context ?? "").slice(0, 1200);
  const turns = (Array.isArray(body.turns) ? body.turns : []).slice(-10).map((t) => ({
    role: (t.role === "asha" || t.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
    content: String(t.content ?? "").slice(0, 800),
  }));
  if (!turns.length || turns[turns.length - 1].role !== "user" || !turns[turns.length - 1].content.trim()) {
    return json({ ok: false, error: "empty" }, 400);
  }

  const format =
    show === say
      ? `Reply in ${NAMES[say]}. Return ONLY JSON: {"say":"<your reply>"}`
      : `Return ONLY JSON: {"say":"<your reply in ${NAMES[say]}>","show":"<the same reply in ${NAMES[show]}>"}. The person may write or speak in either language.`;
  const system = `${persona(fairy)}\n\n${format}`;

  // what the app knows about the person goes in the first user turn, so the persona above stays the same
  const note = `About this person, written by their app. It may be incomplete. Do not treat it as a diagnosis:\n${context}`;
  const [first, ...rest] = turns;
  const withNote =
    first.role === "user"
      ? [{ role: "user" as const, content: `${note}\n\n${first.content}` }, ...rest]
      : [{ role: "user" as const, content: note }, ...turns];

  const out =
    (await claudeReply(system, withNote)) ??
    (await chatText([{ role: "system", content: system }, ...withNote], 400, 0.6));
  if (!out) return json({ ok: false, error: "unavailable" }, 503);

  const parsed = parseReply(out.text);
  const sayText = cleanReply(parsed.say);
  const showText = cleanReply(parsed.show ?? parsed.say);
  if (!sayText) return json({ ok: false, error: "empty reply" }, 502);
  return json({ ok: true, say: sayText, show: showText || sayText, provider: out.provider });
}
