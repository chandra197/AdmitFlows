/** The models being compared, with Anthropic's price in dollars for a million tokens in and out (December 2026). */
export const MODELS = [
  { id: "claude-opus-5-6", name: "Larger model", detail: "Claude Opus 5.6", input: 4, output: 20 },
  { id: "claude-haiku-5-5", name: "Smaller model", detail: "Claude Haiku 5.5", input: 0.1, output: 0.5 },
] as const;
/** A rounded rate, only for showing costs. The real bill is in dollars. */
export const RUPEES_PER_DOLLAR = 95;
export const rupees = (m: { input: number; output: number }, tokensIn: number, tokensOut: number) => (tokensIn * m.input + tokensOut * m.output) / 1_000_000 * RUPEES_PER_DOLLAR;
