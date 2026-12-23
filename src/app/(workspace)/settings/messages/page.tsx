import type { Metadata } from "next";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { MessageSettings } from "./message-settings";

export const metadata: Metadata = { title: "Message templates" };

export default async function MessageSettingsPage() {
  const { branding, profile } = await requireCollegeAdmin();
  const supabase = await db();
  const [t, s, b] = await Promise.all([supabase.from("message_templates").select("id, name, purpose, body, is_active, attach_brochure, attach_fees").order("purpose", { ascending: false }).order("created_at"), supabase.from("message_schedule_steps").select("day_offset, template_id").eq("is_active", true).order("day_offset"), supabase.from("branding_properties").select("brochure_path, fee_structure_path").single()]);
  if (t.error || s.error) throw new Error((t.error ?? s.error)!.message);
  return <MessageSettings templates={t.data} schedule={s.data.map((x) => ({ day: String(x.day_offset), template_id: x.template_id }))} uploaded={{ brochure: !!b.data?.brochure_path, fees: !!b.data?.fee_structure_path }} college={branding.display_name} counselor={profile.name} />;
}
