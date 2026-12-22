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
  get supportContact() { return process.env.SUPPORT_CONTACT || null; },
};
