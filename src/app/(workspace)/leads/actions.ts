"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { plainError } from "@/lib/action-state";
import type { Json } from "@/lib/database.types";
import { env } from "@/lib/env";
import { fieldErrors, type FieldErrors } from "@/lib/onboarding";
import { editLeadSchema, newLeadSchema } from "@/lib/leads";
import { messageFor } from "@/lib/message-text";
import { normalizePhone } from "@/lib/phone";
import { requireCollegeAdmin, requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";
import { voiceContext } from "@/lib/voice-context";
import { changesSchema, type Draft, MAX_PARTS, type NoteChanges, type VoiceContext } from "@/lib/voice-note";
import { toText, understand } from "@/lib/voice-services";

export type LeadResult = { errors?: FieldErrors; error?: string; ok?: string };
const uuid = z.uuid();
const invalid = { error: "Something went wrong. Reload the page and try again." };

/** Other leads with the same parent phone. Allowed, because brothers and sisters share one. */
export async function findSamePhone(phone: string, exceptLead?: string): Promise<{ id: string; lead_number: string; student: string }[]> {
  await requireProfile();
  const n = normalizePhone(phone);
  if (!n) return [];
  const { data } = await (await db()).from("lead_list").select("id, lead_number, student").eq("parent_phone", n).is("deleted_at", null).order("created_at", { ascending: false }).limit(6);
  return (data ?? []).filter((l) => l.id !== exceptLead).slice(0, 5) as { id: string; lead_number: string; student: string }[];
}

export async function enrollLead(data: unknown): Promise<LeadResult> {
  await requireProfile();
  const parsed = newLeadSchema.safeParse(data);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), error: "Please check the marked fields." };
  const { data: lead, error } = await (await db()).rpc("create_lead", { p: parsed.data as Json });
  if (error) return { error: plainError(error) };
  redirect(`/leads/${(lead as { id: string }).id}?saved=1`);
}

export async function updateLead(id: string, data: unknown): Promise<LeadResult> {
  await requireProfile();
  if (!uuid.safeParse(id).success) return invalid;
  const parsed = editLeadSchema.safeParse(data);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), error: "Please check the marked fields." };
  const { error } = await (await db()).rpc("update_lead", { p_lead: id, p: parsed.data as Json });
  if (error) return /reason/.test(error.message) ? { errors: { lost_reason: "Give a reason when a lead is lost" }, error: "Please check the marked fields." } : { error: plainError(error) };
  refresh();
  return { ok: "Saved." };
}

export async function markLost(id: string, statusId: string, reason: string): Promise<LeadResult> {
  await requireProfile();
  if (!uuid.safeParse(id).success || !uuid.safeParse(statusId).success) return invalid;
  if (!reason.trim()) return { error: "Give a reason." };
  const { data, error } = await (await db()).from("leads").update({ status_id: statusId, lost_reason: reason.trim().slice(0, 500) }).eq("id", id).is("deleted_at", null).select("id");
  if (error || !data.length) return error ? { error: plainError(error) } : invalid;
  refresh();
  return { ok: "Marked as lost." };
}

export async function takeOver(id: string): Promise<LeadResult> {
  const { profile } = await requireProfile();
  return assign(id, profile.id);
}

export async function reassign(id: string, professorId: string): Promise<LeadResult> {
  await requireCollegeAdmin();
  if (!uuid.safeParse(professorId).success) return { error: "Choose a staff member." };
  return assign(id, professorId);
}

async function assign(id: string, professorId: string): Promise<LeadResult> {
  if (!uuid.safeParse(id).success) return invalid;
  const { data, error } = await (await db()).from("leads").update({ assigned_to: professorId }).eq("id", id).is("deleted_at", null).select("id");
  if (error || !data.length) return error ? { error: plainError(error) } : invalid;
  refresh();
  return { ok: "Moved." };
}

export async function setDeleted(id: string, deleted: boolean): Promise<LeadResult> {
  await requireCollegeAdmin();
  if (!uuid.safeParse(id).success) return invalid;
  const { data, error } = await (await db()).from("leads").update({ deleted_at: deleted ? new Date().toISOString() : null }).eq("id", id).select("id");
  if (error || !data.length) return error ? { error: plainError(error) } : invalid;
  if (deleted) redirect("/leads");
  refresh();
  return { ok: "Restored." };
}

export async function logFollowUp(leadId: string, notes: string, channel: string, followUpId?: string): Promise<LeadResult & { next?: string }> {
  await requireProfile();
  if (!uuid.safeParse(leadId).success || (followUpId && !uuid.safeParse(followUpId).success)) return invalid;
  if (!notes.trim()) return { error: "Write what the parent said." };
  if (notes.length > 4000) return { error: "Keep the note under 4,000 characters." };
  const { data, error } = await (await db()).rpc("log_follow_up", {
    p_lead: leadId, p_notes: notes, p_channel: (["call", "whatsapp", "in_person"].includes(channel) ? channel : null) as string, ...(followUpId && { p_follow_up: followUpId }),
  });
  if (error) return { error: plainError(error) };
  refresh();
  const r = data as { number: string; next_due: string | null };
  return { ok: r.number, next: r.next_due ?? undefined };
}

/** Saves a note together with the changes to the lead that the staff member checked. */
export async function saveCallNote(leadId: string, notes: string, channel: string, changes: NoteChanges, followUpId?: string): Promise<LeadResult & { next?: string }> {
  await requireProfile();
  const p = changesSchema.safeParse(changes);
  if (!uuid.safeParse(leadId).success || (followUpId && !uuid.safeParse(followUpId).success) || !p.success) return invalid;
  if (!notes.trim()) return { error: "Write what the parent said." };
  if (notes.length > 4000) return { error: "Keep the note under 4,000 characters." };
  const { data, error } = await (await db()).rpc("save_call_note", {
    p_lead: leadId, p_notes: notes, p_channel: (["call", "whatsapp", "in_person"].includes(channel) ? channel : null) as string, p: p.data as Json, ...(followUpId && { p_follow_up: followUpId }),
  });
  if (error) return { error: plainError(error) };
  refresh();
  const r = data as { number: string; next_due: string | null };
  return { ok: r.number, next: r.next_due ?? undefined };
}

/** What the "How did the call go?" window needs, for a call started from any page. */
export async function callContext(leadId: string): Promise<{ student: string; number: string; voice: VoiceContext } | null> {
  await requireProfile();
  if (!env.sarvamKey || !uuid.safeParse(leadId).success) return null;
  const found = await voiceContext(leadId);
  return found && { student: found.student, number: found.number, voice: found.voice };
}

/** Turns a recording into a note to check. Nothing is saved, and the recording is not kept. */
export async function readSpokenNote(leadId: string, form: FormData): Promise<{ error: string } | { draft: Draft; heard: string; plain: boolean }> {
  await requireProfile();
  const parts = form.getAll("part").filter((f): f is File => f instanceof File && f.size > 0);
  if (!env.sarvamKey || !uuid.safeParse(leadId).success || !parts.length || parts.length > MAX_PARTS || parts.some((f) => f.size > 2_000_000 || !/^audio\/(webm|mp4|ogg)/.test(f.type))) return { error: "That recording could not be used. Try again, or type the note." };
  const found = await voiceContext(leadId);
  if (!found) return { error: "Lead not found" };
  const { error } = await (await db()).rpc("claim_voice_note", { p_lead: leadId });
  if (error) return { error: plainError(error) };
  const { voice, student, parent } = found;
  let heard: string;
  try {
    heard = await toText(parts, [student, parent, voice.now.school_name, voice.now.city, ...voice.courses.flatMap((c) => [c.name, ...c.batches.map((b) => b.name)])]);
  } catch (e) {
    console.error("Spoken note: speech service failed", e instanceof Error ? e.message : "");
    return { error: "Your note could not be turned into text just now. Try again, or type the note." };
  }
  if (!heard) return { error: "No words were heard. Hold the phone closer and try again, or type the note." };
  const draft = await understand(heard, voice, { student, parent });
  return { draft: draft ?? { notes: heard.slice(0, 4000), channel: null, changes: {} }, heard, plain: !draft };
}

/** Records a message after the staff member confirms they pressed Send in WhatsApp. */
export async function finishMessage(id: string, result: "sent" | "skipped"): Promise<LeadResult> {
  const { profile } = await requireProfile();
  if (!uuid.safeParse(id).success) return invalid;
  const supabase = await db();
  const message = result === "sent" ? await messageFor(id) : null;
  const change = message ? { status: "sent", sent_by: profile.id, sent_at: new Date().toISOString(), phone: message.phone, body: [message.text, message.files.length && `PDFs: ${message.files.map((f) => f.label).join(", ")}`].filter(Boolean).join("\n\n") } : { status: "skipped" };
  if (result === "sent" && !message) return { error: "This message was already handled." };
  const { data, error } = await supabase.from("messages").update(change).eq("id", id).eq("status", "due").select("id");
  if (error) return { error: plainError(error) };
  if (!data.length) return { error: "This message was already handled." };
  refresh();
  return { ok: "Done." };
}
