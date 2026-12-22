import type { Metadata } from "next";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { RestoreButton } from "./restore-button";

export const metadata: Metadata = { title: "Deleted leads" };

export default async function DeletedPage() {
  await requireCollegeAdmin();
  const { data, error } = await (await db()).from("lead_list").select("id, lead_number, student, deleted_at").not("deleted_at", "is", null).order("deleted_at", { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  if (!data.length) return <p className="text-muted">No deleted leads. When an admin deletes a lead, it waits here and can be restored.</p>;
  return (
    <ul className="card divide-y divide-[#dedee2]">{data.map((l) => (
      <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><span><Link href={`/leads/${l.id}`} className="link">{l.lead_number}</Link> {l.student}<span className="hint block">Deleted on {formatDate(l.deleted_at!)}</span></span><RestoreButton id={l.id!} number={l.lead_number!} /></li>))}</ul>
  );
}
