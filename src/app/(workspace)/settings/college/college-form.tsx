"use client";
import { useState } from "react";
import { Field } from "@/components/field";
import { Notice } from "@/components/forms";
import { saveCollege } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Contact = { name: string; designation: string; phone: string; email: string; receives_daily_report: boolean };
type Data = { phone: string; email: string; address: string; maps_url: string; target_admissions: string; follow_up_interval_days: string; admission_year: string; contacts: Contact[] };

export function CollegeForm({ name, prefix, initial }: { name: string; prefix: string; initial: Data }) {
  const [d, setD] = useState(initial);
  const { result, busy, run } = useSave();
  const e = result.errors ?? {};
  const set = (patch: Partial<Data>) => setD({ ...d, ...patch });
  const setContact = (i: number, patch: Partial<Contact>) => set({ contacts: d.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  const input = (label: string, key: Exclude<keyof Data, "contacts">, hint?: string, className?: string, extra?: React.ComponentProps<"input">) => <Field label={label} hint={hint} error={e[key]} className={className}>{(p) => <input {...p} {...extra} value={d[key]} onChange={(x) => set({ [key]: x.target.value })} />}</Field>;
  const year = Number(initial.admission_year);
  return (
    <form className="max-w-3xl" onSubmit={(ev) => { ev.preventDefault(); run(() => saveCollege(d)); }}>
      <h2 className="text-base font-semibold">Admissions</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-3">
        <Field label="Admission year" error={e.admission_year}>{(p) => <select {...p} value={d.admission_year} onChange={(x) => set({ admission_year: x.target.value })}>{[year - 1, year, year + 1].map((y) => <option key={y}>{y}</option>)}</select>}</Field>
        {input("Days between follow-ups", "follow_up_interval_days", "Applies from the next follow-up", "", { inputMode: "numeric" })}
        {input("Target admissions this season", "target_admissions", undefined, "", { inputMode: "numeric" })}
      </div>
      {d.admission_year !== initial.admission_year && <Notice kind="warn" className="mt-4">The dashboard, leader board and reports will count only leads for {d.admission_year}. Leads for {initial.admission_year} stay in the leads list, and you can switch back at any time.</Notice>}
      <h2 className="mt-8 text-base font-semibold">College details</h2>
      <p className="hint mt-1">{name}, lead numbers start with {prefix}. Ask AdmitFlows to change these two.</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2">{input("Phone", "phone", undefined, "", { type: "tel" })}{input("Email", "email", undefined, "", { type: "email" })}{input("Address", "address", undefined, "sm:col-span-2")}{input("Google Maps link", "maps_url", undefined, "sm:col-span-2", { inputMode: "url" })}</div>
      <h2 className="mt-8 text-base font-semibold">Contacts and 7 PM report</h2>
      <p className="hint mt-1">Everyone ticked here gets an email every evening with the day&apos;s admissions.</p>
      <div className="mt-3 space-y-3">
        {d.contacts.map((c, i) => (
          <fieldset key={i} className="card p-4"><legend className="sr-only">Contact {i + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" error={e[`contacts.${i}.name`]}>{(p) => <input {...p} value={c.name} onChange={(x) => setContact(i, { name: x.target.value })} />}</Field>
              <Field label="Designation" error={e[`contacts.${i}.designation`]}>{(p) => <input {...p} value={c.designation} onChange={(x) => setContact(i, { designation: x.target.value })} />}</Field>
              <Field label="Phone" error={e[`contacts.${i}.phone`]}>{(p) => <input {...p} type="tel" value={c.phone} onChange={(x) => setContact(i, { phone: x.target.value })} />}</Field>
              <Field label="Email" error={e[`contacts.${i}.email`]}>{(p) => <input {...p} type="email" value={c.email} onChange={(x) => setContact(i, { email: x.target.value })} />}</Field>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3"><label className="flex items-center gap-2"><input type="checkbox" className="check" checked={c.receives_daily_report} onChange={(x) => setContact(i, { receives_daily_report: x.target.checked })} />Gets the 7 PM report</label>
              {d.contacts.length > 1 && <button type="button" className="font-semibold text-danger" onClick={() => set({ contacts: d.contacts.filter((_, j) => j !== i) })}>Remove</button>}</div>
          </fieldset>))}
        <button type="button" className="btn" onClick={() => set({ contacts: [...d.contacts, { name: "", designation: "", phone: "", email: "", receives_daily_report: false }] })}>Add a contact</button>
      </div>
      <ResultNotice result={result} />
      <button className="btn btn-primary mt-6" disabled={busy}>{busy ? "Saving..." : "Save college details"}</button>
    </form>
  );
}
