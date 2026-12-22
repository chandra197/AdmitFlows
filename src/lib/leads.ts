import { z } from "zod";
import { normalizePhone } from "./phone";

export const SOURCES = ["Walk-in", "School Visit", "Referral", "Social Media", "Newspaper", "Phone Enquiry", "Website", "Other"];
export const BOARDS = ["SSC", "CBSE", "ICSE", "Other"];

const clean = (v: unknown) => (typeof v === "string" ? v.trim() || null : (v ?? null));
const optional = (max = 200) => z.preprocess(clean, z.string().max(max, `Keep this under ${max} characters`).nullable());
const required = (message: string, max = 200) => z.preprocess((v) => clean(v) ?? "", z.string().min(1, message).max(max, `Keep this under ${max} characters`));
const choice = (message: string) => z.preprocess((v) => clean(v) ?? "", z.uuid(message));
const phone = (need: boolean) => z.preprocess(clean, z.string().nullable()).transform((v, ctx) => {
  if (!v && !need) return null;
  const n = normalizePhone(v);
  if (!n) { ctx.addIssue({ code: "custom", message: v ? "Enter a 10-digit phone number" : "Enter the parent's phone number" }); return z.NEVER; }
  return n;
});

const person = {
  full_name: required("Enter the student's name"), parent_name: required("Enter the parent's name"),
  parent_phone: phone(true), student_phone: phone(false), address: optional(500), city: optional(100), tenth_board: optional(50), school_name: optional(),
  course_id: choice("Choose a group"), batch_id: z.preprocess(clean, z.uuid().nullable()), source: required("Choose a source", 60), is_high_priority: z.boolean(), consent: z.boolean(),
};
export const newLeadSchema = z.object({ ...person, first_note: optional(2000) });
export const editLeadSchema = z.object({ ...person, status_id: choice("Choose a status"), lost_reason: optional(500), messages_paused: z.boolean(), opted_out: z.boolean(), updated_at: z.string().min(1) });

export type CourseOption = { id: string; name: string; is_active: boolean; batches: { id: string; name: string; is_active: boolean }[] };
export type StatusOption = { id: string; name: string; category: string; is_active: boolean };
