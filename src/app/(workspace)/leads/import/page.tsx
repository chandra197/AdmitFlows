import type { Metadata } from "next";
import { RecordHeader } from "@/components/record-header";
import { formatDateTime } from "@/lib/format";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import leads" };

export default async function ImportPage() {
  const { college } = await requireCollegeAdmin();
  const { data: past } = await (await db()).from("data_transfers").select("id, direction, file_name, row_count, skipped_count, created_at, professors(name)").order("created_at", { ascending: false }).limit(10);
  return (
    <>
      <RecordHeader back="/leads" title="Import leads" subtitle="From an Excel file" />
      <div className="max-w-3xl p-4 md:p-8">
        <ImportForm days={college.follow_up_interval_days} />
        <h2 className="mt-10 mb-3 text-[17px] font-semibold">Recent imports and exports</h2>
        {past?.length ? <ul className="card divide-y divide-line">{past.map((t) => <li key={t.id} className="flex flex-wrap justify-between gap-x-4 px-4 py-3"><span><b className="font-semibold capitalize">{t.direction}</b> · {t.row_count} leads{t.skipped_count > 0 && `, ${t.skipped_count} rows skipped`}<span className="hint block break-all">{t.file_name}</span></span><span className="hint">{t.professors?.name} · {formatDateTime(t.created_at)}</span></li>)}</ul> : <p className="text-muted">None yet.</p>}
      </div>
    </>
  );
}
