"use client";
import { useState } from "react";
import { addBatch, addCourse, type Result, setOffered } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Course = { id: string; course_name: string; is_active: boolean; course_batches: { id: string; batch_name: string; is_active: boolean }[] };

export function CourseList({ courses }: { courses: Course[] }) {
  const { result, busy, run } = useSave();
  return (
    <>
      <p className="max-w-2xl text-muted">These are the choices on the Enroll Lead form. Tap a batch to stop or start offering it. Older leads keep the course and batch they have.</p>
      <div className="mt-5 space-y-3">
        {courses.map((c) => (
          <section key={c.id} className="card px-4 py-3.5" aria-label={c.course_name}>
            <div className="flex items-center justify-between gap-3"><h2 className={`text-[15px] font-semibold ${c.is_active ? "" : "text-muted"}`}>{c.course_name}{!c.is_active && " (not offered)"}</h2>
              <button type="button" className="link" disabled={busy} onClick={() => run(() => setOffered("course", c.id, !c.is_active))}>{c.is_active ? "Stop offering" : "Offer again"}</button></div>
            {c.is_active && <div className="mt-3 flex flex-wrap items-center gap-2">
              {c.course_batches.map((b) => <button key={b.id} type="button" aria-pressed={b.is_active} aria-label={`${b.batch_name} batch in ${c.course_name}`} disabled={busy} onClick={() => run(() => setOffered("batch", b.id, !b.is_active))} className={`h-9 rounded-full border px-3.5 text-[13px] font-medium ${b.is_active ? "border-brand bg-tint text-brand" : "border-line text-muted line-through"}`}>{b.batch_name}</button>)}
              <AddName label={`Add a batch to ${c.course_name}`} placeholder="New batch" busy={busy} onAdd={(v, done) => run(() => addBatch(c.id, v), done)} />
            </div>}
          </section>
        ))}
      </div>
      <div className="mt-4"><AddName label="Add a course" placeholder="New course, such as HEC" busy={busy} onAdd={(v, done) => run(() => addCourse(v), done)} /></div>
      <ResultNotice result={result} />
    </>
  );
}

function AddName({ label, placeholder, busy, onAdd }: { label: string; placeholder: string; busy: boolean; onAdd: (v: string, done: (r: Result) => void) => void }) {
  const [v, setV] = useState("");
  return <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); onAdd(v, () => setV("")); }}><input aria-label={label} placeholder={placeholder} maxLength={60} className="input w-48" value={v} onChange={(e) => setV(e.target.value)} /><button className="btn" disabled={busy || !v.trim()}>Add</button></form>;
}
