import "server-only";
import type { CourseOption, StatusOption } from "./leads";
import { db } from "./supabase";

export async function courseOptions(): Promise<CourseOption[]> {
  const { data, error } = await (await db()).from("college_courses").select("id, course_name, is_active, course_batches(id, batch_name, is_active)").order("created_at").order("created_at", { referencedTable: "course_batches" });
  if (error) throw new Error(error.message);
  return data.map((c) => ({ id: c.id, name: c.course_name, is_active: c.is_active, batches: c.course_batches.map((b) => ({ id: b.id, name: b.batch_name, is_active: b.is_active })) }));
}

export async function statusOptions(): Promise<StatusOption[]> {
  const { data, error } = await (await db()).from("admission_statuses").select("id, name, category, is_active").order("sort_order");
  if (error) throw new Error(error.message);
  return data;
}

export async function staffOptions(): Promise<{ id: string; name: string; role: string; is_active: boolean }[]> {
  const { data, error } = await (await db()).from("professors").select("id, name, role, is_active").order("name");
  if (error) throw new Error(error.message);
  return data;
}
