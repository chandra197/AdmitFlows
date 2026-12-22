"use client";
import { useState, useTransition } from "react";
import { DialogButton, Notice } from "@/components/forms";
import { CheckRow, EnquiryFields, type LeadValues, PersonFields, ReadOnlyRow, Row } from "@/components/lead-fields";
import { RecordHeader } from "@/components/record-header";
import type { CourseOption, StatusOption } from "@/lib/leads";
import { type LeadResult, markLost, reassign, setDeleted, takeOver, updateLead } from "../actions";

type Values = LeadValues & { status_id: string; lost_reason: string; messages_paused: boolean; opted_out: boolean; updated_at: string };
type Props = {
  id: string; role: string; mine: boolean; deleted: boolean; category: string; title: React.ReactNode; number: string; initial: Values; courses: CourseOption[]; statuses: StatusOption[];
  staff: { id: string; name: string }[]; facts: { assignedTo: string; enrolledBy: string; created: string; nextFollowUp: string }; contact: React.ReactNode; banner: React.ReactNode; children: React.ReactNode;
};

export function LeadForm({ id, role, mine, deleted, category, title, number, initial, courses, statuses, staff, facts, contact, banner, children }: Props) {
  const [d, setD] = useState(initial);
  const [loaded, setLoaded] = useState(initial.updated_at);
  const [result, setResult] = useState<LeadResult>({});
  const [busy, start] = useTransition();
  // After a save, or when the lead changed hands, show what the database now holds.
  if (loaded !== initial.updated_at) { setLoaded(initial.updated_at); setD(initial); }
  const set = (patch: Partial<Values>) => setD((old) => ({ ...old, ...patch }));
  const run = (action: () => Promise<LeadResult>, then?: () => void) => start(async () => { const r = await action(); setResult(r ?? {}); if (!r?.error) then?.(); });
  const errors = result.errors ?? {}, admin = role === "admin";
  const lost = statuses.find((s) => s.category === "lost" && s.is_active);
  const choosingLost = statuses.find((s) => s.id === d.status_id)?.category === "lost";
  const changed = JSON.stringify(d) !== JSON.stringify(initial);

  if (deleted) return (
    <>
      <RecordHeader back="/leads" title={title} subtitle={number}><button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => setDeleted(id, false))}>Restore</button></RecordHeader>
      <div className="px-4 pt-5 md:px-8"><Notice kind="warn">This lead is deleted. Only admins can see it. Restore it to work on it again.</Notice>{result.error && <Notice kind="error" className="mt-3">{result.error}</Notice>}</div>
      <div className="mt-6">{children}</div>
    </>
  );
  return (
    <>
      <RecordHeader back="/leads" title={title} subtitle={number}>
        <button type="button" className={`btn ${changed ? "btn-primary" : ""}`} disabled={busy || !changed} onClick={() => run(() => updateLead(id, d))}>{busy ? "Saving..." : "Update"}</button>
        {admin ? (
          <DialogButton label="Reassign" title="Reassign this lead">{(close) => <ReassignForm staff={staff} from={facts.assignedTo} busy={busy} onSave={(to) => { close(); run(() => reassign(id, to)); }} />}</DialogButton>
        ) : !mine && <DialogButton label="Take over" title="Take over this lead?">{(close) => <><p className="leading-relaxed">This lead and its pending follow-up move from {facts.assignedTo} to you.</p><div className="mt-5 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => { close(); run(() => takeOver(id)); }}>Take over</button></div></>}</DialogButton>}
        {category === "open" && lost && <DialogButton label="Mark as Lost" title="Mark this lead as lost">{(close) => <LostForm onSave={(reason) => { close(); run(() => markLost(id, lost.id, reason)); }} />}</DialogButton>}
        {admin && <DialogButton label="Delete" className="btn btn-danger" title="Delete this lead?">{(close) => <><p className="leading-relaxed">The lead leaves every list and report. An admin can restore it from Settings.</p><div className="mt-5 flex justify-end"><button type="button" className="btn btn-danger" onClick={() => { close(); run(() => setDeleted(id, true)); }}>Delete</button></div></>}</DialogButton>}
      </RecordHeader>
      <div className="max-w-6xl p-4 md:px-8 md:py-6">
        {banner}
        {result.error && <Notice kind="error" className="mb-4">{result.error}</Notice>}
        {result.ok && !changed && <Notice kind="success" className="mb-4">{result.ok}</Notice>}
        <div className="mb-5 flex gap-2.5">{contact}</div>
        <div className="grid gap-x-10 lg:grid-cols-2">
          <div>
            <div className="hidden md:block"><ReadOnlyRow label="Lead Id" value={number} /></div>
            <PersonFields part="names" d={d} set={set} errors={errors} />
            <EnquiryFields d={d} set={set} errors={errors} courses={courses} />
            <Row label="Status" error={errors.status_id}>{(p) => <select {...p} value={d.status_id} onChange={(e) => set({ status_id: e.target.value } as Partial<Values>)}>{statuses.filter((s) => s.is_active || s.id === initial.status_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}</Row>
            {choosingLost && <Row label="Lost Reason" required error={errors.lost_reason}>{(p) => <input {...p} maxLength={500} value={d.lost_reason} onChange={(e) => set({ lost_reason: e.target.value } as Partial<Values>)} />}</Row>}
            <ReadOnlyRow label="Assigned To" value={facts.assignedTo} />
            <CheckRow label="Priority" text="High Priority" checked={d.is_high_priority} onChange={(v) => set({ is_high_priority: v })} />
          </div>
          <div>
            <PersonFields part="phone" d={d} set={set} errors={errors} leadId={id} />
            <PersonFields part="rest" d={d} set={set} errors={errors} />
            <ReadOnlyRow label="Enrolled By" value={facts.enrolledBy} /><ReadOnlyRow label="Created" value={facts.created} /><ReadOnlyRow label="Next Follow Up" value={facts.nextFollowUp} />
            <CheckRow label="WhatsApp" text="Parent agreed to WhatsApp messages" checked={d.consent} onChange={(v) => set({ consent: v })} />
            {d.consent && <><CheckRow label="" text="Pause timed messages (the parent has replied)" checked={d.messages_paused} onChange={(v) => set({ messages_paused: v } as Partial<Values>)} />
              <CheckRow label="" text="Parent asked to stop all messages" checked={d.opted_out} onChange={(v) => set({ opted_out: v } as Partial<Values>)} /></>}
          </div>
        </div>
      </div>
      {children}
    </>
  );
}

function ReassignForm({ staff, from, busy, onSave }: { staff: { id: string; name: string }[]; from: string; busy: boolean; onSave: (id: string) => void }) {
  const [to, setTo] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (to) onSave(to); }}>
      <p className="mb-3">Now with {from}. The pending follow-up moves too.</p>
      <label><span className="label">Assign to</span><select className="input" required value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a staff member</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <div className="mt-5 flex justify-end"><button className="btn btn-primary" disabled={busy || !to}>Reassign</button></div>
    </form>
  );
}

function LostForm({ onSave }: { onSave: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (reason.trim()) onSave(reason); }}>
      <label><span className="label">Why was it lost?</span><input className="input" list="lost-reasons" required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Choose or type a reason" /></label>
      <datalist id="lost-reasons">{["Fees too high", "Joined another college", "Too far from home", "Chose another course", "Not reachable", "Wrong number"].map((r) => <option key={r} value={r} />)}</datalist>
      <p className="hint mt-2">Follow-ups and messages stop. You can reopen the lead by changing its status.</p>
      <div className="mt-5 flex justify-end"><button className="btn btn-primary" disabled={!reason.trim()}>Mark as Lost</button></div>
    </form>
  );
}
