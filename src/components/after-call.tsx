"use client";
import { useEffect, useState } from "react";
import { callContext } from "@/app/(workspace)/leads/actions";
import { Dialog } from "./forms";
import { LogForm } from "./log-form";

type Call = { lead: string; followUp?: string; at: number; left?: boolean };
const KEY = "admitflows-call", TWO_HOURS = 2 * 60 * 60_000;
const load = (): Call | null => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; } };
const store = (call: Call | null) => { try { if (call) sessionStorage.setItem(KEY, JSON.stringify(call)); else sessionStorage.removeItem(KEY); } catch { /* Private windows may refuse. Then nobody is asked. */ } };

/** Asks "How did the call go?" when someone taps Call, leaves for the phone's dialer and comes back. */
export function AfterCall() {
  const [ask, setAsk] = useState<(Call & { context: NonNullable<Awaited<ReturnType<typeof callContext>>> }) | null>(null);
  useEffect(() => {
    let current = true;
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.<HTMLElement>("[data-call]");
      if (link) store({ lead: link.dataset.call!, followUp: link.dataset.followUp, at: Date.now() });
    };
    const back = () => {
      const call = load();
      // The page was never left, so the call was not made.
      if (!call?.left) return;
      store(null);
      if (Date.now() - call.at > TWO_HOURS) return;
      callContext(call.lead).then((context) => { if (current && context) setAsk({ ...call, context }); }).catch(() => {});
    };
    const onChange = () => {
      const call = load();
      if (document.visibilityState === "visible") back(); else if (call) store({ ...call, left: true });
    };
    back(); // The phone may have closed the page during the call and opened it again.
    document.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onChange);
    return () => { current = false; document.removeEventListener("click", onClick); document.removeEventListener("visibilitychange", onChange); };
  }, []);
  if (!ask) return null;
  return (
    <Dialog key={ask.at} title="How did the call go?" onClose={() => setAsk(null)}>
      <p className="-mt-2 mb-4 text-muted">{ask.context.student} · {ask.context.number}</p>
      <LogForm leadId={ask.lead} followUpId={ask.followUp} speak={[ask.context.student, ask.context.parent]} button="Save" hint="No answer? Type a word or two, or close this window." onSaved={() => setTimeout(() => setAsk(null), 1800)} />
    </Dialog>
  );
}
