"use client";
import { useState } from "react";
import { PinBoxes } from "@/components/pin-boxes";
import { changePin } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

export function PinForm({ name, length }: { name: string; length: number }) {
  const empty = { old: "", next: "", again: "" };
  const [d, setD] = useState(empty);
  const { result, busy, run } = useSave();
  const differs = d.again.length === length && d.again !== d.next;
  const ready = [d.old, d.next, d.again].every((v) => v.length === length) && !differs;
  const row = (label: string, key: keyof typeof empty, invalid = false) => <div className="mt-6 text-center"><h3 className="font-medium">{label}</h3><PinBoxes label={label} length={length} value={d[key]} onChange={(v) => setD({ ...d, [key]: v })} invalid={invalid} /></div>;
  return (
    <form className="card max-w-md p-5 md:p-6" onSubmit={(e) => { e.preventDefault(); run(async () => { const r = await changePin(d.old, d.next); setD(empty); return r; }); }}>
      <h2 className="text-base font-semibold">Change PIN for {name}</h2>
      {row("Current PIN", "old")}{row("New PIN", "next")}{row("New PIN again", "again", differs)}
      {differs && <p role="alert" className="mt-3 text-center text-danger">The two new PINs are different.</p>}
      <ResultNotice result={result} />
      <button className="btn btn-primary mt-6 w-full" disabled={busy || !ready}>{busy ? "Saving..." : "Change PIN"}</button>
    </form>
  );
}
