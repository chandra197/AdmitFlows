import type { Metadata } from "next";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { StatusList } from "./status-list";

export const metadata: Metadata = { title: "Admission statuses" };

export default async function StatusesPage() {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).from("admission_statuses").select("id, name, category, is_active").order("sort_order").order("name");
  if (error) throw new Error(error.message);
  return <StatusList statuses={data} />;
}
