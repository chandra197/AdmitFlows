import "server-only";
import { contains, one, type Params, phoneDigits, searchAnywhere } from "./list-query";
import type { OpenSession } from "./session";
import { db } from "./supabase";

export const LEAD_COLUMNS = [
  ["lead_number", "Lead Id"], ["student", "Student"], ["parent", "Parent"], ["parent_phone", "Phone Number"], ["course", "Group"], ["source", "Source"],
  ["status", "Status"], ["assigned_to_name", "Assigned To"], ["next_follow_up_text", "Next Follow Up"], ["created_text", "Created"],
] as const;
export const LEAD_FILTERS = ["status_id", "assigned", "course_is", "source_is", "priority", "category", "from", "to"];

export function leadScope(params: Params, session: OpenSession): "mine" | "team" {
  const asked = one(params.scope);
  return asked === "team" || (asked !== "mine" && session.profile.role !== "counselor") ? "team" : "mine";
}

/** The leads list and the Excel export share this, so an export holds exactly what is on screen. */
export async function findLeads(params: Params, session: OpenSession, from: number, count: number) {
  let query = (await db()).from("lead_list").select("*", { count: "exact" }).eq("admission_year", session.college.admission_year).is("deleted_at", null);
  if (leadScope(params, session) === "mine") query = query.eq("assigned_to", session.profile.id);
  for (const [column] of LEAD_COLUMNS) {
    const text = one(params[column]);
    if (text) query = query.ilike(column, contains(column === "parent_phone" ? phoneDigits(text) || text : text));
  }
  const uuid = /^[0-9a-f-]{36}$/, date = /^\d{4}-\d{2}-\d{2}$/;
  if (uuid.test(one(params.status_id))) query = query.eq("status_id", one(params.status_id));
  if (uuid.test(one(params.assigned))) query = query.eq("assigned_to", one(params.assigned));
  if (one(params.course_is)) query = query.eq("course", one(params.course_is));
  if (one(params.source_is)) query = query.eq("source", one(params.source_is));
  if (one(params.priority)) query = query.eq("is_high_priority", true);
  if (one(params.category)) query = query.eq("category", one(params.category));
  if (date.test(one(params.from))) query = query.gte("created_at", `${one(params.from)}T00:00:00+05:30`);
  if (date.test(one(params.to))) query = query.lte("created_at", `${one(params.to)}T23:59:59.999+05:30`);
  if (one(params.q)) query = query.or(searchAnywhere(one(params.q), ["lead_number", "student", "parent", "school_name", "city"]));
  return query.order("created_at", { ascending: false }).order("lead_number", { ascending: false }).range(from, from + count - 1);
}
