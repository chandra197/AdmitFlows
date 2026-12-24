import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { env } from "./env";
import { answerSchema, type Draft, INSTRUCTIONS, question, toDraft, type VoiceContext } from "./voice-note";

/** Speech to text by Sarvam, which knows Telugu, Hindi and Indian English, also mixed in one sentence. */
export async function toText(parts: File[], terms: string[]): Promise<string> {
  const keyterms = [...new Set(terms.map((t) => t.trim().slice(0, 64)).filter(Boolean))].slice(0, 50);
  const texts = await Promise.all(parts.map(async (part) => {
    const body = new FormData();
    body.set("file", part, part.type.includes("mp4") ? "note.m4a" : "note.webm");
    body.set("model", "saaras:v4");
    body.set("mode", "codemix");
    body.set("language_code", "unknown");
    if (keyterms.length) body.set("keyterms", JSON.stringify(keyterms));
    const response = await fetch(env.sarvamUrl, { method: "POST", headers: { "api-subscription-key": env.sarvamKey ?? "" }, body, signal: AbortSignal.timeout(30_000) });
    if (!response.ok) {
      const reason = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
      throw new Error(`Sarvam answered ${response.status} ${reason?.error?.code ?? ""}`);
    }
    return ((await response.json()) as { transcript?: string }).transcript?.trim() ?? "";
  }));
  return texts.filter(Boolean).join(" ");
}

/** Reads the note, status, next date and details out of the text. Null when that can't be done, so the plain text is used instead. */
export async function understand(transcript: string, context: VoiceContext, people: { student: string; parent: string }): Promise<Draft | null> {
  if (!env.anthropicKey) return null;
  try {
    const client = new Anthropic({ apiKey: env.anthropicKey, timeout: 40_000, maxRetries: 1 });
    const response = await client.messages.parse({
      model: env.notesModel, max_tokens: 8000, system: INSTRUCTIONS,
      messages: [{ role: "user", content: question(transcript, context, people) }],
      output_config: { effort: "low", format: zodOutputFormat(answerSchema(context)) },
    });
    if (response.stop_reason !== "end_turn" || !response.parsed_output?.note.trim()) { console.error("Spoken note: no usable answer", response.stop_reason); return null; }
    return toDraft(response.parsed_output, context);
  } catch (e) {
    console.error("Spoken note: could not read the text", e instanceof Anthropic.APIError ? `${e.status} ${e.type}` : e instanceof Error ? e.name : "");
    return null;
  }
}
