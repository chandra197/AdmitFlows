import "server-only";
import type { Attachment } from "@/components/send-message";
import { env } from "./env";
import { displayPhone } from "./phone";
import { fileUrl } from "./session";
import { db } from "./supabase";
import { type Blank, fillTemplate } from "./templates";

export type DueMessage = { id: string; name: string; phone: string; text: string; files: Attachment[]; lead: { id: string; number: string; student: string; parent: string }; assignedTo: string; dueOn: string };

const SELECT = `id, due_on, message_templates!messages_college_id_template_id_fkey(name, body, attach_brochure, attach_fees),
  leads!inner(id, lead_number, assigned_to, admission_year, students!leads_college_id_student_id_fkey(full_name, parent_name, parent_phone), college_courses!leads_college_id_course_id_fkey(course_name),
    professors!leads_college_id_assigned_to_fkey(name, phone))` as const;

/** Messages waiting to be sent, with every blank filled in. */
export async function dueMessages(filter: { lead?: string; id?: string; assignedTo?: string; year?: number }): Promise<DueMessage[]> {
  const supabase = await db();
  let query = supabase.from("messages").select(SELECT).eq("status", "due").order("due_on").order("created_at").limit(200);
  if (filter.id) query = query.eq("id", filter.id);
  if (filter.lead) query = query.eq("lead_id", filter.lead);
  if (filter.assignedTo) query = query.eq("leads.assigned_to", filter.assignedTo);
  if (filter.year) query = query.eq("leads.admission_year", filter.year);
  const [{ data, error }, { data: college }, { data: branding }] = await Promise.all([
    query, supabase.from("colleges").select("name, phone").single(), supabase.from("branding_properties").select("college_display_name, link_code, brochure_path, fee_structure_path").single(),
  ]);
  if (error) throw new Error(error.message);
  const display = branding?.college_display_name || college?.name || "College";
  // Characters that some phones and computers don't allow in file names are left out.
  const file = (label: string, path: string | null | undefined): Attachment[] => (path ? [{ label, fileName: `${display.replace(/[\\/:*?"<>|]/g, " ").trim()} ${label}.pdf`, url: fileUrl(path)! }] : []);
  return (data ?? []).map((m) => {
    const l = m.leads, s = l.students!;
    const values: Partial<Record<Blank, string | null>> = {
      parent: s.parent_name, student: s.full_name, course: l.college_courses!.course_name, college: display,
      counselor: l.professors!.name, counselor_phone: displayPhone(l.professors!.phone ?? college?.phone) || null,
      brochure_link: branding?.brochure_path ? `${env.siteUrl}/c/${branding.link_code}/brochure` : null,
      fee_link: branding?.fee_structure_path ? `${env.siteUrl}/c/${branding.link_code}/fees` : null,
    };
    return {
      id: m.id, name: m.message_templates!.name, phone: s.parent_phone, text: fillTemplate(m.message_templates!.body, values), files: [...(m.message_templates!.attach_brochure ? file("Brochure", branding?.brochure_path) : []), ...(m.message_templates!.attach_fees ? file("Fee structure", branding?.fee_structure_path) : [])], dueOn: m.due_on,
      lead: { id: l.id, number: l.lead_number, student: s.full_name, parent: s.parent_name }, assignedTo: l.professors!.name,
    };
  });
}

export const messageFor = async (id: string) => (await dueMessages({ id }))[0] ?? null;
