import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing setting ${name}. See .env.example`);
  return value;
}

export const env = {
  get supabaseUrl() { return required("SUPABASE_URL"); },
  get publishableKey() { return required("SUPABASE_PUBLISHABLE_KEY"); },
  get secretKey() { return required("SUPABASE_SECRET_KEY"); },
  get siteUrl() { return required("SITE_URL").replace(/\/$/, ""); },
  get jobsSecret() { return required("JOBS_SECRET"); },
  get resendKey() { return process.env.RESEND_API_KEY || null; },
  get reportFrom() { return process.env.REPORT_FROM_EMAIL || "AdmitFlows <onboarding@resend.dev>"; },
  // Spoken notes. Without the first key the microphone button stays hidden.
  get sarvamKey() { return process.env.SARVAM_API_KEY || null; },
  get sarvamUrl() { return process.env.SARVAM_API_URL || "https://api.sarvam.ai/speech-to-text"; },
  get anthropicKey() { return process.env.ANTHROPIC_API_KEY || null; },
  get notesModel() { return process.env.NOTES_MODEL || "claude-opus-5-6"; },
  get supportContact() { return process.env.SUPPORT_CONTACT || null; },
};
