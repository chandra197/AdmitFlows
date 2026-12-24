import "server-only";
import { env } from "./env";

/** Speech to English text by Sarvam, which knows Telugu, Hindi and Indian English, also mixed in one sentence. */
export async function toEnglish(parts: File[], terms: string[]): Promise<string> {
  const keyterms = [...new Set(terms.map((t) => t.trim().slice(0, 64)).filter(Boolean))].slice(0, 50);
  const texts = await Promise.all(parts.map(async (part) => {
    const body = new FormData();
    body.set("file", part, part.type.includes("mp4") ? "note.m4a" : "note.webm");
    body.set("model", "saaras:v4");
    body.set("mode", "translate"); // Always English, whichever language was spoken. The service finds the language itself.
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
