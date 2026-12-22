"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Notice } from "@/components/forms";
import { Icon } from "@/components/icons";
import { displayPhone } from "@/lib/phone";
import { checkImport, type CheckResult, runImport } from "./actions";

export function ImportForm({ days }: { days: number }) {
  const [file, setFile] = useState<File | null>(null);
  const [skip, setSkip] = useState(true);
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [done, setDone] = useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const form = (f: File, s: boolean) => { const d = new FormData(); d.set("file", f); d.set("skip", s ? "1" : "0"); return d; };
  const review = (f: File, s: boolean) => { setError(""); setDone(null); start(async () => { try { setCheck(await checkImport(form(f, s))); } catch { setError("The file could not be checked. Please try again."); } }); };
  if (done) return <Notice kind="success">{done.imported} {done.imported === 1 ? "lead" : "leads"} imported{done.skipped > 0 && `, ${done.skipped} ${done.skipped === 1 ? "row" : "rows"} skipped`}. <Link href="/leads?scope=team" className="font-semibold underline">See all leads</Link></Notice>;
  const problems = (title: string, list: { row: number; student: string; problem: string }[]) => list.length > 0 && (
    <details className="card mt-3 px-4 py-3" open={list.length <= 10}><summary className="font-semibold">{title}</summary><ul className="mt-2 space-y-1.5">{list.map((p) => <li key={p.row}><span className="text-muted">Row {p.row},</span> {p.student}: {p.problem}</li>)}</ul></details>
  );
  return (
    <>
      <ol className="space-y-5">
        <li><b className="font-semibold">1. Download the template</b><p className="mt-1 mb-2.5 text-muted">Fill in one lead per row. The second sheet explains each column.</p><a href="/leads/import/template" className="btn" download><Icon name="download" size={17} />Download template</a></li>
        <li><b className="font-semibold">2. Choose your filled-in file</b><p className="mt-1 mb-2.5 text-muted">Nothing is saved until you have checked it.</p>
          <input ref={input} type="file" aria-label="Excel file" className="sr-only" tabIndex={-1} accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setFile(f); setCheck(null); review(f, skip); } }} />
          <button type="button" className="btn" onClick={() => input.current?.click()} disabled={busy}><Icon name="upload" size={17} />{file ? "Choose another file" : "Choose file"}</button>{file && <span className="ml-3 text-muted">{file.name}</span>}</li>
      </ol>
      {busy && <p className="mt-5 text-muted" role="status">Working on it...</p>}
      {(error || (check && "error" in check)) && <Notice kind="error" className="mt-5">{error || (check as { error: string }).error}</Notice>}
      {check && !("error" in check) && file && (
        <section className="mt-6 border-t border-line pt-5">
          <h2 className="text-[17px] font-semibold">3. Check and import</h2>
          <p className="mt-1.5">{check.ready} {check.ready === 1 ? "lead is" : "leads are"} ready to import.{check.sample.length > 0 && <span className="text-muted"> Starting with {check.sample.map((s) => `${s.student} (${displayPhone(s.phone)})`).slice(0, 2).join(" and ")}.</span>}</p>
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" className="check" checked={skip} onChange={(e) => { setSkip(e.target.checked); review(file, e.target.checked); }} />Skip students who are already in AdmitFlows</label>
          {problems(`${check.problems.length} ${check.problems.length === 1 ? "row has a problem and is" : "rows have problems and are"} left out`, check.problems)}
          {problems(`${check.repeats.length} repeated phone ${check.repeats.length === 1 ? "number" : "numbers"}`, check.repeats)}
          <p className="hint mt-3">First follow-ups are spread over the next {days} days. No welcome message is prepared, because consent isn&apos;t recorded for these parents yet.</p>
          <button type="button" className="btn btn-primary mt-4" disabled={busy || check.ready === 0} onClick={() => start(async () => { try { const r = await runImport(form(file, skip)); if ("error" in r) setError(r.error); else setDone(r); } catch { setError("The import didn't finish. Check your leads before trying again."); } })}>{busy ? "Working..." : `Import ${check.ready} ${check.ready === 1 ? "lead" : "leads"}`}</button>
        </section>
      )}
    </>
  );
}
