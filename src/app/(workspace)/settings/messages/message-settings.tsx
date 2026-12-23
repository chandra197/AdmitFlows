"use client";
import { useRef, useState } from "react";
import { Field } from "@/components/field";
import { Dialog } from "@/components/forms";
import { BLANKS, fillTemplate } from "@/lib/templates";
import { saveSchedule, saveTemplate } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Template = { id: string; name: string; purpose: string; body: string; is_active: boolean; attach_brochure: boolean; attach_fees: boolean };
type Uploaded = { brochure: boolean; fees: boolean };
const pdfs = (t: Pick<Template, "attach_brochure" | "attach_fees">) => [t.attach_brochure && "Brochure PDF", t.attach_fees && "Fee structure PDF"].filter(Boolean).join(", ");
type Step = { day: string; template_id: string };

export function MessageSettings({ templates, schedule, uploaded, college, counselor }: { templates: Template[]; schedule: Step[]; uploaded: Uploaded; college: string; counselor: string }) {
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const [steps, setSteps] = useState(schedule);
  const { result, busy, run } = useSave();
  const timed = templates.filter((t) => t.purpose === "timed");
  const set = (i: number, patch: Partial<Step>) => setSteps(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <>
      <p className="max-w-2xl text-muted">AdmitFlows writes each message for you and lists it on the day it is due. A staff member taps it, WhatsApp opens with the text ready, and they press Send. The PDFs go as files in a second step.</p>
      <div className="mt-6 flex items-center justify-between gap-3"><h2 className="text-base font-semibold">Messages</h2><button type="button" className="btn" onClick={() => setEditing("new")}>Add a message</button></div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {templates.map((t) => <article key={t.id} className="card flex flex-col p-4"><h3 className="font-semibold">{t.name}{!t.is_active && <span className="font-normal text-muted"> (off)</span>}</h3><p className="hint">{t.purpose === "welcome" ? "Right after a lead is saved" : schedule.some((s) => s.template_id === t.id) ? `Day ${schedule.filter((s) => s.template_id === t.id).map((s) => s.day).join(", ")}` : "Not on the schedule"}</p><p className="mt-2 mb-3 line-clamp-4 flex-1 whitespace-pre-line">{t.body}</p>{pdfs(t) && <p className="hint mb-3">With: {pdfs(t)}</p>}<button type="button" className="link self-start" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}>Edit</button></article>)}
      </div>
      <h2 className="mt-8 text-base font-semibold">Schedule</h2>
      <p className="hint mt-1">Days are counted from the day the lead was saved. Messages stop when a lead is admitted or lost, or when the parent asks not to get them.</p>
      <form className="mt-3 max-w-xl space-y-2.5" onSubmit={(e) => { e.preventDefault(); run(() => saveSchedule(steps), () => setSteps([...steps].sort((a, b) => Number(a.day) - Number(b.day)))); }}>
        {steps.map((s, i) => (
          <div key={i} className="flex items-center gap-2.5"><span>Day</span><input aria-label={`Day for message ${i + 1}`} inputMode="numeric" className="input w-16!" value={s.day} onChange={(e) => set(i, { day: e.target.value })} />
            <select aria-label={`Message ${i + 1}`} className="input min-w-0 flex-1" value={s.template_id} onChange={(e) => set(i, { template_id: e.target.value })}><option value="">Choose a message</option>{timed.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_active ? "" : " (off)"}</option>)}</select>
            <button type="button" className="font-semibold text-danger" aria-label={`Remove message ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>Remove</button></div>))}
        {!steps.length && <p className="text-muted">No timed messages. Only the welcome message is suggested.</p>}
        <ResultNotice result={result} />
        <div className="flex gap-2.5 pt-2"><button type="button" className="btn" onClick={() => setSteps([...steps, { day: "", template_id: "" }])}>Add a day</button><button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : "Save schedule"}</button></div>
      </form>
      {editing && <Dialog title={editing === "new" ? "Add a message" : `Edit ${editing.name}`} onClose={() => setEditing(null)}><TemplateForm uploaded={uploaded} template={editing === "new" ? null : editing} college={college} counselor={counselor} onDone={() => setEditing(null)} /></Dialog>}
    </>
  );
}

function TemplateForm({ template, uploaded, college, counselor, onDone }: { template: Template | null; uploaded: Uploaded; college: string; counselor: string; onDone: () => void }) {
  const [d, setD] = useState({ name: template?.name ?? "", body: template?.body ?? "", is_active: template?.is_active ?? true, attach_brochure: template?.attach_brochure ?? false, attach_fees: template?.attach_fees ?? false });
  const { result, busy, run } = useSave();
  const area = useRef<HTMLTextAreaElement>(null);
  const insert = (key: string) => {
    const at = area.current?.selectionStart ?? d.body.length, end = area.current?.selectionEnd ?? at, blank = `{${key}}`;
    setD({ ...d, body: d.body.slice(0, at) + blank + d.body.slice(end) });
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(at + blank.length, at + blank.length); });
  };
  const site = typeof window === "undefined" ? "" : window.location.origin;
  const sample = { parent: "Parent name", student: "Student name", course: "MPC", college, counselor, counselor_phone: "98xxx xxxxx", brochure_link: `${site}/c/.../brochure`, fee_link: `${site}/c/.../fees` };
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(() => saveTemplate(template?.id ?? null, d), onDone); }}>
      <Field label="Name" error={result.errors?.name}>{(p) => <input {...p} maxLength={60} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />}</Field>
      <Field className="mt-4" label="Message" error={result.errors?.body}>{(p) => <textarea {...p} ref={area} rows={8} maxLength={1500} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} />}</Field>
      <p className="hint mt-2">Tap to add a blank that is filled in for each parent:</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{Object.entries(BLANKS).map(([k, v]) => <button key={k} type="button" className="rounded-full border border-line px-2.5 py-1 text-[12.5px] hover:bg-tint" onClick={() => insert(k)}>{v}</button>)}</div>
      <div className="mt-4 rounded-lg bg-[#e9f7e4] p-3.5 text-[13.5px] break-words whitespace-pre-line" aria-label="Preview">{fillTemplate(d.body, sample) || "The preview appears here."}</div>
      <fieldset className="mt-4 space-y-2"><legend className="label">Send with this message</legend>
        {([["attach_brochure", "Brochure PDF", uploaded.brochure], ["attach_fees", "Fee structure PDF", uploaded.fees]] as const).map(([key, label, there]) => <label key={key} className="flex items-center gap-2"><input type="checkbox" className="check" checked={d[key]} onChange={(e) => setD({ ...d, [key]: e.target.checked })} />{label}{!there && <span className="hint">(not uploaded yet, see Branding &amp; Brochure)</span>}</label>)}
      </fieldset>
      <label className="mt-4 flex items-center gap-2"><input type="checkbox" className="check" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} />Use this message</label>
      {result.error && <ResultNotice result={result} />}
      <div className="mt-5 flex justify-end"><button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : "Save message"}</button></div>
    </form>
  );
}
