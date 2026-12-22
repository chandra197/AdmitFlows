"use client";
import { useState } from "react";
import { Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { StepFooter, StepHeading, useStep } from "./parts";

type Contact = { name: string; designation: string; phone: string; email: string; receives_daily_report: boolean };
type Data = { name: string; code_prefix: string; phone: string; email: string; address: string; contacts: Contact[] };
const DESIGNATIONS = ["Owner", "Principal", "Correspondent", "Director", "Admission Head", "Other"];

export function StepBasic({ collegeId, initial }: { collegeId: string | null; initial: Data }) {
  const [d, setD] = useState(initial);
  const { errors, error, pending, save } = useStep(collegeId, 1);
  const set = (k: keyof Data, v: string) => setD({ ...d, [k]: v });
  const setContact = (i: number, patch: Partial<Contact>) => setD({ ...d, contacts: d.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)) });
  // An untouched contact card shouldn't block a draft.
  const draft = { ...d, contacts: d.contacts.filter((c) => c.name || c.phone || c.email) };
  return (
    <>
      <StepHeading title="Basic Information & Primary Contacts">Enter the core college details and register at least one primary contact who will manage the account.</StepHeading>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="College Name" error={errors.name}>{(p) => <input {...p} placeholder="e.g., Sri Vidya Junior College" value={d.name} onChange={(e) => set("name", e.target.value)} />}</Field>
        <Field label="College Code / Prefix" error={errors.code_prefix} hint={`Used for auto-generated Lead IDs, e.g. ${d.code_prefix || "SRI"}-1001`}>{(p) => <input {...p} placeholder="e.g., SRI" maxLength={6} value={d.code_prefix} onChange={(e) => set("code_prefix", e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} />}</Field>
        <Field label="Official Phone Number" error={errors.phone}>{(p) => <input {...p} type="tel" placeholder="e.g., +91 98765 43210" value={d.phone} onChange={(e) => set("phone", e.target.value)} />}</Field>
        <Field label="Official Email ID" error={errors.email}>{(p) => <input {...p} type="email" placeholder="e.g., admissions@college.edu" value={d.email} onChange={(e) => set("email", e.target.value)} />}</Field>
        <Field className="sm:col-span-2" label="Full Address (Area, City, Pincode)" error={errors.address}>{(p) => <input {...p} placeholder="e.g., Plot 24, Housing Board Colony, Hyderabad, Telangana - 500072" value={d.address} onChange={(e) => set("address", e.target.value)} />}</Field>
      </div>
      <h2 className="mt-7 text-base font-semibold">Primary Contacts</h2>
      <p className="mt-0.5 text-[#4b5568]">Add the key stakeholders (Owner, Principal, Correspondent)</p>
      {errors.contacts && <p className="mt-2 text-danger" role="alert">{errors.contacts}</p>}
      <div className="mt-3 space-y-3">
        {d.contacts.map((c, i) => (
          <fieldset key={i} className="relative rounded-lg border border-[#e0e5ee] bg-[#f8fafc] p-4">
            <div className="mb-3 flex items-center justify-between"><legend className="contents"><span className="rounded-full bg-[#e2e8f2] px-2.5 py-0.5 text-xs font-medium">Contact #{i + 1}{i === 0 && " (Primary)"}</span></legend>
              {d.contacts.length > 1 && <button type="button" className="text-[13px] font-medium text-danger" onClick={() => setD({ ...d, contacts: d.contacts.filter((_, j) => j !== i) })}>Remove</button>}</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Contact Name" error={errors[`contacts.${i}.name`]}>{(p) => <input {...p} placeholder="e.g., Dr. K. Raghava Rao" value={c.name} onChange={(e) => setContact(i, { name: e.target.value })} />}</Field>
              <Field label="Designation">{(p) => <select {...p} value={c.designation} onChange={(e) => setContact(i, { designation: e.target.value })}>{[...new Set([...DESIGNATIONS, c.designation])].filter(Boolean).map((x) => <option key={x}>{x}</option>)}</select>}</Field>
              <Field label="Phone (WhatsApp)" error={errors[`contacts.${i}.phone`]}>{(p) => <input {...p} type="tel" placeholder="e.g., +91 99887 76655" value={c.phone} onChange={(e) => setContact(i, { phone: e.target.value })} />}</Field>
              <Field label="Email ID" error={errors[`contacts.${i}.email`]}>{(p) => <input {...p} type="email" placeholder="e.g., raghava.rao@college.edu" value={c.email} onChange={(e) => setContact(i, { email: e.target.value })} />}</Field>
            </div>
            <label className="mt-3 flex items-center gap-2"><input type="checkbox" className="check accent-navy" checked={c.receives_daily_report} onChange={(e) => setContact(i, { receives_daily_report: e.target.checked })} />Receives 7 PM Daily Report (email summary of admissions)</label>
          </fieldset>
        ))}
        <button type="button" className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#c3ccdb] py-3 font-medium text-[#33405a] hover:bg-[#f8fafc]" onClick={() => setD({ ...d, contacts: [...d.contacts, { name: "", designation: "Principal", phone: "", email: "", receives_daily_report: false }] })}><Icon name="enroll" size={18} />Add Another Contact</button>
      </div>
      <StepFooter error={error} pending={pending} onDraft={() => save(draft, "draft")} onNext={() => save(d, "continue")} />
    </>
  );
}
