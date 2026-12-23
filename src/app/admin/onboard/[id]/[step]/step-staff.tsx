"use client";
import { useState } from "react";
import { ImagePicker } from "@/components/file-picker";
import { Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { uploadForCollege } from "../../../actions";
import { StepFooter, StepHeading, useStep } from "./parts";

type Person = { name: string; role: string; emp_id: string; phone: string; email: string; photo_path: string | null; photoUrl: string | null };
const blank = (role: string): Person => ({ name: "", role, emp_id: "", phone: "", email: "", photo_path: null, photoUrl: null });

export function StepStaff({ collegeId, initial }: { collegeId: string; initial: Person[] }) {
  const [staff, setStaff] = useState(() => (initial.length ? initial : [blank("admin"), blank("counselor")]).map((p, i) => ({ ...p, key: i })));
  const { errors, error, pending, save } = useStep(collegeId, 4);
  const edit = (i: number, patch: Partial<Person>) => setStaff((old) => old.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const upload = uploadForCollege.bind(null, collegeId);
  // Cards nobody typed in are left out, so an empty one never blocks the step.
  const isBlank = (p: Person) => !p.name && !p.phone && !p.email && !p.emp_id && !p.photo_path;
  function submit(intent: "draft" | "continue") {
    const filled = staff.filter((p) => !isBlank(p));
    if (filled.length !== staff.length) setStaff(filled.length ? filled : staff.slice(0, 1));
    save({ staff: filled.map((p) => ({ name: p.name, role: p.role, emp_id: p.emp_id, phone: p.phone, email: p.email, photo_path: p.photo_path })) }, intent);
  }
  return (
    <>
      <StepHeading title="Agent / Staff Registration">Optional step. Add the admission team members or skip for later. The primary contact from step 1 always gets an admin profile, so you don&apos;t need to add them here. Everyone gets a temporary PIN when you activate the college.</StepHeading>
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {staff.map((p, i) => (
          <fieldset key={p.key} className="rounded-lg border border-[#dfe3ea] p-3.5">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <legend className="mb-1.5 text-[15px] font-semibold">Agent {i + 1}</legend>
                <ImagePicker kind="photo" value={p.photo_path} upload={upload} onChange={(photo_path) => edit(i, { photo_path })}
                  preview={(local) => (local ?? p.photoUrl) ? <img src={local ?? p.photoUrl!} alt="" className="size-11 rounded-full object-cover" /> : <span className="grid size-11 place-items-center rounded-full bg-[#eef1f6] text-[#4b5568]"><Icon name="user" size={24} /></span>}>Photo</ImagePicker>
              </div>
              <button type="button" aria-label={`Remove agent ${i + 1}`} className="grid size-8 place-items-center rounded-md text-[#6b7487] hover:bg-[#f3f5f9]" onClick={() => setStaff(staff.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>
            </div>
            <div className="space-y-2.5">
              <Field label="Full Name" error={errors[`staff.${i}.name`]}>{(f) => <input {...f} value={p.name} onChange={(e) => edit(i, { name: e.target.value })} />}</Field>
              <Field label="Role">{(f) => <select {...f} value={p.role} onChange={(e) => edit(i, { role: e.target.value })}><option value="counselor">Counselor</option><option value="receptionist">Receptionist</option><option value="admin">Admin</option></select>}</Field>
              <Field label="Employee ID">{(f) => <input {...f} value={p.emp_id} onChange={(e) => edit(i, { emp_id: e.target.value })} />}</Field>
              <Field label="Phone Number" error={errors[`staff.${i}.phone`]}>{(f) => <input {...f} type="tel" value={p.phone} onChange={(e) => edit(i, { phone: e.target.value })} />}</Field>
              <Field label="Email ID" error={errors[`staff.${i}.email`]}>{(f) => <input {...f} type="email" value={p.email} onChange={(e) => edit(i, { email: e.target.value })} />}</Field>
            </div>
          </fieldset>
        ))}
        <button type="button" className="flex min-h-28 items-center justify-center gap-2 rounded-lg border border-dashed border-[#c3ccdb] bg-[#f8fafc] font-medium text-[#4b5568]" onClick={() => setStaff([...staff, { ...blank("counselor"), key: Math.max(0, ...staff.map((s) => s.key)) + 1 }])}><Icon name="plus" size={17} />Add Another Agent</button>
      </div>
      <StepFooter error={error} pending={pending} onDraft={() => submit("draft")} onSkip={() => save({ staff: [] }, "continue")} onNext={() => submit("continue")} />
    </>
  );
}
