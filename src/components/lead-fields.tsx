"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { findSamePhone } from "@/app/(workspace)/leads/actions";
import { type CourseOption, SOURCES, BOARDS } from "@/lib/leads";
import type { FieldErrors } from "@/lib/onboarding";
import { normalizePhone } from "@/lib/phone";

export type LeadValues = {
  full_name: string; parent_name: string; parent_phone: string; student_phone: string; address: string; city: string; tenth_board: string; school_name: string;
  course_id: string; batch_id: string; source: string; is_high_priority: boolean; consent: boolean;
};
type InputProps = { id: string; className: string; "aria-invalid": boolean; "aria-describedby"?: string };

/** The label sits to the left on a computer and above on a phone. */
export function Row({ label, required, error, children, note }: { label: string; required?: boolean; error?: string; note?: React.ReactNode; children: (p: InputProps) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="mb-3 md:grid md:grid-cols-[minmax(110px,170px)_1fr] md:items-start md:gap-3">
      <label htmlFor={id} className="mb-1 block text-[#33333a] md:mb-0 md:pt-2 md:text-right">{label}{required && <span className="text-[#b3261e]" aria-hidden="true"> *</span>}</label>
      <div className="min-w-0">{children({ id, className: "input", "aria-invalid": !!error, "aria-describedby": error ? `${id}-e` : undefined })}{error && <p id={`${id}-e`} className="mt-1 text-[12.5px] text-danger">{error}</p>}{note}</div>
    </div>
  );
}

export function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return <Row label={label}>{(p) => <input {...p} value={value} readOnly />}</Row>;
}

export function CheckRow({ label, text, checked, onChange }: { label: string; text: React.ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return <div className="mb-3 md:grid md:grid-cols-[minmax(110px,170px)_1fr] md:gap-3"><span className="hidden pt-0.5 text-right text-[#33333a] md:block" aria-hidden="true">{label}</span><label className="flex items-start gap-2 py-0.5"><input type="checkbox" className="check mt-0.5" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span>{text}</span></label></div>;
}

type Props<T extends LeadValues> = { d: T; set: (patch: Partial<LeadValues>) => void; errors: FieldErrors };

export function EnquiryFields<T extends LeadValues>({ d, set, errors, courses }: Props<T> & { courses: CourseOption[] }) {
  const course = courses.find((c) => c.id === d.course_id);
  const batches = (course?.batches ?? []).filter((b) => b.is_active || b.id === d.batch_id);
  return (
    <>
      <Row label="Interested Group" required error={errors.course_id}>{(p) => <select {...p} value={d.course_id} onChange={(e) => set({ course_id: e.target.value, batch_id: "" })}><option value="">Choose a group</option>{courses.filter((c) => c.is_active || c.id === d.course_id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Row>
      <Row label="Batch">{(p) => <select {...p} value={d.batch_id} disabled={!course} onChange={(e) => set({ batch_id: e.target.value })}><option value="">{course ? "Not decided" : "Choose a group first"}</option>{batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}</Row>
      <Row label="Source" required error={errors.source}>{(p) => <select {...p} value={d.source} onChange={(e) => set({ source: e.target.value })}><option value="">Choose a source</option>{[...new Set([...SOURCES, d.source])].filter(Boolean).map((s) => <option key={s}>{s}</option>)}</select>}</Row>
    </>
  );
}

export function PersonFields<T extends LeadValues>({ d, set, errors, leadId, part }: Props<T> & { leadId?: string; part: "names" | "phone" | "rest" }) {
  const [same, setSame] = useState<{ id: string; lead_number: string; student: string }[]>([]);
  const phone = part === "phone" ? normalizePhone(d.parent_phone) : null;
  useEffect(() => {
    if (!phone) return;
    let current = true;
    const timer = setTimeout(() => findSamePhone(phone, leadId).then((r) => { if (current) setSame(r); }).catch(() => {}), 300);
    return () => { current = false; clearTimeout(timer); };
  }, [phone, leadId]);
  const input = (key: "full_name" | "parent_name" | "city" | "school_name", label: string, required = false) => <Row label={label} required={required} error={errors[key]}>{(p) => <input {...p} autoComplete="off" value={d[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Row>;
  if (part === "names") return <>{input("full_name", "Student Name", true)}{input("parent_name", "Parent Name", true)}</>;
  if (part === "phone") return (
    <>
      <Row label="Parent Phone" required error={errors.parent_phone} note={phone && same.length > 0 && (
        <p className="mt-1.5 rounded-md border border-[#ecd296] bg-[#fff6e0] px-2.5 py-2 text-[12.5px] leading-snug text-[#7a4b00]" role="status">This number is already on {same.map((l, i) => <span key={l.id}>{i > 0 && ", "}<Link href={`/leads/${l.id}`} target="_blank" className="font-semibold underline">{l.lead_number}, {l.student}</Link></span>)}. You can still save this lead if they are brothers or sisters.</p>
      )}>{(p) => <input {...p} type="tel" inputMode="tel" autoComplete="off" placeholder="98765 43210" value={d.parent_phone} onChange={(e) => set({ parent_phone: e.target.value })} />}</Row>
      <Row label="Student Phone" error={errors.student_phone}>{(p) => <input {...p} type="tel" inputMode="tel" autoComplete="off" placeholder="Optional" value={d.student_phone} onChange={(e) => set({ student_phone: e.target.value })} />}</Row>
    </>
  );
  return (
    <>
      <Row label="10th Board">{(p) => <select {...p} value={d.tenth_board} onChange={(e) => set({ tenth_board: e.target.value })}><option value="">Not known</option>{[...new Set([...BOARDS, d.tenth_board])].filter(Boolean).map((b) => <option key={b}>{b}</option>)}</select>}</Row>
      {input("school_name", "School Name")}
      <Row label="Address" error={errors.address}>{(p) => <textarea {...p} rows={2} value={d.address} onChange={(e) => set({ address: e.target.value })} />}</Row>
      {input("city", "City")}
    </>
  );
}
