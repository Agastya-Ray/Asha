// Claude (Anthropic) for live Titli. Files starting with "_" are not endpoints.
// Needs ANTHROPIC_API_KEY in Vercel. TITLI_MODEL picks the model (default claude-opus-5-6), so the
// owner can try a cheaper one, such as claude-haiku-5-5, without a code change.
import Anthropic from "@anthropic-ai/sdk";

export const claudeOn = () => Boolean(process.env.ANTHROPIC_API_KEY);
export const TITLI_MODEL = () => process.env.TITLI_MODEL || "claude-opus-5-6";

let client: Anthropic | null = null;
function getClient() {
  // one quick retry; the app falls back to xAI / Gemini, then shows a gentle "try again"
  client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 });
  return client;
}

type Turn = { role: "user" | "assistant"; content: string };

/**
 * One short spoken reply from Claude. Returns null when Claude is not set up, refuses, or fails,
 * so the caller can try the next provider.
 */
export async function claudeReply(system: string, turns: Turn[]): Promise<{ text: string; provider: string } | null> {
  if (!claudeOn()) return null;
  const model = TITLI_MODEL();
  const haiku = model.startsWith("claude-haiku");
  try {
    const res = await getClient().beta.messages.create({
      model,
      max_tokens: 2000,
      // the persona never changes between turns, so it is cached and costs a tenth after the first call
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: turns,
      // a spoken reply should come quickly: Haiku answers without thinking; Opus and Sonnet think briefly
      ...(haiku ? { thinking: { type: "disabled" as const } } : { output_config: { effort: "low" as const } }),
      // if a safety check declines a turn on Opus or Sonnet, Anthropic re-runs it on a fallback model
      ...(haiku ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    return text ? { text, provider: `claude:${res.model}` } : null;
  } catch (e) {
    if (e instanceof Anthropic.APIError) console.error("claude", e.status, e.message.slice(0, 200));
    else console.error("claude", String(e).slice(0, 200));
    return null;
  }
}
