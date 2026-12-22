import { z } from "zod";
import { normalizePhone } from "./phone";

export const STEPS = [
  { menu: "Basic Information", stepper: "Basic Information & Primary Contacts" },
  { menu: "Business Details", stepper: "Business & Academic Setup" },
  { menu: "Promotion Details", stepper: "Promotion & Branding Details" },
  { menu: "Agent Registration", stepper: "Agent / Staff Registration" },
  { menu: "Login Credentials", stepper: "Review & Login Credentials" },
] as const;

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : (v ?? null));
const text = (max = 200) => z.preprocess(blankToNull, z.string().max(max, `Keep this under ${max} characters`).nullable());
const needed = (what: string, max = 200) => z.preprocess((v) => blankToNull(v) ?? "", z.string().min(1, `Enter ${what}`).max(max, `Keep this under ${max} characters`));
export const email = z.preprocess((v) => { const t = blankToNull(v); return typeof t === "string" ? t.toLowerCase() : t; }, z.email("Enter a valid email address").nullable());
export const phone = z.preprocess(blankToNull, z.string().nullable()).transform((v, ctx) => {
  if (!v) return null;
  const n = normalizePhone(v);
  if (!n) { ctx.addIssue({ code: "custom", message: "Enter a 10-digit phone number" }); return z.NEVER; }
  return n;
});
export const url = z.preprocess(blankToNull, z.string().max(500).nullable()).transform((v, ctx) => {
  if (!v) return null;
  const full = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try { if (new URL(full).hostname.includes(".")) return full; } catch { /* reported below */ }
  ctx.addIssue({ code: "custom", message: "Enter a full web address" });
  return z.NEVER;
});
const count = z.preprocess((v) => { const t = blankToNull(v); return typeof t === "string" ? Number(t.replace(/,/g, "")) : t; },
  z.number({ error: "Enter a number" }).int("Enter a whole number").min(0, "Enter a positive number").max(1_000_000, "This number is too large").nullable());

export const contactSchema = z.object({ name: needed("the contact's name"), designation: text(), phone, email, receives_daily_report: z.boolean() })
  .refine((c) => !c.receives_daily_report || c.email, { path: ["email"], message: "The 7 PM report goes by email, so add an email address" });
export const staffSchema = z.object({ name: needed("the full name"), role: z.enum(["admin", "counselor", "receptionist"]), emp_id: text(50), phone, email, photo_path: text(300) });
const names = (list: string[]) => new Set(list.map((n) => n.toLowerCase())).size === list.length;

export const step1 = z.object({
  name: needed("the college name"),
  code_prefix: z.preprocess((v) => String(v ?? "").trim().toUpperCase(), z.string().regex(/^([A-Z]{2,6})?$/, "Use 2 to 6 letters, such as SRI")),
  phone, email, address: text(500), contacts: z.array(contactSchema),
});
export const step2 = z.object({
  expected_leads: count, college_strength: count, total_staff: count, target_admissions: count,
  has_hostel: z.boolean(), has_transport: z.boolean(), maps_url: url,
  courses: z.array(z.object({ name: needed("the course name", 60), batches: z.array(needed("the batch name", 60)).refine(names, "Each batch can be added once") }))
    .refine((c) => names(c.map((x) => x.name)), "Each course can be added once"),
});
export const step3 = z.object({ website_url: url, about_text: text(2000), achievements_text: text(1000), logo_path: text(300), brochure_path: text(300), fee_structure_path: text(300), theme_preset: z.enum(["red", "blue", "purple"]) });
export const step4 = z.object({ staff: z.array(staffSchema).max(50) });

/** Extra checks for "Save & Continue". A draft can be saved with these still missing. */
export function missingForContinue(step: number, d: Record<string, unknown>): Record<string, string> {
  const e: Record<string, string> = {};
  if (step === 1) {
    if (!d.code_prefix) e.code_prefix = "Enter a short code, such as SRI";
    if (!d.phone) e.phone = "Enter the official phone number";
    const contacts = d.contacts as { phone: string | null }[];
    if (contacts.length === 0) e.contacts = "Add at least one contact";
    else if (!contacts[0].phone) e["contacts.0.phone"] = "Enter the main contact's phone number";
  }
  if (step === 2 && (d.courses as unknown[]).length === 0) e.courses = "Choose at least one course";
  return e;
}

export type FieldErrors = Record<string, string>;
export function fieldErrors(error: z.ZodError): FieldErrors {
  return Object.fromEntries(error.issues.map((i) => [i.path.join("."), i.message]).reverse());
}

export function generatePassword(): string {
  const letters = "abcdefghjkmnpqrstuvwxyz", digits = "23456789";
  const pick = (set: string, n: number) => Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => set[x % set.length]).join("");
  const block = () => pick(letters, 4);
  return `${block().replace(/^./, (c) => c.toUpperCase())}-${block()}-${pick(digits, 4)}`;
}
