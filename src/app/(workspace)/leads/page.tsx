import type { Metadata } from "next";
import Link from "next/link";
import { CallButton, WhatsAppButton } from "@/components/contact-buttons";
import { Icon, PriorityFlag } from "@/components/icons";
import { FilterPanel, FilterSelect, Pager, ScopeToggle, SearchBox } from "@/components/list-tools";
import { formatDate } from "@/lib/format";
import { findLeads, LEAD_COLUMNS, LEAD_FILTERS, leadScope } from "@/lib/lead-query";
import { SOURCES } from "@/lib/leads";
import { one, PAGE_SIZE, pageOf } from "@/lib/list-query";
import { courseOptions, staffOptions, statusOptions } from "@/lib/options";
import { displayPhone } from "@/lib/phone";
import { requireProfile } from "@/lib/session";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const session = await requireProfile();
  const q = await searchParams;
  const page = pageOf(q), scope = leadScope(q, session), admin = session.profile.role === "admin";
  const [query, statuses, courses, staff] = await Promise.all([findLeads(q, session, (page - 1) * PAGE_SIZE, PAGE_SIZE), statusOptions(), courseOptions(), staffOptions()]);
  if (query.error && query.error.code !== "PGRST103") throw new Error(query.error.message);
  const rows = query.data ?? [], total = query.count ?? 0;
  const searching = Object.keys(q).some((k) => !["scope", "page"].includes(k));
  const exportQuery = new URLSearchParams(Object.entries(q).filter(([k]) => k !== "page").map(([k, v]) => [k, one(v)]));
  exportQuery.set("scope", scope);
  const range = one(q.from) && one(q.to) ? (one(q.from) === one(q.to) ? formatDate(one(q.from)) : `${formatDate(one(q.from))} to ${formatDate(one(q.to))}`) : "";
  return (
    <div className="p-4 md:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="h2 mr-1">Leads</h1>
        <FilterPanel names={LEAD_FILTERS.filter((f) => f !== "to")}>
          <FilterSelect name="status_id" label="Status" options={statuses.map((s) => ({ value: s.id, label: s.name }))} />
          <FilterSelect name="assigned" label="Assigned to" options={staff.map((s) => ({ value: s.id, label: s.name }))} />
          <FilterSelect name="course_is" label="Group" options={courses.map((c) => ({ value: c.name, label: c.name }))} />
          <FilterSelect name="source_is" label="Source" options={SOURCES.map((s) => ({ value: s, label: s }))} />
          <FilterSelect name="priority" label="Priority" options={[{ value: "1", label: "High priority" }]} />
        </FilterPanel>
        <SearchBox name="q" label="Search leads" icon className="input pl-10!" />
        <ScopeToggle scope={scope} />
        <div className="flex flex-wrap gap-2 md:ml-auto">
          {admin && <><Link href="/leads/import" className="btn"><Icon name="upload" size={17} />Import</Link><a href={`/leads/export?${exportQuery}`} className="btn" download><Icon name="download" size={17} />Export</a></>}
          <Link href="/leads/new" className="btn btn-primary">+ Enroll Lead</Link>
        </div>
      </div>
      {range && <p className="hint mt-3">Created {range}</p>}

      <div className="card mt-5 hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead><tr>{LEAD_COLUMNS.map(([key, label]) => <th key={key} scope="col" className="th">{label}<span className="mt-2 block"><SearchBox name={key} label={`Search ${label}`} /></span></th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-[#fafafb]">
                <td className="td whitespace-nowrap"><Link href={`/leads/${r.id}`} className="link">{r.lead_number}</Link></td><td className="td">{r.student}{r.is_high_priority && <PriorityFlag />}</td><td className="td">{r.parent}</td>
                <td className="td whitespace-nowrap">{displayPhone(r.parent_phone)}</td><td className="td">{r.course}</td><td className="td">{r.source}</td><td className="td">{r.status}</td><td className="td">{r.assigned_to_name}</td>
                <td className="td whitespace-nowrap">{r.next_follow_up ? formatDate(r.next_follow_up) : "Closed"}</td><td className="td whitespace-nowrap">{formatDate(r.created_at)}</td>
              </tr>))}
            {rows.length === 0 && <tr><td colSpan={LEAD_COLUMNS.length} className="td py-12! text-center text-sm! text-muted">{searching ? "Nothing matches your search." : scope === "mine" ? <>No leads are assigned to you yet. <Link href="/leads?scope=team" className="link">See the whole team&apos;s</Link></> : "No leads yet. Enroll the first one."}</td></tr>}
          </tbody>
        </table>
        <Pager page={page} size={PAGE_SIZE} total={total} />
      </div>
      <p className="hint mt-3 hidden md:block"><PriorityFlag /> &nbsp;High priority, marked by staff</p>

      <div className="md:hidden">
        {rows.map((r) => (
          <article key={r.id} className="mt-3 rounded-[10px] border border-line px-3.5 py-3 text-[13.5px] leading-normal">
            <Link href={`/leads/${r.id}`} className="block">
              <span className="flex items-center justify-between gap-2"><b className="text-[15.5px] font-semibold">{r.student}{r.is_high_priority && <PriorityFlag />}</b><span className="rounded-full bg-tint px-2.5 py-0.5 text-xs font-medium text-brand">{r.status}</span></span>
              <span className="block text-[13px] text-muted">{r.lead_number} · Parent: {r.parent}</span>
              <span className="block text-[13px] text-muted">{r.course} · {r.source} · {r.assigned_to_name}</span>
              {r.next_follow_up && <span className="block text-[13px] text-muted">Next follow-up {formatDate(r.next_follow_up)}</span>}
            </Link>
            <div className="mt-3 grid grid-cols-3 gap-2"><CallButton phone={r.parent_phone!} lead={r.id!} className="btn h-11 px-1!" /><WhatsAppButton phone={r.parent_phone!} className="btn h-11 px-1!" /><Link href={`/leads/${r.id}`} className="btn btn-primary h-11 px-1!">Open</Link></div>
          </article>))}
        {rows.length === 0 && <p className="card mt-3 px-4 py-10 text-center text-muted">{searching ? "Nothing matches your search." : "No leads here yet."}</p>}
        <div className="mt-3 [&>div]:border-0"><Pager page={page} size={PAGE_SIZE} total={total} /></div>
      </div>
    </div>
  );
}
