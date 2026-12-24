"use server";
import { env } from "@/lib/env";
import { requirePlatformAdmin } from "@/lib/session";
import { MODELS } from "@/lib/voice-models";
import { SAMPLE_CONTEXT, SAMPLE_PEOPLE, SAMPLES } from "@/lib/voice-samples";
import { askModel, type Reading } from "@/lib/voice-services";

/** Reads one made-up note with each model. This costs a little, so only the owner can run it. */
export async function compareSample(index: number): Promise<Reading[] | null> {
  await requirePlatformAdmin();
  const sample = Number.isInteger(index) ? SAMPLES[index] : undefined;
  if (!sample || !env.anthropicKey) return null;
  return Promise.all(MODELS.map((m) => askModel(m.id, sample.heard, SAMPLE_CONTEXT, SAMPLE_PEOPLE)));
}
