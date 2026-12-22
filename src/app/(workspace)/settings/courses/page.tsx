import type { Metadata } from "next";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { CourseList } from "./course-list";

export const metadata: Metadata = { title: "Courses and batches" };

export default async function CoursesPage() {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).from("college_courses").select("id, course_name, is_active, course_batches(id, batch_name, is_active)").order("created_at").order("created_at", { referencedTable: "course_batches" });
  if (error) throw new Error(error.message);
  return <CourseList courses={data} />;
}
