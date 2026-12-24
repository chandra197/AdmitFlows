import type { Metadata } from "next";
import Link from "next/link";
import { Cards } from "@/components/cards";
import { CallButton, WhatsAppButton } from "@/components/contact-buttons";
import { PriorityFlag } from "@/components/icons";
import { FilterPanel, FilterSelect, Pager, ScopeToggle, SearchBox } from "@/components/list-tools";
import { StatusDot } from "@/components/status-dot";
import { formatDate, todayIST } from "@/lib/format";
import { contains, one, PAGE_SIZE, pageOf, phoneDigits, searchAnywhere } from "@/lib/list-query";
import { displayPhone } from "@/lib/phone";
import { requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";

export const metadata: Metadata = { title: "Follow-ups" };

const columns = [
  ["follow_up_number", "Follow Up Id"], ["lead_number", "Lead Id"], ["student", "Student"], ["parent", "Parent"], ["parent_phone", "Phone Number"], ["type", "Type"],
  ["assigned_to_name", "Assigned To"], ["action_status", "Action Status"], ["notes", "Notes"], ["due_text", "Due Date"], ["updated_text", "Updated"],
] as const;
const views = [["", "To do"], ["upcoming", "Upcoming"], ["done", "Completed today"], ["all", "All"]] as const;

export default async function FollowUpsPage({ searchParams }: PageProps<"/dashboard/follow-ups">) {
  const { profile, college } = await requireProfile();
  const q = await searchParams;
  const scope = one(q.scope) === "team" || (one(q.scope) !== "mine" && profile.role !== "counselor") ? "team" : "mine";
  const show = views.some(([v]) => v === one(q.show)) ? one(q.show) : "";
  const page = pageOf(q);
  const supabase = await db();
  const today = todayIST();
  let query = supabase.from("follow_up_list").select("*", { count: "exact" }).eq("admission_year", college.admission_year);
  if (show === "") query = query.in("action_status", ["pending", "overdue"]).lte("due_on", today);
  if (show === "upcoming") query = query.eq("action_status", "pending").gt("due_on", today);
  if (show === "done") query = query.eq("action_status", "completed").gte("completed_at", `${today}T00:00:00+05:30`);
  if (scope === "mine") query = query.eq("assigned_to", profile.id);
  for (const [column] of columns) {
    const text = one(q[column]);
    if (text) query = query.ilike(column, contains(column === "parent_phone" ? phoneDigits(text) || text : text));
  }
  if (one(q.type_is)) query = query.eq("type", one(q.type_is));
  if (one(q.priority)) query = query.eq("is_high_priority", true);
  if (one(q.q)) query = query.or(searchAnywhere(one(q.q), ["follow_up_number", "lead_number", "student", "parent", "assigned_to_name", "notes"]));
  const from = (page - 1) * PAGE_SIZE;
  const ordered = show === "done" || show === "all" ? query.order("updated_at", { ascending: false }) : query.order("due_on").order("is_high_priority", { ascending: false });
  const [list, counts] = await Promise.all([
    ordered.order("follow_up_number").range(from, from + PAGE_SIZE - 1),
    supabase.rpc("follow_up_counts", scope === "mine" ? { p_professor: profile.id } : {}),
  ]);
  if (list.error && list.error.code !== "PGRST103") throw new Error(list.error.message);
  const rows = list.data ?? [];
  const c = counts.data as { pending: number; done: number };
  const viewLink = (v: string) => `/dashboard/follow-ups?${new URLSearchParams({ scope, ...(v && { show: v }) })}`;
  const empty = Object.keys(q).some((k) => !["scope", "show", "page"].includes(k)) ? "Nothing matches your search." : show === "" ? "No calls left for today." : "Nothing here yet.";

  return (
    <div className="p-4 md:p-8">
      <h1 className="h2">Follow-Up Tracker</h1>
      <Cards items={[
        { label: "Scheduled Follow-ups for Today", short: "Scheduled", value: c.pending + c.done },
        { label: "Completed Follow-ups", short: "Completed", value: c.done }, { label: "Target Pending", short: "Pending", value: c.pending },
      ]} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <h2 className="h2 mr-1">Follow Ups</h2>
        <FilterPanel names={["type_is", "priority"]}>
          <FilterSelect name="type_is" label="Type" options={[{ value: "scheduled", label: "Scheduled" }, { value: "unscheduled", label: "Unscheduled" }]} />
          <FilterSelect name="priority" label="Priority" options={[{ value: "1", label: "High priority" }]} />
        </FilterPanel>
        <SearchBox name="q" label="Search follow-ups" icon className="input pl-10!" />
        <div className="md:ml-auto"><ScopeToggle scope={scope} /></div>
      </div>
      <nav aria-label="Show" className="mt-4 flex gap-1 overflow-x-auto text-[13px] font-medium">
        {views.map(([v, label]) => <Link key={v} href={viewLink(v)} aria-current={show === v ? "page" : undefined} className={`rounded-full px-3.5 py-2 whitespace-nowrap ${show === v ? "bg-tint text-brand" : "text-muted hover:bg-neutral-100"}`}>{label}</Link>)}
      </nav>

      <div className="card mt-3 hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead><tr>{columns.map(([key, label]) => <th key={key} scope="col" className="th">{label}<span className="mt-2 block"><SearchBox name={key} label={`Search ${label}`} /></span></th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="hover:bg-[#fafafb]">
              <td className="td whitespace-nowrap"><Link href={`/follow-ups/${r.id}`} className="link">{r.follow_up_number}</Link></td>
              <td className="td whitespace-nowrap"><Link href={`/leads/${r.lead_id}`} className="link">{r.lead_number}</Link></td>
              <td className="td">{r.student}{r.is_high_priority && <PriorityFlag />}</td><td className="td">{r.parent}</td><td className="td whitespace-nowrap">{displayPhone(r.parent_phone)}</td>
              <td className="td capitalize">{r.type}</td><td className="td">{r.assigned_to_name}</td><td className="td"><StatusDot status={r.action_status!} /></td>
              <td className="td"><span className="line-clamp-2 min-w-36">{r.notes}</span></td><td className="td whitespace-nowrap">{r.type === "unscheduled" ? "Not scheduled" : formatDate(r.due_on)}</td><td className="td whitespace-nowrap">{r.updated_text}</td>
            </tr>))}
            {rows.length === 0 && <tr><td colSpan={columns.length} className="td py-10! text-center text-sm! text-muted">{empty}</td></tr>}
          </tbody>
        </table>
        <Pager page={page} size={PAGE_SIZE} total={list.count ?? 0} />
      </div>

      <div className="md:hidden">
        {rows.map((r) => (
          <article key={r.id} className="mt-3 rounded-[10px] border border-line px-3.5 py-3 text-[13.5px] leading-normal">
            <div className="flex items-center justify-between gap-2"><Link href={`/leads/${r.lead_id}`} className="text-[15.5px] font-semibold">{r.student}{r.is_high_priority && <PriorityFlag />}</Link><StatusDot status={r.action_status!} /></div>
            <div className="text-[13px] text-muted">{r.lead_number} · Parent: {r.parent}</div>
            {r.notes && <p className="mt-1.5 line-clamp-3">{r.notes}</p>}
            <div className="text-[13px] text-muted">{r.type === "unscheduled" ? "Unscheduled" : `Due ${formatDate(r.due_on)}`} · {r.assigned_to_name}</div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <CallButton phone={r.parent_phone!} lead={r.lead_id!} followUp={["pending", "overdue"].includes(r.action_status!) ? r.id! : undefined} className="btn h-11 px-1!" /><WhatsAppButton phone={r.parent_phone!} className="btn h-11 px-1!" />
              <Link href={`/follow-ups/${r.id}`} className="btn btn-primary h-11 px-1!">{["pending", "overdue"].includes(r.action_status!) ? "Log Note" : "Details"}</Link>
            </div>
          </article>))}
        {rows.length === 0 && <p className="card mt-3 px-4 py-10 text-center text-muted">{empty}</p>}
        <div className="mt-3 [&>div]:border-0"><Pager page={page} size={PAGE_SIZE} total={list.count ?? 0} /></div>
      </div>
    </div>
  );
}
