import type { Metadata } from "next";
import { displayPhone } from "@/lib/phone";
import { fileUrl, requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { StaffList } from "./staff-list";

export const metadata: Metadata = { title: "Staff & PINs" };

export default async function StaffPage() {
  const { profile } = await requireCollegeAdmin();
  const supabase = await db();
  const { data, error } = await supabase.from("professors").select("*").order("is_active", { ascending: false }).order("name");
  if (error) throw new Error(error.message);
  const open = await Promise.all(data.map((p) => supabase.from("leads").select("id", { count: "exact", head: true }).eq("assigned_to", p.id).is("closed_at", null).is("deleted_at", null)));
  return <StaffList me={profile.id} manages={profile.is_primary_contact} staff={data.map((p, i) => ({ id: p.id, name: p.name, role: p.role, primary: p.is_primary_contact, emp_id: p.emp_id ?? "", phone: displayPhone(p.phone), email: p.email ?? "", photo_path: p.photo_path, photoUrl: fileUrl(p.photo_path), active: p.is_active, open: open[i].count ?? 0 }))} />;
}
