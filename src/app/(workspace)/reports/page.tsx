import type { Metadata } from "next";
import Link from "next/link";
import { Cards } from "@/components/cards";
import { PeriodPicker } from "@/components/period-picker";
import { formatNumber, resolvePeriod } from "@/lib/format";
import { one } from "@/lib/list-query";
import { requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Reports" };

type Count = { name: string; count: number; admitted?: number };
type Activity = { name: string; enrolled: number; completed: number; calls: number; missed: number; overdue: number; messages: number };
type Stats = { total: number; admitted: number; completed: number; missed: number; funnel: Count[]; sources: Count[]; activity: Activity[] };
const percent = (n: number, of: number, digits = 0) => (of ? `${((n / of) * 100).toFixed(digits)}%` : "0%");

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const { college, profile } = await requireProfile();
  const q = await searchParams;
  const period = resolvePeriod({ period: one(q.period), from: one(q.from), to: one(q.to) }, "season");
  const { data, error } = await (await db()).rpc("report_stats", period.from ? { p_from: period.from, p_to: period.to! } : {});
  if (error) throw new Error(error.message);
  const s = data as unknown as Stats;
  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap items-center gap-3"><h1 className="h2">Performance Analytics</h1><PeriodPicker period={period} options={["today", "week", "month", "season"]} /></div>
      <p className="hint mt-1">Admissions {college.admission_year}, {period.label.toLowerCase() === "all time" ? "all time" : `leads created ${period.key === "custom" ? period.label : period.label.toLowerCase()}`}</p>
      <Cards items={[
        { label: "Conversion Rate", short: "Conversion", value: percent(s.admitted, s.total, 1), note: `${formatNumber(s.admitted)} of ${formatNumber(s.total)} leads` },
        { label: "Completed Follow-ups", short: "Completed", value: s.completed }, { label: "Missed Follow-ups", short: "Missed", value: s.missed },
      ]} />
      <h2 className="h2">Funnel Channel</h2>
      <div className="mt-3.5 mb-8 grid gap-5 md:mt-5 xl:grid-cols-2">
        <Bars title="Leads that reached each stage" rows={s.funnel} max={s.total} total={s.total} empty="No leads in this period." />
        <Bars title="Leads by source" rows={s.sources} max={Math.max(1, ...s.sources.map((x) => x.count))} total={s.total} showAdmitted empty="No leads in this period." />
      </div>
      <h2 className="h2">Counselor Activity</h2>
      <div className="card mt-3.5 overflow-x-auto md:mt-5">
        <table className="w-full min-w-[640px] text-[13.5px]">
          <thead><tr>{["Staff member", "Leads enrolled", "Follow-ups done", "By phone call", "Messages sent", "Missed", "Overdue now"].map((h, i) => <th key={h} scope="col" className={`px-4 pt-3.5 pb-3 text-[12.5px] font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
          <tbody>{s.activity.map((a, i) => <tr key={i}><th scope="row" className="border-t border-[#dedee2] px-4 py-3 text-left font-semibold">{a.name}</th>{[a.enrolled, a.completed, a.calls, a.messages, a.missed, a.overdue].map((n, j) => <td key={j} className={`border-t border-[#dedee2] px-4 py-3 text-right tabular-nums ${j > 3 && n > 0 ? "font-semibold text-danger" : ""}`}>{n}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {profile.role === "admin" && <p className="mt-6"><Link href="/reports/daily" className="link">Preview today&apos;s 7 PM report</Link></p>}
    </div>
  );
}

function Bars({ title, rows, max, total, showAdmitted, empty }: { title: string; rows: Count[]; max: number; total: number; showAdmitted?: boolean; empty: string }) {
  return (
    <section className="card p-4 md:px-5 md:py-5">
      <h3 className="mb-3.5 text-[15px] font-semibold">{title}</h3>
      {total === 0 ? <p className="text-muted">{empty}</p> : <ul>{rows.map((r) => (
        <li key={r.name} className="grid min-h-9 grid-cols-[112px_1fr_auto] items-center gap-2.5 text-[13.5px] md:grid-cols-[168px_1fr_auto]">
          <span>{r.name}</span>
          <span className="block" aria-hidden="true"><span className="block h-4 rounded-r bg-brand" style={{ width: `${Math.max(r.count ? 1 : 0, (r.count / Math.max(max, 1)) * 100)}%` }} /></span>
          <span className="min-w-[76px] text-right tabular-nums">{formatNumber(r.count)} <small className="text-xs text-[#66666e]">{showAdmitted ? `${r.admitted} admitted` : percent(r.count, total)}</small></span>
        </li>))}</ul>}
    </section>
  );
}
