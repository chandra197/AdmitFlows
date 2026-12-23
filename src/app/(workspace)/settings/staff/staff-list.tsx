"use client";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/brand";
import { Field } from "@/components/field";
import { ImagePicker } from "@/components/file-picker";
import { CopyButton, Dialog, Notice } from "@/components/forms";
import { Icon } from "@/components/icons";
import { roleLabel } from "@/lib/format";
import { moveLeads, resetPin, saveStaff, setPrimaryContact, setStaffActive, uploadFile } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Person = { id: string; name: string; role: string; primary: boolean; emp_id: string; phone: string; email: string; photo_path: string | null; photoUrl: string | null; active: boolean; open: number };
type Task = { kind: "edit"; person: Person | null } | { kind: "pin" | "off" | "on" | "move" | "primary"; person: Person } | { kind: "show-pin"; name: string; pin: string } | { kind: "left"; name: string };

export function StaffList({ staff, me, manages }: { staff: Person[]; me: string; manages: boolean }) {
  const [task, setTask] = useState<Task | null>(null);
  const close = () => setTask(null);
  const done = (name: string) => (pin?: string | null) => setTask(pin ? { kind: "show-pin", name, pin } : null);
  const others = (p: Person) => staff.filter((s) => s.active && s.id !== p.id);
  const primaries = staff.filter((s) => s.primary);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-muted">Everyone signs in with the college login, then opens their own profile with a PIN.{!manages && ` To add or change staff, ask ${primaries.map((p) => p.name).join(" or ")}.`}</p>
        {manages && <button type="button" className="btn btn-primary" onClick={() => setTask({ kind: "edit", person: null })}><Icon name="plus" size={17} />Add Staff Member</button>}
      </div>
      <ul className="card mt-5 divide-y divide-[#dedee2]">
        {staff.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5" data-staff={p.name}>
            <span className={p.active ? "" : "opacity-50"}><Avatar name={p.name} src={p.photoUrl} size={44} /></span>
            <div className="min-w-0 flex-1 basis-44">
              <p className="font-semibold">{p.name}{p.id === me && <span className="font-normal text-muted"> (you)</span>}</p>
              <p className="hint">{[roleLabel[p.role], p.primary && "Primary contact", p.phone, p.active ? `${p.open} open ${p.open === 1 ? "lead" : "leads"}` : "Switched off"].filter(Boolean).join(", ")}</p>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {p.active ? <>
                {manages && <button type="button" className="link" onClick={() => setTask({ kind: "edit", person: p })}>Edit</button>}
                {p.id !== me && (manages || !p.primary) && <button type="button" className="link" onClick={() => setTask({ kind: "pin", person: p })}>Reset PIN</button>}
                {p.open > 0 && others(p).length > 0 && <button type="button" className="link" onClick={() => setTask({ kind: "move", person: p })}>Move leads</button>}
                {manages && p.role === "admin" && p.id !== me && <button type="button" className="link" onClick={() => setTask({ kind: "primary", person: p })}>{p.primary ? "Remove as primary contact" : "Make primary contact"}</button>}
                {manages && p.id !== me && <button type="button" className="font-semibold text-danger hover:underline" onClick={() => setTask({ kind: "off", person: p })}>Switch off</button>}
              </> : manages && <button type="button" className="link" onClick={() => setTask({ kind: "on", person: p })}>Switch on</button>}
            </div>
          </li>
        ))}
      </ul>
      {task?.kind === "edit" && <Dialog title={task.person ? `Edit ${task.person.name}` : "Add a staff member"} onClose={close}><EditForm person={task.person} onDone={(name, pin) => done(name)(pin)} /></Dialog>}
      {task?.kind === "pin" && <Dialog title={`Reset ${task.person.name}'s PIN?`} onClose={close}><Confirm text="Their current PIN stops working. You get a temporary PIN to give them, and they choose their own when they use it." button="Reset PIN" action={() => resetPin(task.person.id)} onDone={done(task.person.name)} /></Dialog>}
      {task?.kind === "primary" && <Dialog title={task.person.primary ? `Remove ${task.person.name} as primary contact?` : `Make ${task.person.name} a primary contact?`} onClose={close}><Confirm text={task.person.primary ? "They stay an admin, but can no longer add, change or switch off staff." : "They can add, change and switch off staff, the same as you."} button={task.person.primary ? "Remove" : "Make primary contact"} action={() => setPrimaryContact(task.person.id, !task.person.primary)} onDone={close} /></Dialog>}
      {task?.kind === "on" && <Dialog title={`Switch ${task.person.name} back on?`} onClose={close}><Confirm text="They can open their profile again, starting with a new temporary PIN." button="Switch on" action={() => setStaffActive(task.person.id, true)} onDone={done(task.person.name)} /></Dialog>}
      {task?.kind === "off" && <Dialog title={`Switch off ${task.person.name}?`} onClose={close}>
        <Confirm text="They can't open their profile any more. Everything they did stays in the records." people={task.person.open > 0 ? others(task.person) : undefined} peopleLabel={`Who takes over their ${task.person.open} open ${task.person.open === 1 ? "lead" : "leads"}?`} button="Switch off" danger action={(to) => setStaffActive(task.person.id, false, to)} onDone={() => setTask({ kind: "left", name: task.person.name })} /></Dialog>}
      {task?.kind === "move" && <Dialog title={`Move ${task.person.name}'s open leads`} onClose={close}><Confirm text="Useful when someone goes on leave. The leads and their next follow-ups move to the person you choose." people={others(task.person)} peopleLabel={`Move ${task.person.open} open ${task.person.open === 1 ? "lead" : "leads"} to`} button="Move leads" action={(to) => moveLeads(task.person.id, to!)} onDone={close} /></Dialog>}
      {task?.kind === "show-pin" && <Dialog title="Temporary PIN" onClose={close}>
        <p>Give this PIN to {task.name}. They choose their own PIN when they first use it.</p>
        <p className="my-5 text-center font-mono text-4xl font-semibold tracking-[0.25em] select-all" data-testid="temporary-pin">{task.pin}</p>
        <Notice kind="warn">It is shown only once.</Notice>
        <div className="mt-5 flex justify-end gap-2.5"><CopyButton text={task.pin}>Copy PIN</CopyButton><button type="button" className="btn btn-primary" onClick={close}>Done</button></div></Dialog>}
      {task?.kind === "left" && <Dialog title="Change the college password too" onClose={close}>
        <p>{task.name} is switched off, but still knows the college login and password. Changing the password signs out every other device.</p>
        <div className="mt-5 flex justify-end gap-2.5"><button type="button" className="btn" onClick={close}>Not now</button><Link href="/new-password" className="btn btn-primary">Change password</Link></div></Dialog>}
    </>
  );
}

function Confirm({ text, people, peopleLabel, button, danger, action, onDone }: { text: string; people?: Person[]; peopleLabel?: string; button: string; danger?: boolean; action: (to?: string) => ReturnType<typeof resetPin>; onDone: (pin?: string | null) => void }) {
  const { result, busy, run } = useSave();
  const [to, setTo] = useState("");
  return (
    <>
      <p>{text}</p>
      {people && <Field className="mt-4" label={peopleLabel!}>{(p) => <select {...p} value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a staff member</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>}
      {result.error && <ResultNotice result={result} />}
      <div className="mt-5 flex justify-end"><button type="button" disabled={busy || (!!people && !to)} className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={() => run(() => action(to || undefined), (r) => onDone(r.pin))}>{busy ? "Working..." : button}</button></div>
    </>
  );
}

function EditForm({ person, onDone }: { person: Person | null; onDone: (name: string, pin?: string | null) => void }) {
  const [d, setD] = useState({ name: person?.name ?? "", role: person?.role ?? "counselor", emp_id: person?.emp_id ?? "", phone: person?.phone ?? "", email: person?.email ?? "", photo_path: person?.photo_path ?? null as string | null });
  const { result, busy, run } = useSave();
  const e = result.errors ?? {};
  const set = (patch: Partial<typeof d>) => setD((old) => ({ ...old, ...patch }));
  return (
    <form onSubmit={(ev) => { ev.preventDefault(); run(() => saveStaff(person?.id ?? null, d), (r) => onDone(d.name, r.pin)); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="sm:col-span-2" label="Full Name" error={e.name}>{(p) => <input {...p} autoComplete="off" value={d.name} onChange={(x) => set({ name: x.target.value })} />}</Field>
        <Field label="Role" error={e.role}>{(p) => <select {...p} value={d.role} onChange={(x) => set({ role: x.target.value })}>{Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</Field>
        <Field label="Employee ID (optional)" error={e.emp_id}>{(p) => <input {...p} value={d.emp_id} onChange={(x) => set({ emp_id: x.target.value })} />}</Field>
        <Field label="Phone (WhatsApp)" error={e.phone} hint="Parents see this number in messages">{(p) => <input {...p} type="tel" value={d.phone} onChange={(x) => set({ phone: x.target.value })} />}</Field>
        <Field label="Email (optional)" error={e.email}>{(p) => <input {...p} type="email" value={d.email} onChange={(x) => set({ email: x.target.value })} />}</Field>
      </div>
      <div className="mt-4"><ImagePicker kind="photo" value={d.photo_path} upload={uploadFile} onChange={(photo_path) => set({ photo_path })} preview={(src) => <Avatar name={d.name || "?"} src={src ?? person?.photoUrl ?? null} size={44} />}>photo</ImagePicker></div>
      {person && (person.role === "admin") !== (d.role === "admin") && <Notice className="mt-4">Admins use a 6-digit PIN and others use 4 digits, so {person.name} gets a new temporary PIN.</Notice>}
      {result.error && <ResultNotice result={result} />}
      <div className="mt-5 flex justify-end"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : person ? "Save" : "Add and get PIN"}</button></div>
    </form>
  );
}
