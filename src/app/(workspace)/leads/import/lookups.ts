import "server-only";
import type { Lookups } from "@/lib/excel";
import { courseOptions, statusOptions } from "@/lib/options";
import { db } from "@/lib/supabase";

export async function importLookups(): Promise<Omit<Lookups, "existing">> {
  const supabase = await db();
  const [courses, statuses, staff] = await Promise.all([courseOptions(), statusOptions(), supabase.from("professors").select("id, name, emp_id").eq("is_active", true).order("name")]);
  if (staff.error) throw new Error(staff.error.message);
  return { courses, statuses, staff: staff.data };
}

/** Every phone number already on a lead, with the students' names. */
export async function existingPhones(): Promise<Lookups["existing"]> {
  const supabase = await db(), map: Lookups["existing"] = new Map();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("lead_list").select("student, parent_phone").is("deleted_at", null).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const r of data) map.set(r.parent_phone!, [...(map.get(r.parent_phone!) ?? []), r.student!]);
    if (data.length < 1000) return map;
  }
}
