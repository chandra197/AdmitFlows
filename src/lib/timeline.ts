import "server-only";
import type { Database } from "./database.types";
import { formatDate, roleLabel } from "./format";
import { db } from "./supabase";

export type Activity = { key: string; at: string; who: string; what: string; details: [string, string][] };
const channel: Record<string, string> = { call: "Call", whatsapp: "WhatsApp", in_person: "In person" };
const yes = (v: string | null) => v === "true";

/** Everything that happened to a lead, newest first. */
export async function timeline(leadId: string, lead: Database["public"]["Views"]["lead_list"]["Row"]): Promise<Activity[]> {
  const supabase = await db();
  const [followUps, history, messages] = await Promise.all([
    supabase.from("follow_ups").select("id, follow_up_number, type, status, due_on, notes, channel, completed_at, updated_at, by:professors!follow_ups_college_id_completed_by_fkey(name, role), owner:professors!follow_ups_college_id_assigned_to_fkey(name)").eq("lead_id", leadId).in("status", ["completed", "missed"]).order("updated_at", { ascending: false }).limit(500),
    supabase.from("lead_history").select("*, professors(name)").eq("lead_id", leadId).order("changed_at", { ascending: false }).limit(500),
    supabase.from("messages").select("id, body, sent_at, message_templates!messages_college_id_template_id_fkey(name), professors(name)").eq("lead_id", leadId).eq("status", "sent"),
  ]);
  const error = followUps.error ?? history.error ?? messages.error;
  if (error) throw new Error(error.message);
  const out: Activity[] = [];
  for (const f of followUps.data!) {
    const kind = f.type === "scheduled" ? "Scheduled follow-up" : "Unscheduled follow-up";
    if (f.status === "missed") out.push({ key: f.id, at: f.updated_at, who: f.owner?.name ?? "", what: "Missed follow-up", details: [["Follow Up Id", f.follow_up_number], ["Was due", formatDate(f.due_on)]] });
    else out.push({ key: f.id, at: f.completed_at!, who: f.by ? (f.by.role === "receptionist" ? `${f.by.name} (${roleLabel.receptionist})` : f.by.name) : "", what: f.channel ? `${kind}, ${channel[f.channel]}` : kind, details: [["Follow Up Id", f.follow_up_number], ["Notes", f.notes ?? ""]] });
  }
  for (const h of history.data!) {
    const from = h.old_value ?? "None", to = h.new_value ?? "None";
    const [what, details]: [string, [string, string][]] =
      h.field_name === "assigned_to" ? [h.changed_by === h.new_id ? "Lead taken over" : "Lead reassigned", [["Assigned To", `${from} → ${to}`]]]
      : h.field_name === "status" ? ["Status changed", [["Status", `${from} → ${to}`]]]
      : h.field_name === "course" ? ["Group changed", [["Group", `${from} → ${to}`]]]
      : h.field_name === "is_high_priority" ? ["Priority changed", [["Priority", yes(h.new_value) ? "Marked high priority" : "High priority removed"]]]
      : h.field_name === "lost_reason" ? ["Lost reason", [["Reason", h.new_value ?? "Removed"]]]
      : h.field_name === "messages_paused" ? ["Timed messages", [["Messages", yes(h.new_value) ? "Paused" : "Switched on again"]]]
      : ["Lead record", [["Lead", yes(h.new_value) ? "Deleted" : "Restored"]]];
    out.push({ key: `h${h.id}`, at: h.changed_at, who: h.professors?.name ?? "System", what, details });
  }
  for (const m of messages.data!) out.push({ key: m.id, at: m.sent_at!, who: m.professors?.name ?? "", what: "WhatsApp message sent", details: [["Template", m.message_templates?.name ?? ""], ["Message", m.body ?? ""]] });
  out.push({ key: "enrolled", at: lead.created_at!, who: lead.enrolled_by_name ?? "", what: "Lead enrolled", details: [["Source", lead.source ?? ""], ...(lead.first_note ? ([["Notes", lead.first_note]] as [string, string][]) : [])] });
  return out.map((a, i) => ({ a, i })).sort((x, y) => Date.parse(y.a.at) - Date.parse(x.a.at) || x.i - y.i).map(({ a }) => a);
}
