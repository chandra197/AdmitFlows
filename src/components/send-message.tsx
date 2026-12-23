"use client";
import { useState, useSyncExternalStore, useTransition } from "react";
import { finishMessage } from "@/app/(workspace)/leads/actions";
import { displayPhone, whatsAppLink } from "@/lib/phone";
import { Icon } from "./icons";

export type Attachment = { label: string; fileName: string; url: string };

// Kept for the whole visit, so a list of messages fetches each PDF once.
const loaded = new Map<string, Promise<File>>();
function load({ url, fileName }: Attachment): Promise<File> {
  let file = loaded.get(url);
  if (!file) {
    file = fetch(url).then(async (r) => { if (!r.ok) throw new Error(`PDF answered ${r.status}`); return new File([await r.blob()], fileName, { type: "application/pdf" }); });
    file.catch(() => loaded.delete(url));
    loaded.set(url, file);
  }
  return file;
}

/** Phones can hand files to WhatsApp. On a computer the PDFs are downloaded and dropped into the chat. */
function canShareFiles() {
  try { return matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] }); } catch { return false; }
}
const never = () => () => {};

/** Opens WhatsApp with the message written, sends the PDFs as files, then asks whether it was really sent. */
export function SendMessage({ id, phone, parent, text, files }: { id: string; phone: string; parent: string; text: string; files: Attachment[] }) {
  const [opened, setOpened] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, start] = useTransition();
  const shares = useSyncExternalStore(never, canShareFiles, () => false);
  const finish = (r: "sent" | "skipped") => start(async () => { const out = await finishMessage(id, r); setError(out.error ?? ""); });

  async function share() {
    setError(""); setNote(""); setLoading(true);
    let ready: File[];
    try { ready = await Promise.all(files.map(load)); } catch { setError("The PDFs could not be loaded. Check the internet connection and try again."); return; } finally { setLoading(false); }
    try { await navigator.share({ files: ready }); setOpened(true); } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      // The browser only shares right after a tap, and a slow download can take longer than that.
      if (name === "NotAllowedError") setNote("The PDFs are ready now. Tap Send PDFs again.");
      else if (name !== "AbortError") setError("This phone could not share the PDFs. Please try again.");
    }
  }

  const sendText = <a href={whatsAppLink(phone, text)} target="_blank" rel="noopener noreferrer" className="btn btn-primary" onClick={() => { setOpened(true); if (shares) files.forEach((f) => void load(f).catch(() => {})); }}><Icon name="whatsapp" size={17} />{files.length ? "Send message" : "Send on WhatsApp"}</a>;
  return (
    <div>
      <p className="rounded-lg bg-[#f3f5f4] px-3.5 py-3 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap">{text}</p>
      {files.length > 0 && (
        <ol className="mt-3 space-y-3">
          <li className="flex flex-wrap items-center gap-2.5"><Step n={1} />{sendText}<span className="hint basis-full pl-8.5 sm:basis-auto sm:pl-0">To {displayPhone(phone)}</span></li>
          <li className="flex flex-wrap items-center gap-2.5"><Step n={2} />
            {shares
              ? <button type="button" className="btn" disabled={loading} onClick={share}><Icon name="file" size={17} />{loading ? "Getting the PDFs..." : files.length > 1 ? "Send PDFs" : `Send ${files[0].label} PDF`}</button>
              : files.map((f) => <a key={f.url} href={`${f.url}?download=${encodeURIComponent(f.fileName)}`} className="btn"><Icon name="download" size={17} />{f.label} PDF</a>)}
            <span className="hint basis-full pl-8.5 sm:basis-auto sm:pl-0">{shares ? `Choose WhatsApp, then ${parent}. After step 1, that chat is at the top.` : "Download, then drag the PDFs into the WhatsApp chat."}</span>
          </li>
        </ol>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        {opened ? (
          <>
            <span className="font-medium">{files.length ? "Did you send the message and the PDFs?" : "Did you press Send in WhatsApp?"}</span>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => finish("sent")}>Yes, sent</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setOpened(false)}>Not yet</button>
          </>
        ) : (
          <>
            {!files.length && sendText}
            <button type="button" className="btn" disabled={busy} onClick={() => finish("skipped")}>Skip</button>
            {!files.length && <span className="hint">To {displayPhone(phone)}</span>}
          </>
        )}
      </div>
      {note && <p className="mt-2 font-medium" role="status">{note}</p>}
      {error && <p className="mt-2 text-danger" role="alert">{error}</p>}
    </div>
  );
}

const Step = ({ n }: { n: number }) => <span className="grid size-6 shrink-0 place-items-center rounded-full bg-tint text-[13px] font-semibold text-brand" aria-hidden="true">{n}</span>;
