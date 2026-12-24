import "server-only";
import { todayIST } from "./format";
import { courseOptions, statusOptions } from "./options";
import { db } from "./supabase";
import type { VoiceContext } from "./voice-note";

/** The lead as it is now, with this college's groups and statuses. Null when this person may not see the lead. */
export async function voiceContext(leadId: string): Promise<{ student: string; parent: string; number: string; voice: VoiceContext } | null> {
  const supabase = await db();
  const [{ data: list }, { data: lead }, courses, statuses] = await Promise.all([
    supabase.from("lead_list").select("student, parent, lead_number, status_id, is_high_priority, school_name, city, deleted_at").eq("id", leadId).maybeSingle(),
    supabase.from("leads").select("course_id, batch_id").eq("id", leadId).maybeSingle(), courseOptions(), statusOptions(),
  ]);
  if (!list || !lead || list.deleted_at) return null;
  return {
    student: list.student!, parent: list.parent!, number: list.lead_number!,
    voice: { today: todayIST(), courses, statuses, now: { status_id: list.status_id!, course_id: lead.course_id, batch_id: lead.batch_id ?? "", is_high_priority: list.is_high_priority!, school_name: list.school_name ?? "", city: list.city ?? "" } },
  };
}
