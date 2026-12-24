import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CallButton, WhatsAppButton } from "@/components/contact-buttons";
import { PriorityFlag } from "@/components/icons";
import { LogForm } from "@/components/log-form";
import { RecordHeader } from "@/components/record-header";
import { StatusDot } from "@/components/status-dot";
import { env } from "@/lib/env";
import { formatDate, formatDateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";
import { voiceContext } from "@/lib/voice-context";

export const metadata: Metadata = { title: "Follow-up" };
const channel: Record<string, string> = { call: "Call", whatsapp: "WhatsApp", in_person: "In person" };

export default async function FollowUpPage({ params }: PageProps<"/follow-ups/[id]">) {
  const { college } = await requireProfile();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await db();
  const { data: f } = await supabase.from("follow_up_list").select("*").eq("id", id).maybeSingle();
  if (!f) notFound();
  const [{ data: lead }, { data: past }, { data: own }] = await Promise.all([
    supabase.from("lead_list").select("*").eq("id", f.lead_id!).single(),
    supabase.from("follow_ups").select("id, follow_up_number, notes, channel, completed_at, professors!follow_ups_college_id_completed_by_fkey(name)").eq("lead_id", f.lead_id!).eq("status", "completed").order("completed_at", { ascending: false }).limit(10),
    supabase.from("follow_ups").select("notes, channel, completed_at, professors!follow_ups_college_id_completed_by_fkey(name)").eq("id", id).single(),
  ]);
  if (!lead) notFound();
  const spoken = env.sarvamKey ? await voiceContext(f.lead_id!) : null;
  const open = f.action_status === "pending" || f.action_status === "overdue";
  const facts: [string, React.ReactNode][] = [
    ["Status", <StatusDot key="s" status={f.action_status!} />], ["Due Date", f.type === "unscheduled" ? "Not scheduled" : formatDate(f.due_on)], ["Assigned To", f.assigned_to_name],
    ["Lead", <Link key="l" href={`/leads/${lead.id}`} className="link">{lead.lead_number}</Link>], ["Lead Status", lead.status], ["Parent", lead.parent], ["Interested Group", [lead.course, lead.batch].filter(Boolean).join(", ")], ["School", lead.school_name ?? "Not given"],
  ];
  return (
    <div>
      <RecordHeader back="/dashboard/follow-ups" title={<>Follow-up: {f.student}{f.is_high_priority && <PriorityFlag />}</>} subtitle={f.follow_up_number!} />
      <div className="grid max-w-5xl gap-7 p-4 md:grid-cols-[1fr_300px] md:p-8">
        <div className="min-w-0">
          <section className="card p-4 md:p-5" aria-label="Contact">
            <p className="hint">Parent phone</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{displayPhone(f.parent_phone)}</p>
            <div className="mt-3.5 flex gap-2.5"><CallButton phone={f.parent_phone!} lead={f.lead_id!} followUp={open ? id : undefined} className="btn btn-primary h-11 flex-1 md:flex-none" /><WhatsAppButton phone={f.parent_phone!} className="btn h-11 flex-1 md:flex-none" /></div>
          </section>
          <h2 className="mt-7 mb-3 text-[17px] font-semibold">{open ? "Log this follow-up" : "What was logged"}</h2>
          {open ? <LogForm leadId={f.lead_id!} followUpId={id} voice={spoken?.voice} button="Complete Follow Up" hint={`Completing this sets the next follow-up for ${college.follow_up_interval_days} days from today.`} />
            : f.action_status === "missed" ? <p className="text-muted">Nobody logged this follow-up in time. A new one was created for the same lead.</p>
            : <div className="card p-4"><p className="whitespace-pre-wrap">{own?.notes}</p><p className="hint mt-2">{own?.professors?.name} · {own?.channel && `${channel[own.channel]} · `}{formatDateTime(own?.completed_at)}</p></div>}
          <h2 className="mt-8 mb-3 text-[17px] font-semibold">Earlier follow-ups</h2>
          {(past ?? []).filter((p) => p.id !== id).map((p) => <div key={p.id} className="card mb-2.5 px-4 py-3"><p className="hint">{p.professors?.name} · {p.channel && `${channel[p.channel]} · `}{formatDateTime(p.completed_at)}</p><p className="mt-1 whitespace-pre-wrap">{p.notes}</p></div>)}
          {!past?.some((p) => p.id !== id) && <p className="text-muted">{lead.first_note ? `First note: ${lead.first_note}` : "None yet. This is the first call."}</p>}
        </div>
        <dl className="order-first grid h-fit grid-cols-[118px_1fr] gap-x-2.5 gap-y-2.5 md:order-none">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    </div>
  );
}
