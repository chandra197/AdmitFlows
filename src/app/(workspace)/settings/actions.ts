"use server";
import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { plainError } from "@/lib/action-state";
import type { Json } from "@/lib/database.types";
import { contactSchema, email, fieldErrors, type FieldErrors, phone, staffSchema, step3, url } from "@/lib/onboarding";
import { requireCollegeAdmin, requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";
import { unknownBlanks } from "@/lib/templates";
import { ownsPath, storeFile } from "@/lib/uploads";

export type Result = { error?: string; errors?: FieldErrors; ok?: string; pin?: string | null };
const uuid = z.uuid();
const name = z.string().trim().min(1, "Enter a name").max(60, "Keep this under 60 characters");
const bad: Result = { error: "Something went wrong. Reload the page and try again." };
const problem = (error: { message: string; code?: string } | null): Result | null => (error ? { error: plainError(error) } : null);
const invalid = (e: z.ZodError): Result => ({ error: Object.values(fieldErrors(e))[0], errors: fieldErrors(e) });

export async function uploadFile(kind: string, form: FormData) {
  const { college } = await requireCollegeAdmin();
  return storeFile(college.id, kind, form.get("file"));
}

// Staff
export async function saveStaff(id: string | null, data: unknown): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const parsed = staffSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  if ((id && !uuid.safeParse(id).success) || !ownsPath(college.id, parsed.data.photo_path)) return bad;
  const { data: out, error } = await (await db()).rpc("save_staff", { p_id: id as string, p_data: parsed.data as Json });
  if (error) return { error: plainError(error) };
  refresh();
  return { ok: "Saved.", pin: (out as { pin: string | null }).pin };
}
export async function resetPin(id: string): Promise<Result> {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).rpc("reset_pin", { p_professor: id });
  if (error) return { error: plainError(error) };
  refresh();
  return { ok: "New PIN", pin: data };
}
export async function setStaffActive(id: string, active: boolean, moveTo?: string): Promise<Result> {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).rpc("set_staff_active", { p_id: id, p_active: active, ...(moveTo && { p_move_to: moveTo }) });
  if (error) return { error: plainError(error) };
  refresh();
  return { ok: active ? "Switched on." : "Switched off.", pin: (data as { pin: string | null }).pin };
}
export async function setPrimaryContact(id: string, on: boolean): Promise<Result> {
  await requireCollegeAdmin();
  const { error } = await (await db()).rpc("set_primary_contact", { p_id: id, p_on: on });
  if (error) return { error: plainError(error) };
  refresh();
  return { ok: "Saved." };
}
export async function moveLeads(from: string, to: string): Promise<Result> {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).rpc("move_open_leads", { p_from: from, p_to: to });
  if (error) return { error: plainError(error) };
  refresh();
  return { ok: `${data} ${data === 1 ? "lead" : "leads"} moved.` };
}

// Statuses
export async function addStatus(value: string): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const n = name.safeParse(value);
  if (!n.success) return invalid(n.error);
  const supabase = await db();
  const { data: all } = await supabase.from("admission_statuses").select("id, category, sort_order").order("sort_order");
  // New stages go after the last open one, before Admitted and Lost.
  const order = Math.max(0, ...(all ?? []).filter((s) => s.category === "open").map((s) => s.sort_order)) + 1;
  const failed = problem((await supabase.from("admission_statuses").insert({ college_id: college.id, name: n.data, category: "open", sort_order: order })).error);
  if (failed) return failed;
  for (const s of (all ?? []).filter((s) => s.sort_order >= order)) await supabase.from("admission_statuses").update({ sort_order: s.sort_order + 1 }).eq("id", s.id);
  refresh();
  return { ok: "Added." };
}
export async function editStatus(id: string, change: { name?: string; is_active?: boolean }): Promise<Result> {
  await requireCollegeAdmin();
  const supabase = await db();
  const { data: s } = await supabase.from("admission_statuses").select("category").eq("id", id).maybeSingle();
  if (!s) return bad;
  if (change.is_active === false) {
    const { count } = await supabase.from("admission_statuses").select("id", { count: "exact", head: true }).eq("category", s.category).eq("is_active", true).neq("id", id);
    if (!count) return { error: "Keep at least one open, one admitted and one lost status." };
  }
  const n = change.name === undefined ? null : name.safeParse(change.name);
  if (n && !n.success) return invalid(n.error);
  const failed = problem((await supabase.from("admission_statuses").update({ ...(n && { name: n.data }), ...(change.is_active !== undefined && { is_active: change.is_active }) }).eq("id", id)).error);
  if (failed) return failed;
  refresh();
  return { ok: "Saved." };
}
export async function moveStatus(id: string, by: -1 | 1): Promise<Result> {
  await requireCollegeAdmin();
  const supabase = await db();
  const { data } = await supabase.from("admission_statuses").select("id, category").order("sort_order").order("name");
  const list = data ?? [], i = list.findIndex((s) => s.id === id), j = i + by;
  // Admitted and Lost stay at the end, because the funnel counts stages in this order.
  if (i < 0 || !list[j] || list[i].category !== "open" || list[j].category !== "open") return {};
  [list[i], list[j]] = [list[j], list[i]];
  for (const [n, s] of list.entries()) { const failed = problem((await supabase.from("admission_statuses").update({ sort_order: n + 1 }).eq("id", s.id)).error); if (failed) return failed; }
  refresh();
  return { ok: "Moved." };
}

// Courses
export async function addCourse(value: string): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const n = name.safeParse(value);
  if (!n.success) return invalid(n.error);
  const failed = problem((await (await db()).from("college_courses").insert({ college_id: college.id, course_name: n.data })).error);
  if (failed) return failed;
  refresh();
  return { ok: "Added." };
}
export async function addBatch(courseId: string, value: string): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const n = name.safeParse(value);
  if (!n.success) return invalid(n.error);
  const failed = problem((await (await db()).from("course_batches").insert({ college_id: college.id, course_id: courseId, batch_name: n.data })).error);
  if (failed) return failed;
  refresh();
  return { ok: "Added." };
}
export async function setOffered(kind: "course" | "batch", id: string, active: boolean): Promise<Result> {
  await requireCollegeAdmin();
  const failed = problem((await (await db()).from(kind === "course" ? "college_courses" : "course_batches").update({ is_active: active }).eq("id", id)).error);
  if (failed) return failed;
  refresh();
  return { ok: "Saved." };
}

// Branding
const brandingSchema = step3.extend({ college_display_name: name.max(80), header_tagline: z.string().trim().max(100, "Keep the tagline under 100 characters").transform((v) => v || null) });
export async function saveBranding(data: unknown): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const parsed = brandingSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  if (![parsed.data.logo_path, parsed.data.brochure_path, parsed.data.fee_structure_path].every((p) => ownsPath(college.id, p))) return bad;
  const failed = problem((await (await db()).from("branding_properties").update(parsed.data).eq("college_id", college.id)).error);
  if (failed) return failed;
  revalidatePath("/", "layout");
  return { ok: "Saved. Your new branding is on every page." };
}

// Messages
const templateSchema = z.object({ name, body: z.string().trim().min(1, "Write the message").max(1500, "Keep the message under 1,500 characters"), is_active: z.boolean(), attach_brochure: z.boolean(), attach_fees: z.boolean() });
export async function saveTemplate(id: string | null, data: unknown): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const parsed = templateSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  const unknown = unknownBlanks(parsed.data.body);
  if (unknown.length) return { error: `{${unknown[0]}} isn't a blank AdmitFlows can fill. Use the buttons below the message.` };
  const table = (await db()).from("message_templates");
  const failed = problem((await (id ? table.update(parsed.data).eq("id", id) : table.insert({ ...parsed.data, college_id: college.id, purpose: "timed" }))).error);
  if (failed) return failed;
  refresh();
  return { ok: "Saved." };
}
const scheduleSchema = z.array(z.object({ day: z.coerce.number({ error: "Enter a day number" }).int("Enter a whole number of days").min(1, "The first timed message can go on day 1").max(365, "Use a day up to 365"), template_id: z.uuid("Choose a message for each day") })).max(60);
export async function saveSchedule(data: unknown): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const parsed = scheduleSchema.safeParse(data);
  if (!parsed.success) return invalid(parsed.error);
  const days = parsed.data.map((s) => s.day);
  if (new Set(days).size !== days.length) return { error: "Each day can have one message." };
  const supabase = await db();
  if (days.length) {
    const failed = problem((await supabase.from("message_schedule_steps").upsert(parsed.data.map((s) => ({ college_id: college.id, day_offset: s.day, template_id: s.template_id, is_active: true })), { onConflict: "college_id,day_offset" })).error);
    if (failed) return failed;
  }
  let off = supabase.from("message_schedule_steps").update({ is_active: false }).eq("college_id", college.id);
  if (days.length) off = off.not("day_offset", "in", `(${days.join(",")})`);
  const failed = problem((await off).error);
  if (failed) return failed;
  refresh();
  return { ok: "Schedule saved. It applies from tomorrow morning." };
}

// College
const collegeSchema = z.object({
  phone, email, address: z.string().trim().max(500).transform((v) => v || null), maps_url: url,
  target_admissions: z.preprocess((v) => (v === "" ? null : v), z.coerce.number({ error: "Enter a number" }).int().min(0).max(1_000_000).nullable()),
  follow_up_interval_days: z.coerce.number({ error: "Enter a number" }).int("Enter a whole number").min(1, "Use at least 1 day").max(60, "Use 60 days or fewer"),
  admission_year: z.coerce.number().int().min(2020).max(2100), contacts: z.array(contactSchema).min(1, "Keep at least one contact").max(20),
});
export async function saveCollege(data: unknown): Promise<Result> {
  const { college } = await requireCollegeAdmin();
  const parsed = collegeSchema.safeParse(data);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), error: "Please check the marked fields." };
  const { contacts, ...rest } = parsed.data, supabase = await db();
  const failed = problem((await supabase.from("colleges").update(rest).eq("id", college.id)).error);
  if (failed) return failed;
  // Add the new list before removing the old one, so a failure never leaves the college with no contacts.
  const { data: old } = await supabase.from("college_contacts").select("id");
  const start = Date.now();
  const added = problem((await supabase.from("college_contacts").insert(contacts.map((c, i) => ({ ...c, college_id: college.id, created_at: new Date(start + i).toISOString() })))).error);
  if (added) return added;
  if (old?.length) { const removed = problem((await supabase.from("college_contacts").delete().in("id", old.map((o) => o.id))).error); if (removed) return removed; }
  refresh();
  return { ok: "Saved." };
}

// Own PIN
export async function changePin(oldPin: string, newPin: string): Promise<Result> {
  const { profile } = await requireProfile();
  const { data, error } = await (await db()).rpc("set_own_pin", { p_professor: profile.id, p_old_pin: oldPin, p_new_pin: newPin });
  if (error) return { error: plainError(error) };
  const r = data as { result: string; tries_left?: number };
  const words: Record<string, string> = { wrong_pin: `Your current PIN is wrong. ${r.tries_left} tries left before this profile is locked.`, locked: "This profile is locked after 5 wrong PINs. Ask an admin to reset it.", weak_pin: "That PIN is too easy to guess. Avoid repeated digits and 1234.", same_pin: "Choose a PIN that is different from the current one.", bad_pin: "Enter every digit of the new PIN." };
  return r.result === "ok" ? { ok: "Your PIN is changed." } : { error: words[r.result] ?? bad.error };
}
