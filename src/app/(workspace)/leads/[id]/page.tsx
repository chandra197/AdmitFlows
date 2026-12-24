import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CallButton, WhatsAppButton } from "@/components/contact-buttons";
import { Notice } from "@/components/forms";
import { PriorityFlag } from "@/components/icons";
import { LogForm } from "@/components/log-form";
import { SendMessage } from "@/components/send-message";
import { env } from "@/lib/env";
import { formatDate, formatDateTime, roleLabel, todayIST } from "@/lib/format";
import { timeline } from "@/lib/timeline";
import { one } from "@/lib/list-query";
import { dueMessages } from "@/lib/message-text";
import { courseOptions, staffOptions, statusOptions } from "@/lib/options";
import { displayPhone } from "@/lib/phone";
import { requireProfile } from "@/lib/session";
import { db } from "@/lib/supabase";
import { LeadForm } from "./lead-form";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params, searchParams }: PageProps<"/leads/[id]">) {
  const { profile, college } = await requireProfile();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await db();
  const [{ data: list }, { data: lead }] = await Promise.all([
    supabase.from("lead_list").select("*").eq("id", id).maybeSingle(),
    supabase.from("leads").select("course_id, batch_id, updated_at, messages_paused_at").eq("id", id).maybeSingle(),
  ]);
  if (!list || !lead) notFound();
  const [courses, statuses, staff, messages, activities] = await Promise.all([courseOptions(), statusOptions(), staffOptions(), dueMessages({ lead: id }), timeline(id, list)]);
  const interval = college.follow_up_interval_days, dueNow = !!list.next_follow_up && list.next_follow_up <= todayIST();
  const hint = list.category !== "open" ? "This lead is closed, so no follow-up is scheduled." : dueNow
    ? `This completes the follow-up due ${formatDate(list.next_follow_up)}. The next one is set for ${interval} days from today.`
    : `Saved as unscheduled. The next scheduled follow-up moves to ${interval} days from today.`;
  return (
    <LeadForm key={id} id={id} role={profile.role} mine={list.assigned_to === profile.id} deleted={!!list.deleted_at} category={list.category!}
      title={<>Lead: {list.student}{list.is_high_priority && <PriorityFlag />}</>} number={list.lead_number!} courses={courses} statuses={statuses}
      staff={staff.filter((s) => s.is_active && s.id !== list.assigned_to).map((s) => ({ id: s.id, name: `${s.name} (${roleLabel[s.role]})` }))}
      facts={{ assignedTo: list.assigned_to_name!, enrolledBy: list.enrolled_by_name!, created: formatDateTime(list.created_at), nextFollowUp: list.next_follow_up ? formatDate(list.next_follow_up) : "None" }}
      initial={{
        full_name: list.student!, parent_name: list.parent!, parent_phone: displayPhone(list.parent_phone), student_phone: displayPhone(list.student_phone), address: list.address ?? "", city: list.city ?? "",
        tenth_board: list.tenth_board ?? "", school_name: list.school_name ?? "", course_id: lead.course_id, batch_id: lead.batch_id ?? "", source: list.source!, is_high_priority: list.is_high_priority!, consent: !!list.whatsapp_consent_at,
        status_id: list.status_id!, lost_reason: list.lost_reason ?? "", messages_paused: !!lead.messages_paused_at, opted_out: !!list.whatsapp_opted_out_at, updated_at: lead.updated_at,
      }}
      contact={<><CallButton phone={list.parent_phone!} lead={id} className="btn h-11 flex-1 md:h-auto md:flex-none" /><WhatsAppButton phone={list.parent_phone!} className="btn h-11 flex-1 md:h-auto md:flex-none" /><a href="#follow-ups" className="btn btn-primary h-11 flex-1 md:hidden">Follow Up</a></>}
      banner={<>
        {one((await searchParams).saved) && <Notice kind="success" className="mb-4">{list.lead_number} is saved. The first follow-up is on {formatDate(list.next_follow_up)}. <Link href="/leads/new" className="font-semibold underline">Enroll another lead</Link></Notice>}
        {messages.map((m) => <section key={m.id} className="card mb-4 p-4" aria-label="WhatsApp message to send"><h2 className="mb-2.5 font-semibold">WhatsApp message ready: {m.name}</h2><SendMessage id={m.id} phone={m.phone} parent={m.lead.parent} text={m.text} files={m.files} /></section>)}
      </>}>
      <section id="follow-ups" className="scroll-mt-20 border-t border-[#d9d9de] px-4 py-6 md:px-8">
        <div className="max-w-6xl">
          <h2 className="mb-4 text-[17px] font-semibold">Follow Ups</h2>
          {!list.deleted_at && <div className="md:grid md:grid-cols-[minmax(110px,170px)_1fr] md:gap-3"><span className="mb-1.5 block md:pt-2 md:text-right">New Follow Up</span><LogForm leadId={id} hint={hint} voice={env.sarvamKey ? { today: todayIST(), courses, statuses, now: { status_id: list.status_id!, course_id: lead.course_id, batch_id: lead.batch_id ?? "", is_high_priority: list.is_high_priority!, school_name: list.school_name ?? "", city: list.city ?? "" } } : undefined} button="Add Follow Up" /></div>}
          <div className="mt-7 md:grid md:grid-cols-[minmax(110px,170px)_1fr] md:gap-3">
            <h3 className="mb-2 md:pt-2 md:text-right">Activities: {activities.length}</h3>
            <ol className="min-w-0 space-y-2.5">{activities.map((a) => (
              <li key={a.key} className="card px-4 py-3 text-[13.5px] leading-relaxed">
                <div className="mb-1 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted"><b className="font-semibold text-ink">{a.who}</b><span>{a.what} &nbsp;•&nbsp; {formatDateTime(a.at)}</span></div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 md:grid-cols-[104px_1fr]">{a.details.map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold md:text-right">{k}:</dt><dd className="min-w-0 break-words whitespace-pre-wrap">{v}</dd></div>)}</dl>
              </li>))}</ol>
          </div>
        </div>
      </section>
    </LeadForm>
  );
}
