"use client";
import { useId } from "react";
import type { NoteChanges, VoiceContext } from "@/lib/voice-note";

/** The status, next date and details taken from a spoken note, to check and correct before saving. */
export function NoteCheck({ voice: { now, courses, statuses, today }, changes, onChange }: { voice: VoiceContext; changes: NoteChanges; onChange: (c: NoteChanges) => void }) {
  const set = (patch: NoteChanges) => onChange(Object.fromEntries(Object.entries({ ...changes, ...patch }).filter(([, v]) => v !== undefined)) as NoteChanges);
  const status = statuses.find((s) => s.id === (changes.status_id ?? now.status_id));
  const course = courses.find((c) => c.id === (changes.course_id ?? now.course_id));
  const batch = changes.batch_id ?? (changes.course_id ? "" : now.batch_id);
  const old = { status: statuses.find((s) => s.id === now.status_id)?.name, course: courses.find((c) => c.id === now.course_id)?.name };
  const open = status?.category === "open";
  return (
    <fieldset className="mt-3 rounded-lg border border-line px-3.5 pt-2.5 pb-3.5">
      <legend className="px-1 text-[13px] font-semibold">Also update the lead</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <Item label="Status" was={changes.status_id && old.status}>{(p) => (
          <select {...p} value={status?.id} onChange={(e) => set({ status_id: e.target.value === now.status_id ? undefined : e.target.value, lost_reason: undefined })}>
            {statuses.filter((s) => s.is_active || s.id === now.status_id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>)}</Item>
        {open && <Item label="Next follow-up" was={changes.next_due ? undefined : "Leave empty for the usual date"} plain>{(p) => <input {...p} type="date" min={today} value={changes.next_due ?? ""} onChange={(e) => set({ next_due: e.target.value || undefined })} />}</Item>}
        {status?.category === "lost" && changes.status_id && <Item label="Lost reason">{(p) => <input {...p} required maxLength={500} value={changes.lost_reason ?? ""} onChange={(e) => set({ lost_reason: e.target.value || undefined })} />}</Item>}
        {(changes.course_id || changes.batch_id) && <>
          <Item label="Interested group" was={changes.course_id && old.course}>{(p) => (
            <select {...p} value={course?.id} onChange={(e) => set({ course_id: e.target.value === now.course_id ? undefined : e.target.value, batch_id: undefined })}>
              {courses.filter((c) => c.is_active || c.id === now.course_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>)}</Item>
          <Item label="Batch">{(p) => (
            <select {...p} value={batch} onChange={(e) => set({ batch_id: e.target.value && e.target.value !== (changes.course_id ? "" : now.batch_id) ? e.target.value : undefined })}>
              {(!batch || changes.course_id || !now.batch_id) && <option value="">Not decided</option>}
              {(course?.batches ?? []).filter((b) => b.is_active || b.id === now.batch_id).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>)}</Item>
        </>}
        {changes.school_name !== undefined && <Item label="School" was={now.school_name}>{(p) => <input {...p} maxLength={200} value={changes.school_name} onChange={(e) => set({ school_name: e.target.value })} />}</Item>}
        {changes.city !== undefined && <Item label="City" was={now.city}>{(p) => <input {...p} maxLength={100} value={changes.city} onChange={(e) => set({ city: e.target.value })} />}</Item>}
        {changes.is_high_priority !== undefined && <label className="flex items-center gap-2 self-end py-2"><input type="checkbox" className="check" checked={changes.is_high_priority} onChange={(e) => set({ is_high_priority: e.target.checked })} />High Priority</label>}
      </div>
    </fieldset>
  );
}

function Item({ label, was, plain, children }: { label: string; was?: string; plain?: boolean; children: (p: { id: string; className: string }) => React.ReactNode }) {
  const id = useId();
  return <div><label htmlFor={id} className="mb-1 block text-[13px] font-medium">{label}</label>{children({ id, className: "input" })}{was && <p className="mt-1 text-[12.5px] text-muted">{plain ? was : `Was: ${was}`}</p>}</div>;
}
