import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { env } from "./env";
import { type Answer, answerSchema, type Draft, INSTRUCTIONS, question, toDraft, type VoiceContext } from "./voice-note";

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

type People = { student: string; parent: string };
export type Reading = { answer: Answer | null; problem: string; tokensIn: number; tokensOut: number; ms: number };

/** Asks one Claude model to fill in the follow-up from the text. */
export async function askModel(model: string, transcript: string, context: VoiceContext, people: People): Promise<Reading> {
  const client = new Anthropic({ apiKey: env.anthropicKey, timeout: 40_000, maxRetries: 1 }), began = Date.now();
  try {
    const response = await client.messages.parse({
      model, max_tokens: 8000, system: INSTRUCTIONS,
      messages: [{ role: "user", content: question(transcript, context, people) }],
      output_config: { effort: "low", format: zodOutputFormat(answerSchema(context)) },
    });
    const usable = response.stop_reason === "end_turn" && !!response.parsed_output?.note.trim();
    return { answer: usable ? response.parsed_output : null, problem: usable ? "" : `Stopped: ${response.stop_reason}`, tokensIn: response.usage.input_tokens, tokensOut: response.usage.output_tokens, ms: Date.now() - began };
  } catch (e) {
    const problem = e instanceof Anthropic.APIError ? `${e.status ?? "No answer"} ${e.type ?? ""}`.trim() : e instanceof Error ? e.name : "Unknown";
    return { answer: null, problem, tokensIn: 0, tokensOut: 0, ms: Date.now() - began };
  }
}

/** Reads the note, status, next date and details out of the text. Null when that can't be done, so the plain text is used instead. */
export async function understand(transcript: string, context: VoiceContext, people: People): Promise<Draft | null> {
  if (!env.anthropicKey) return null;
  const { answer, problem } = await askModel(env.notesModel, transcript, context, people);
  if (!answer) { console.error("Spoken note: could not read the text", problem); return null; }
  return toDraft(answer, context);
}
