"use client";
import { useState } from "react";
import { Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { StepFooter, StepHeading, useStep } from "./parts";

type Course = { name: string; batches: string[] };
type Data = { expected_leads: string; college_strength: string; total_staff: string; target_admissions: string; has_hostel: boolean; has_transport: boolean; maps_url: string; courses: Course[] };
const COURSES = ["MPC", "BiPC", "MEC", "CEC"];
const BATCHES = ["Spark", "Topper", "Regular"];
const chip = "inline-flex h-[30px] items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium";

export function StepBusiness({ collegeId, initial }: { collegeId: string; initial: Data }) {
  const [d, setD] = useState(initial);
  const { errors, error, pending, save } = useStep(collegeId, 2);
  const set = (patch: Partial<Data>) => setD({ ...d, ...patch });
  const setCourses = (courses: Course[]) => set({ courses });
  const listed = [...COURSES, ...d.courses.map((c) => c.name).filter((n) => !COURSES.includes(n))];
  const courseError = errors.courses ?? Object.entries(errors).find(([k]) => k.startsWith("courses."))?.[1];
  const number = (label: string, key: "expected_leads" | "college_strength" | "total_staff" | "target_admissions", placeholder: string) => (
    <Field label={label} error={errors[key]}>{(p) => <input {...p} inputMode="numeric" placeholder={placeholder} value={d[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );
  return (
    <>
      <StepHeading title="About the College Business">Configure enrollment capacity, courses, batches, and facilities to customize the admissions funnel.</StepHeading>
      <div className="grid gap-4 sm:grid-cols-2">{number("Expected Leads this Season", "expected_leads", "e.g., 2,500")}{number("Current College Strength", "college_strength", "e.g., 850")}</div>
      <h2 className="mt-5 mb-2 font-medium">Courses Offered</h2>
      <div className="flex flex-wrap gap-2">
        {listed.map((name) => {
          const on = d.courses.some((c) => c.name === name);
          return <button key={name} type="button" aria-pressed={on} className={`${chip} ${on ? "border-navy bg-navy text-white" : "border-[#dfe3ea] bg-[#f8fafc]"}`}
            onClick={() => setCourses(on ? d.courses.filter((c) => c.name !== name) : [...d.courses, { name, batches: [...BATCHES] }])}>{name}</button>;
        })}
        <AddChip label="Add Custom Course" onAdd={(name) => !listed.some((x) => x.toLowerCase() === name.toLowerCase()) && setCourses([...d.courses, { name, batches: ["Regular"] }])} />
      </div>
      {courseError && <p className="mt-2 text-danger" role="alert">{courseError}</p>}
      {d.courses.length > 0 && (
        <>
          <h2 className="mt-5 mb-2 font-medium">Batches inside Courses</h2>
          <div className="space-y-2.5">
            {d.courses.map((c, i) => {
              const all = [...BATCHES, ...c.batches.filter((b) => !BATCHES.includes(b))];
              const put = (batches: string[]) => setCourses(d.courses.map((x, j) => (j === i ? { ...x, batches } : x)));
              return (
                <div key={c.name} className="flex flex-wrap items-center gap-2 rounded-lg border border-[#e0e5ee] px-3 py-2.5">
                  <b className="min-w-14 font-semibold">{c.name}</b>
                  {all.map((b) => {
                    const on = c.batches.includes(b);
                    return <button key={b} type="button" aria-pressed={on} aria-label={`${b} batch in ${c.name}`} className={`${chip} ${on ? "border-navy-2 bg-[#e8eefb] text-navy-2" : "border-[#dfe3ea] bg-white text-[#6b7487]"}`} onClick={() => put(on ? c.batches.filter((x) => x !== b) : [...c.batches, b])}>{on && <Icon name="check" size={14} />}{b}</button>;
                  })}
                  <AddChip label="Add Batch" onAdd={(b) => !all.some((x) => x.toLowerCase() === b.toLowerCase()) && put([...c.batches, b])} />
                </div>
              );
            })}
          </div>
        </>
      )}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{number("Total Staff Members", "total_staff", "e.g., 6")}{number("Target Admissions this Season", "target_admissions", "e.g., 300")}</div>
      <h2 className="mt-5 mb-2 font-medium">College Facilities &amp; Amenities</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Toggle label="Hostel / Residential Boarding" on={d.has_hostel} onChange={(has_hostel) => set({ has_hostel })} />
        <Toggle label="Transport / College Bus Service" on={d.has_transport} onChange={(has_transport) => set({ has_transport })} />
      </div>
      <Field className="mt-5" label="Google Maps Location Link" error={errors.maps_url}>{(p) => <input {...p} inputMode="url" placeholder="e.g., https://maps.google.com/..." value={d.maps_url} onChange={(e) => set({ maps_url: e.target.value })} />}</Field>
      <StepFooter error={error} pending={pending} onDraft={() => save(d, "draft")} onNext={() => save(d, "continue")} />
    </>
  );
}

function AddChip({ label, onAdd }: { label: string; onAdd: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const add = () => { if (value.trim()) onAdd(value.trim()); setValue(""); setOpen(false); };
  if (!open) return <button type="button" className={`${chip} border-dashed border-[#b9c3d4]`} onClick={() => setOpen(true)}><Icon name="plus" size={15} />{label}</button>;
  return <input autoFocus aria-label={label} placeholder={label} maxLength={60} className="h-[30px] w-40 rounded-full border border-navy-2 px-3 text-base md:text-[13px]" value={value} onChange={(e) => setValue(e.target.value)} onBlur={add} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } if (e.key === "Escape") { setValue(""); setOpen(false); } }} />;
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-[44px] items-center justify-between rounded-md border border-[#dfe3ea] px-3 text-left font-medium">
      {label}<span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${on ? "bg-navy-2" : "bg-[#c6ccd8]"}`}><span className={`size-4 rounded-full bg-white transition-transform ${on ? "translate-x-4" : ""}`} /></span>
    </button>
  );
}
