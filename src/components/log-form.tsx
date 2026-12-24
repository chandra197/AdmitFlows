"use client";
import { useState, useTransition } from "react";
import { logFollowUp, readSpokenNote, saveCallNote } from "@/app/(workspace)/leads/actions";
import { formatDate } from "@/lib/format";
import { MAX_SECONDS, type NoteChanges, type VoiceContext } from "@/lib/voice-note";
import { Notice } from "./forms";
import { Icon } from "./icons";
import { NoteCheck } from "./note-check";
import { useRecorder } from "./use-recorder";

const channels = [["call", "Call"], ["whatsapp", "WhatsApp"], ["in_person", "In person"]];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
type Props = { leadId: string; followUpId?: string; hint: string; button: string; voice?: VoiceContext; onSaved?: () => void };

/** The note about a call. With `voice`, it can be spoken: the form fills itself in, and is saved only after a check. */
export function LogForm({ leadId, followUpId, hint, button, voice, onSaved }: Props) {
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState("call");
  const [result, setResult] = useState<{ error?: string; ok?: string; next?: string }>({});
  // What the recording was turned into, with the note that was typed before it.
  const [spoken, setSpoken] = useState<{ heard: string; plain: boolean; typed: string; changes: NoteChanges } | null>(null);
  const [busy, start] = useTransition();
  const [reading, read] = useTransition();
  const mic = useRecorder((parts) => read(async () => {
    const form = new FormData();
    parts.forEach((p) => form.append("part", p, "note"));
    const typed = spoken ? spoken.typed : notes;
    const r = await readSpokenNote(leadId, form).catch(() => ({ error: "The recording did not reach the website. Check your internet and try again, or type the note." }));
    if ("error" in r) { setResult({ error: r.error }); return; }
    setNotes([typed.trim(), r.draft.notes].filter(Boolean).join("\n").slice(0, 4000));
    if (r.draft.channel) setChannel(r.draft.channel);
    setSpoken({ heard: r.heard, plain: r.plain, typed, changes: r.draft.changes });
  }));
  const recording = mic.state === "recording", waiting = mic.state === "starting" || reading;

  function save(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = spoken ? await saveCallNote(leadId, notes, channel, Object.fromEntries(Object.entries(spoken.changes).filter(([, v]) => v !== "")), followUpId) : await logFollowUp(leadId, notes, channel, followUpId);
      setResult(r);
      if (r.ok) { setNotes(""); setSpoken(null); onSaved?.(); }
    });
  }
  return (
    <form id={onSaved ? undefined : "log"} onSubmit={save}>
      {voice && (
        <div className="mb-3" aria-live="polite">
          {recording ? (
            <div className="flex items-center gap-3 rounded-lg border border-[#e3b1ad] bg-[#fdeeed] px-3 py-2.5">
              <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#b3261e]" aria-hidden="true" />
              <span className="flex-1 text-sm font-medium"><span className="tabular-nums" aria-live="off">{clock(mic.seconds)}</span> Listening...{mic.seconds >= MAX_SECONDS - 15 && <span className="hint block font-normal">Stops at {clock(MAX_SECONDS)}</span>}</span>
              <button type="button" className="btn h-11 px-3!" onClick={mic.cancel}>Cancel</button>
              <button type="button" className="btn btn-primary h-11" onClick={mic.stop}><Icon name="stop" size={18} />Done</button>
            </div>
          ) : (
            <button type="button" className={`btn h-12 w-full text-[15px]! md:h-11 md:w-auto ${spoken ? "" : "btn-primary"}`} disabled={waiting || busy} onClick={() => { setResult({}); mic.start(); }}>
              <Icon name="mic" size={20} />{reading ? "Writing your note..." : mic.state === "starting" ? "Starting..." : spoken ? "Record again" : "Speak your note"}
            </button>
          )}
          {!recording && !spoken && !reading && <p className="hint mt-1.5">Say what the parent told you, in Telugu, Hindi or English. The parent&apos;s voice is not recorded.</p>}
          {mic.error && <Notice kind="error" className="mt-2.5">{mic.error}</Notice>}
        </div>
      )}
      {spoken && <Notice kind="info" className="mb-3">{spoken.plain ? "This is what was heard, word for word. Check it before you save." : "Check this before you save. Names and numbers can be heard wrongly."}</Notice>}
      <textarea aria-label="New follow up" className="input" rows={spoken ? 5 : 3} maxLength={4000} placeholder={voice ? "Or type what the parent said..." : "Enter what the parent said..."} value={notes} disabled={reading} onChange={(e) => setNotes(e.target.value)} />
      {spoken && voice && <NoteCheck voice={voice} changes={spoken.changes} onChange={(changes) => setSpoken({ ...spoken, changes })} />}
      {spoken && !spoken.plain && <details className="mt-3 text-[13px]"><summary className="link">What was heard</summary><p className="mt-1.5 whitespace-pre-wrap text-muted">{spoken.heard}</p></details>}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-[#9a9aa2] text-[13px] font-medium" role="group" aria-label="How you spoke">
          {channels.map(([v, label]) => <button key={v} type="button" aria-pressed={channel === v} className={`px-3 py-2 ${channel === v ? "bg-brand text-white" : ""}`} onClick={() => setChannel(v)}>{label}</button>)}
        </div>
        <span className="flex gap-2">
          {spoken && <button type="button" className="btn" disabled={busy || recording || waiting} onClick={() => { setNotes(spoken.typed); setSpoken(null); setResult({}); }}>Discard</button>}
          <button className="btn btn-primary" disabled={busy || recording || waiting}>{busy ? "Saving..." : button}</button>
        </span>
      </div>
      {!spoken && <p className="hint mt-2">{hint}</p>}
      {result.error && <Notice kind="error" className="mt-3">{result.error}</Notice>}
      {result.ok && <Notice kind="success" className="mt-3">{result.ok} saved.{result.next && ` The next follow-up is on ${formatDate(result.next)}.`}</Notice>}
    </form>
  );
}
