"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_SECONDS, PART_SECONDS } from "@/lib/voice-note";

const TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

function problem(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "The microphone is blocked. Allow it for this website in your browser's settings, or type the note.";
  if (name === "NotFoundError") return "No microphone was found. Please type the note.";
  return "The microphone could not start. Close anything else that is using it and try again, or type the note.";
}

/**
 * Records from the microphone. The speech service takes 30 seconds at a time, so a new part starts
 * every 25 seconds, just before the old one stops, and no word is lost in between.
 */
export function useRecorder(onDone: (parts: Blob[]) => void) {
  const [state, setState] = useState<"idle" | "starting" | "recording">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const session = useRef<{ stop: (keep: boolean) => void } | null>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; session.current?.stop(false); }; }, []);

  const start = useCallback(async () => {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setError("This browser can't record. Please type the note."); return; }
    setState("starting");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } }); }
    catch (e) { if (alive.current) { setState("idle"); setError(problem(e)); } return; }
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (!alive.current) { release(); return; }
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const parts: Promise<Blob>[] = [];
    const record = () => {
      const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32_000 }), chunks: Blob[] = [];
      parts.push(new Promise((resolve) => {
        recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || mimeType }));
      }));
      recorder.start();
      return recorder;
    };
    let current: MediaRecorder;
    try { current = record(); } catch (e) { release(); setState("idle"); setError(problem(e)); return; }
    const began = Date.now();
    let partBegan = began;
    const timer = setInterval(() => {
      const now = Date.now();
      setSeconds(Math.floor((now - began) / 1000));
      if (now - began >= MAX_SECONDS * 1000) { stop(true); return; }
      if (now - partBegan >= PART_SECONDS * 1000) { const old = current; current = record(); partBegan = now; old.stop(); }
    }, 250);
    async function stop(keep: boolean) {
      if (session.current !== mine) return;
      session.current = null;
      clearInterval(timer);
      if (current.state !== "inactive") current.stop();
      const blobs = await Promise.all(parts);
      release();
      if (!alive.current) return;
      setState("idle");
      if (keep) done.current(blobs.filter((b) => b.size > 0));
    }
    const mine = { stop };
    session.current = mine;
    // A phone call or another program can take the microphone away. Keep what was said until then.
    stream.getAudioTracks()[0].addEventListener("ended", () => stop(true));
    setSeconds(0);
    setState("recording");
  }, []);

  return { state, seconds, error, start, stop: () => session.current?.stop(true), cancel: () => session.current?.stop(false) };
}
