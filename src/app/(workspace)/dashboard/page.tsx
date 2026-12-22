import type { Metadata } from "next";
import { Cards } from "@/components/cards";
import { PeriodPicker } from "@/components/period-picker";
import { resolvePeriod } from "@/lib/format";
import { one } from "@/lib/list-query";
import { requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { college } = await requireProfile();
  const q = await searchParams;
  const period = resolvePeriod({ period: one(q.period), from: one(q.from), to: one(q.to) }, "today");
  const supabase = await db();
  const [stats, board] = await Promise.all([
    supabase.rpc("dashboard_stats", { p_from: period.from ?? "2000-01-01", p_to: period.to ?? "2100-01-01" }),
    supabase.rpc("leader_board"),
  ]);
  if (stats.error || board.error) throw new Error(stats.error?.message ?? board.error?.message);
  const s = stats.data as Record<string, number>;
  const range = period.from ? `from=${period.from}&to=${period.to}&` : "";
  return (
    <div className="p-4 md:p-8">
      <h1 className="h2">All Time Data</h1>
      <p className="hint mt-1">Admissions {college.admission_year}</p>
      <Cards items={[
        { label: "Total Leads", short: "Total", value: s.total, href: "/leads?scope=team" },
        { label: "High Priority Leads", short: "High Priority", value: s.high, href: "/leads?scope=team&priority=1" },
        { label: "Admitted Students", short: "Admitted", value: s.admitted, href: "/leads?scope=team&category=admitted" },
      ]} />
      <div className="flex items-center"><h2 className="h2"><span className="hidden md:inline">Periodic Data</span><span className="md:hidden">{period.label}</span></h2><PeriodPicker period={period} options={["today", "week", "month"]} /></div>
      <Cards items={[
        { label: "Total Leads", short: "Total", value: s.p_total, href: `/leads?${range}scope=team` },
        { label: "High Priority Leads", short: "High Priority", value: s.p_high, href: `/leads?${range}scope=team&priority=1` },
        { label: "Admitted Students", short: "Admitted", value: s.p_admitted },
      ]} />
      <h2 className="h2">Follow-Up Tracker</h2>
      <Cards items={[
        { label: "Scheduled Follow-ups for Today", short: "Scheduled", value: s.fu_pending + s.fu_done, href: "/dashboard/follow-ups?scope=team" },
        { label: "Completed Follow-ups", short: "Completed", value: s.fu_done, href: "/dashboard/follow-ups?scope=team&show=done" },
        { label: "Target Pending", short: "Pending", value: s.fu_pending, href: "/dashboard/follow-ups?scope=team", note: s.fu_overdue ? `${s.fu_overdue} overdue` : undefined },
      ]} />
      <h2 className="h2">WhatsApp Messages</h2>
      <div className="[&>div]:grid-cols-1 md:[&>div]:grid-cols-3"><Cards items={[{ label: "Messages to Send", value: s.messages_due, href: "/dashboard/messages", note: "Open the list and tap to send" }]} /></div>
      <h2 className="h2">Leader Board</h2>
      <div className="card mt-3.5 overflow-hidden md:mt-5">
        <table className="w-full table-fixed text-[13.5px] md:text-sm">
          <thead><tr>{[["Counselor", "Counselor"], ["Total Leads", "Total"], ["Active Leads", "Active"], ["Converted to Admission", "Converted"]].map(([long, short], i) => (
            <th key={long} scope="col" className={`px-2.5 pt-3.5 pb-3 text-[12.5px] font-semibold md:px-6 md:text-[13.5px] ${i ? "text-right" : "w-[34%] text-left md:w-[38%]"}`}><span className="hidden md:inline">{long}</span><span className="md:hidden">{short}</span></th>))}</tr></thead>
          <tbody>
            {board.data.map((r, i) => <tr key={`${r.name}-${i}`}><th scope="row" className="truncate border-t border-[#dedee2] px-3 py-3 text-left font-semibold md:px-6">{r.name}</th>{[r.total, r.active, r.converted].map((n, j) => <td key={j} className="border-t border-[#dedee2] px-3 py-3 text-right tabular-nums md:px-6">{n}</td>)}</tr>)}
            {board.data.length === 0 && <tr><td colSpan={4} className="border-t border-[#dedee2] px-6 py-6 text-center text-muted">Counselors appear here once they are added in Settings.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="hint mt-2.5">Counts each lead for the person who enrolled it.</p>
    </div>
  );
}
