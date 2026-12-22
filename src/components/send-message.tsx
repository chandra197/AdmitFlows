"use client";
import { useState, useTransition } from "react";
import { finishMessage } from "@/app/(workspace)/leads/actions";
import { displayPhone, whatsAppLink } from "@/lib/phone";
import { Icon } from "./icons";

/** Opens WhatsApp with the message written, then asks whether it was really sent. */
export function SendMessage({ id, phone, text }: { id: string; phone: string; text: string }) {
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const finish = (r: "sent" | "skipped") => start(async () => { const out = await finishMessage(id, r); setError(out.error ?? ""); });
  return (
    <div>
      <p className="rounded-lg bg-[#f3f5f4] px-3.5 py-3 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap">{text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {opened ? (
          <>
            <span className="font-medium">Did you press Send in WhatsApp?</span>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => finish("sent")}>Yes, sent</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setOpened(false)}>Not yet</button>
          </>
        ) : (
          <>
            <a href={whatsAppLink(phone, text)} target="_blank" rel="noopener noreferrer" className="btn btn-primary" onClick={() => setOpened(true)}><Icon name="whatsapp" size={17} />Send on WhatsApp</a>
            <button type="button" className="btn" disabled={busy} onClick={() => finish("skipped")}>Skip</button>
            <span className="hint">To {displayPhone(phone)}</span>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-danger" role="alert">{error}</p>}
    </div>
  );
}
