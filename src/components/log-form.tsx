"use client";
import { useState, useTransition } from "react";
import { logFollowUp } from "@/app/(workspace)/leads/actions";
import { formatDate } from "@/lib/format";
import { Notice } from "./forms";

const channels = [["call", "Call"], ["whatsapp", "WhatsApp"], ["in_person", "In person"]];

export function LogForm({ leadId, followUpId, hint, button }: { leadId: string; followUpId?: string; hint: string; button: string }) {
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState("call");
  const [result, setResult] = useState<{ error?: string; ok?: string; next?: string }>({});
  const [busy, start] = useTransition();
  return (
    <form id="log" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await logFollowUp(leadId, notes, channel, followUpId); setResult(r); if (r.ok) setNotes(""); }); }}>
      <textarea aria-label="New follow up" className="input" rows={3} maxLength={4000} placeholder="Enter what the parent said..." value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-[#9a9aa2] text-[13px] font-medium" role="group" aria-label="How you spoke">
          {channels.map(([v, label]) => <button key={v} type="button" aria-pressed={channel === v} className={`px-3 py-2 ${channel === v ? "bg-brand text-white" : ""}`} onClick={() => setChannel(v)}>{label}</button>)}
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : button}</button>
      </div>
      <p className="hint mt-2">{hint}</p>
      {result.error && <Notice kind="error" className="mt-3">{result.error}</Notice>}
      {result.ok && <Notice kind="success" className="mt-3">{result.ok} saved.{result.next && ` The next follow-up is on ${formatDate(result.next)}.`}</Notice>}
    </form>
  );
}
