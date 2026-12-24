"use client";
import { useState, useTransition } from "react";
import { readSpokenNote } from "@/app/(workspace)/leads/actions";
import { MAX_SECONDS } from "@/lib/voice-note";
import { Notice } from "./forms";
import { Icon } from "./icons";
import { useRecorder } from "./use-recorder";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** The state of a microphone button for one note box. `names` helps the speech service spell the family's names. */
export function useSpokenNote(names: string[], onText: (text: string) => void) {
  const [error, setError] = useState("");
  const [spoken, setSpoken] = useState(false);
  const [writing, write] = useTransition();
  const mic = useRecorder((parts) => write(async () => {
    const form = new FormData();
    parts.forEach((p) => form.append("part", p, "note"));
    names.forEach((n) => form.append("name", n));
    const r = await readSpokenNote(form).catch(() => ({ error: "The recording did not reach the website. Check your internet and try again, or type the note." }));
    if ("error" in r) { setError(r.error); return; }
    onText(r.text); setSpoken(true);
  }));
  return { mic, writing, spoken, error: mic.error || error, busy: writing || mic.state !== "idle", start: () => { setError(""); mic.start(); }, reset: () => setSpoken(false) };
}

/** Adds what was said below what the box already holds. */
export const addText = (old: string, text: string, max: number) => [old.trim(), text].filter(Boolean).join("\n").slice(0, max);

/** The microphone button. It only writes into the note box. Nothing is saved until the person saves the form. */
export function SpeakNote({ note: { mic, writing, spoken, error, start }, disabled }: { note: ReturnType<typeof useSpokenNote>; disabled?: boolean }) {
  return (
    <div className="mb-2.5" aria-live="polite">
      {mic.state === "recording" ? (
        <div className="flex items-center gap-3 rounded-lg border border-[#e3b1ad] bg-[#fdeeed] px-3 py-2.5">
          <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#b3261e]" aria-hidden="true" />
          <span className="flex-1 text-sm font-medium"><span className="tabular-nums" aria-live="off">{clock(mic.seconds)}</span> Listening...{mic.seconds >= MAX_SECONDS - 15 && <span className="hint block font-normal">Stops at {clock(MAX_SECONDS)}</span>}</span>
          <button type="button" className="btn h-11 px-3!" onClick={mic.cancel}>Cancel</button>
          <button type="button" className="btn btn-primary h-11" onClick={mic.stop}><Icon name="stop" size={18} />Done</button>
        </div>
      ) : (
        <button type="button" className="btn h-11 w-full md:h-10 md:w-auto" disabled={disabled || writing || mic.state === "starting"} onClick={start}>
          <Icon name="mic" size={19} />{writing ? "Writing your note..." : mic.state === "starting" ? "Starting..." : spoken ? "Speak more" : "Speak your note"}
        </button>
      )}
      {mic.state !== "recording" && !writing && <p className="hint mt-1.5">{spoken ? "Check the note before you save. Names and numbers can be heard wrongly." : "Speak in Telugu, Hindi or English. The note is written in English."}</p>}
      {error && <Notice kind="error" className="mt-2.5">{error}</Notice>}
    </div>
  );
}
