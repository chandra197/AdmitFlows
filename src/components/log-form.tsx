"use client";
import { useState, useTransition } from "react";
import { logFollowUp } from "@/app/(workspace)/leads/actions";
import { formatDate } from "@/lib/format";
import { Notice } from "./forms";
import { addText, SpeakNote, useSpokenNote } from "./speak-note";

const channels = [["call", "Call"], ["whatsapp", "WhatsApp"], ["in_person", "In person"]];
type Props = { leadId: string; followUpId?: string; hint: string; button: string; /** The student and parent. Given only when notes can be spoken. */ speak?: string[]; onSaved?: () => void };

/** The note about a call, typed or spoken. */
export function LogForm({ leadId, followUpId, hint, button, speak, onSaved }: Props) {
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState("call");
  const [result, setResult] = useState<{ error?: string; ok?: string; next?: string }>({});
  const [busy, start] = useTransition();
  const spoken = useSpokenNote(speak ?? [], (text) => { setResult({}); setNotes((old) => addText(old, text, 4000)); });

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await logFollowUp(leadId, notes, channel, followUpId);
      setResult(r);
      if (r.ok) { setNotes(""); spoken.reset(); onSaved?.(); }
    });
  }
  return (
    <form id={onSaved ? undefined : "log"} onSubmit={save}>
      {speak && <SpeakNote note={spoken} disabled={busy} />}
      <textarea aria-label="New follow up" className="input" rows={spoken.spoken ? 5 : 3} maxLength={4000} placeholder={speak ? "Or type what the parent said..." : "Enter what the parent said..."} value={notes} disabled={spoken.writing} onChange={(e) => setNotes(e.target.value)} />
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-[#9a9aa2] text-[13px] font-medium" role="group" aria-label="How you spoke">
          {channels.map(([v, label]) => <button key={v} type="button" aria-pressed={channel === v} className={`px-3 py-2 ${channel === v ? "bg-brand text-white" : ""}`} onClick={() => setChannel(v)}>{label}</button>)}
        </div>
        <button className="btn btn-primary" disabled={busy || spoken.busy}>{busy ? "Saving..." : button}</button>
      </div>
      <p className="hint mt-2">{hint}</p>
      {result.error && <Notice kind="error" className="mt-3">{result.error}</Notice>}
      {result.ok && <Notice kind="success" className="mt-3">{result.ok} saved.{result.next && ` The next follow-up is on ${formatDate(result.next)}.`}</Notice>}
    </form>
  );
}
