"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Notice } from "@/components/forms";
import { CheckRow, EnquiryFields, type LeadValues, PersonFields, ReadOnlyRow, Row } from "@/components/lead-fields";
import { RecordHeader } from "@/components/record-header";
import { addText, SpeakNote, useSpokenNote } from "@/components/speak-note";
import type { CourseOption } from "@/lib/leads";
import { enrollLead, type LeadResult } from "../actions";

const blank: LeadValues & { first_note: string } = { full_name: "", parent_name: "", parent_phone: "", student_phone: "", address: "", city: "", tenth_board: "", school_name: "", course_id: "", batch_id: "", source: "", is_high_priority: false, consent: false, first_note: "" };

export function EnrollForm({ canSpeak, courses, college, me, status, firstFollowUp }: { canSpeak: boolean; courses: CourseOption[]; college: string; me: string; status: string; firstFollowUp: string }) {
  const [d, setD] = useState(blank);
  const [result, setResult] = useState<LeadResult>({});
  const [busy, start] = useTransition();
  const set = (patch: Partial<typeof blank>) => setD((old) => ({ ...old, ...patch }));
  const spoken = useSpokenNote([d.full_name, d.parent_name], (text) => setD((old) => ({ ...old, first_note: addText(old.first_note, text, 2000) })));
  const errors = result.errors ?? {};
  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await enrollLead(d);
      setResult(r ?? {});
      if (r?.errors) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    });
  }
  return (
    <form onSubmit={save} noValidate>
      <RecordHeader back="/leads" title="Enroll Lead" subtitle="New student enquiry"><Link href="/leads" className="btn">Cancel</Link><button className="btn btn-primary" disabled={busy || spoken.busy}>{busy ? "Saving..." : "Save Lead"}</button></RecordHeader>
      <div className="max-w-6xl p-4 md:px-8 md:py-7">
        {result.error && <Notice kind="error" className="mb-5">{result.error}</Notice>}
        <div className="grid gap-x-10 lg:grid-cols-2">
          <div className="order-2 lg:order-1">
            <EnquiryFields d={d} set={set} errors={errors} courses={courses} />
            <CheckRow label="Priority" text="High Priority" checked={d.is_high_priority} onChange={(v) => set({ is_high_priority: v })} />
            <CheckRow label="WhatsApp" checked={d.consent} onChange={(v) => set({ consent: v })} text={<>The parent agreed to get WhatsApp messages from {college}</>} />
            <div className="hidden md:block"><ReadOnlyRow label="Lead Id" value="Assigned on save" /><ReadOnlyRow label="College" value={college} /><ReadOnlyRow label="Assigned To" value={me} /><ReadOnlyRow label="Status" value={status} /></div>
          </div>
          <div className="order-1 lg:order-2"><PersonFields part="names" d={d} set={set} errors={errors} /><PersonFields part="phone" d={d} set={set} errors={errors} /><PersonFields part="rest" d={d} set={set} errors={errors} /></div>
        </div>
        <div className="mt-3 border-t border-[#d9d9de] pt-5"><Row label="First Note" error={errors.first_note}>{(p) => <>{canSpeak && <SpeakNote note={spoken} disabled={busy} />}<textarea {...p} rows={spoken.spoken ? 5 : 3} maxLength={2000} disabled={spoken.writing} placeholder="Enter anything the parent or student told you..." value={d.first_note} onChange={(e) => set({ first_note: e.target.value })} /></>}</Row></div>
        <Notice className="mt-3">{d.consent ? "When you save, the welcome message is ready for you to send on WhatsApp" : "Tick the WhatsApp box if the parent agreed, and the welcome message will be ready to send"}. The first follow-up is set for {firstFollowUp}.</Notice>
        <button className="btn btn-primary mt-5 h-12 w-full text-base md:hidden" disabled={busy || spoken.busy}>{busy ? "Saving..." : "Save Lead"}</button>
      </div>
    </form>
  );
}
