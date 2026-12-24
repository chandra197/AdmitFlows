"use client";
import { useState } from "react";
import { Notice } from "@/components/forms";
import { formatDate } from "@/lib/format";
import { MODELS, rupees, RUPEES_PER_DOLLAR } from "@/lib/voice-models";
import type { Reading } from "@/lib/voice-services";
import { type Field, FIELDS, mistakes, rightAnswer, SAMPLES } from "@/lib/voice-samples";
import { compareSample } from "./actions";

const fields = Object.keys(FIELDS) as Field[];
const show = (field: Field, v: string | boolean | null) => v === null || v === "" ? "empty" : v === true ? "High" : v === false ? "Normal" : field === "next_follow_up" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(v) : v;

export function Comparison() {
  const [results, setResults] = useState<(Reading[] | null)[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    setRunning(true); setResults([]); setError("");
    try {
      for (let i = 0; i < SAMPLES.length; i++) {
        const r = await compareSample(i);
        setResults((old) => [...old, r]);
        if (!r || r.every((x) => !x.answer)) { setError(`Neither model answered${r?.[0].problem ? ` (${r[0].problem})` : ""}. Check that the key on Render is right and that the Claude account has credit.`); break; }
      }
    } catch { setError("The website did not answer. Try again."); }
    setRunning(false);
  }
  const done = results.length === SAMPLES.length && !running && !error;
  const totals = MODELS.map((m, k) => {
    const read = results.map((r) => r?.[k]).filter((r): r is Reading => !!r), good = read.filter((r) => r.answer);
    const wrong = results.map((r, i) => (r?.[k].answer ? mistakes(SAMPLES[i], r[k].answer).length : fields.length));
    const cost = good.reduce((sum, r) => sum + rupees(m, r.tokensIn, r.tokensOut), 0) / (good.length || 1);
    return { ...m, perfect: wrong.filter((w) => w === 0).length, wrong: wrong.reduce((a, b) => a + b, 0), cost, seconds: good.reduce((s, r) => s + r.ms, 0) / (good.length || 1) / 1000 };
  });
  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-navy h-11" disabled={running} onClick={run}>{running ? `Reading note ${Math.min(results.length + 1, SAMPLES.length)} of ${SAMPLES.length}...` : results.length ? "Run again" : "Run the comparison"}</button>
        <span className="hint">Takes about a minute or two, and should cost under Rs 50 each time.</span>
      </div>
      {error && <Notice kind="error" className="mt-4">{error}</Notice>}
      {done && (
        <section aria-label="Result" className="mt-6 grid gap-4 md:grid-cols-2">
          {totals.map((t) => (
            <div key={t.id} className="card p-4 md:p-5">
              <h2 className="text-[17px] font-semibold">{t.name}</h2><p className="hint">{t.detail}</p>
              <p className="mt-3 text-2xl font-semibold tracking-tight">{t.perfect} of {SAMPLES.length} notes fully right</p>
              <p className="mt-1">{t.wrong} {t.wrong === 1 ? "field" : "fields"} wrong out of {SAMPLES.length * fields.length}</p>
              <p className="mt-1">Rs {t.cost.toFixed(2)} a note, Rs {Math.round(t.cost * 1000).toLocaleString("en-IN")} for 1,000 notes</p>
              <p className="mt-1">{t.seconds.toFixed(1)} seconds a note</p>
            </div>))}
          <p className="hint md:col-span-2">AI cost only, at about Rs {RUPEES_PER_DOLLAR} to the dollar and before tax. Speech to text is extra and the same for both. Read the notes below too, because their wording is not marked automatically.</p>
        </section>
      )}
      <ol className="mt-6 space-y-4">
        {results.map((r, i) => r && (
          <li key={i} className="card p-4 md:p-5">
            <h3 className="font-semibold">{i + 1}. {SAMPLES[i].title}</h3>
            <p className="mt-1.5 rounded-md bg-[#f4f5f8] px-3 py-2 leading-relaxed">{SAMPLES[i].heard}</p>
            <div className="mt-3 grid gap-4 md:grid-cols-2">{r.map((x, k) => <Side key={MODELS[k].id} name={MODELS[k].name} reading={x} sample={i} />)}</div>
          </li>))}
      </ol>
    </>
  );
}

function Side({ name, reading, sample }: { name: string; reading: Reading; sample: number }) {
  const { answer } = reading, wrong = answer ? mistakes(SAMPLES[sample], answer) : [];
  return (
    <section aria-label={`${name}, note ${sample + 1}`} className="min-w-0">
      <div className="flex items-center justify-between gap-2"><h4 className="text-[13px] font-semibold">{name}</h4>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${answer && !wrong.length ? "bg-[#eaf6ed] text-[#1c5a30]" : "bg-[#fdeeed] text-[#8f1d17]"}`}>{!answer ? "No answer" : wrong.length ? `${wrong.length} wrong` : "All right"}</span></div>
      {answer ? <>
        <p className="mt-1.5 leading-relaxed">{answer.note}</p>
        <dl className="mt-2 grid grid-cols-[90px_1fr] gap-x-2 gap-y-1 text-[13px]">
          {fields.filter((f) => wrong.includes(f) || (answer[f] !== null && answer[f] !== "")).map((f) => (
            <div key={f} className="contents"><dt className="text-muted">{FIELDS[f]}</dt><dd className={wrong.includes(f) ? "font-medium text-danger" : ""}>{show(f, answer[f])}{wrong.includes(f) && ` (should be ${show(f, rightAnswer(SAMPLES[sample], f))})`}</dd></div>))}
        </dl>
      </> : <p className="mt-1.5 text-danger">{reading.problem}</p>}
    </section>
  );
}
