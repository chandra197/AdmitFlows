import type { Metadata } from "next";
import Link from "next/link";
import { RecordHeader } from "@/components/record-header";
import { type DailyReport, reportHtml, reportSubject } from "@/lib/daily-report";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "7 PM report" };

export default async function DailyReportPage() {
  const { college } = await requireCollegeAdmin();
  const supabase = await db();
  const [{ data, error }, { data: people }] = await Promise.all([supabase.rpc("build_daily_report", { p_college: college.id }), supabase.from("college_contacts").select("name, email").eq("receives_daily_report", true)]);
  if (error) throw new Error(error.message);
  const report = data as unknown as DailyReport;
  const to = (people ?? []).filter((p) => p.email);
  return (
    <>
      <RecordHeader back="/reports" title="7 PM report" subtitle="How it looks with today's numbers so far" />
      <div className="max-w-3xl p-4 md:p-8">
        <p>{to.length ? <>Goes to {to.map((p) => `${p.name} (${p.email})`).join(", ")}.</> : "Nobody gets this report yet."} <Link href="/settings/college" className="link">Change who gets it</Link></p>
        <p className="mt-2 text-muted">Subject: {reportSubject(report)}</p>
        <iframe title="7 PM report preview" sandbox="" srcDoc={reportHtml(report)} className="card mt-4 h-[760px] w-full" />
      </div>
    </>
  );
}
