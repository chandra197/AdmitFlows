"use client";
import { useRef, useState, useTransition } from "react";
import { Icon } from "./icons";

type Upload = (kind: string, form: FormData) => Promise<{ path: string } | { error: string }>;

/** Uploads as soon as a file is chosen or dropped, then hands back its path. */
export function useUpload(kind: string, upload: Upload, onDone: (path: string, file: File) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const send = (file?: File) => {
    if (!file) return;
    setError("");
    if (file.size > 11 * 1024 * 1024) return setError("This file is too large.");
    start(async () => {
      const form = new FormData();
      form.set("file", file);
      try {
        const r = await upload(kind, form);
        if ("error" in r) setError(r.error); else onDone(r.path, file);
      } catch { setError("The upload didn't work. Please try again."); }
    });
  };
  const field = (label: string) => (
    <input ref={input} type="file" aria-label={label} className="sr-only" tabIndex={-1} accept={kind === "logo" || kind === "photo" ? "image/png,image/jpeg,image/webp" : "application/pdf"}
      onChange={(e) => { send(e.target.files?.[0]); e.target.value = ""; }} />
  );
  return { open: () => input.current?.click(), send, busy, error, field };
}

export function PdfPicker({ kind, title, max, value, upload, onChange }:
  { kind: "brochure" | "fees"; title: string; max: string; value: string | null; upload: Upload; onChange: (path: string | null) => void }) {
  const [name, setName] = useState("");
  const u = useUpload(kind, upload, (path, file) => { onChange(path); setName(file.name); });
  return (
    <div>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); u.send(e.dataTransfer.files[0]); }}
        className="flex items-center gap-3 rounded-lg border border-dashed border-[#a9b4c6] bg-[#f8fafc] px-3.5 py-3">
        <Icon name={value ? "check" : "file"} size={24} className={`shrink-0 ${value ? "text-[#1f7a3a]" : "text-[#4b5568]"}`} />
        <div className="min-w-0 flex-1">
          <div className="font-medium">{title}</div>
          <div className="truncate text-[12.5px] text-muted">
            {u.busy ? "Uploading..." : value ? <>{name || "PDF uploaded"} · <button type="button" className="link" onClick={u.open}>Replace</button> · <button type="button" className="link" onClick={() => { onChange(null); setName(""); }}>Remove</button></>
              : <>Drag &amp; drop PDF here, or <button type="button" className="link" onClick={u.open}>browse</button> (Max {max})</>}
          </div>
        </div>
        {u.field(title)}
      </div>
      {u.error && <p className="mt-1 text-[12.5px] text-danger" role="alert">{u.error}</p>}
    </div>
  );
}

export function ImagePicker({ kind, value, preview, upload, onChange, children }:
  { kind: "logo" | "photo"; value: string | null; preview: (src: string | null) => React.ReactNode; upload: Upload; onChange: (path: string) => void; children: string }) {
  const [local, setLocal] = useState<string | null>(null);
  const u = useUpload(kind, upload, (path, file) => { onChange(path); setLocal(URL.createObjectURL(file)); });
  return (
    <div>
      <div className="flex items-center gap-3">
        {preview(local)}
        <button type="button" onClick={u.open} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand"><Icon name="upload" size={16} />{u.busy ? "Uploading..." : value ? "Change" : "Upload"} {children}</button>
        {u.field(`${children} file`)}
      </div>
      {u.error && <p className="mt-1 text-[12.5px] text-danger" role="alert">{u.error}</p>}
    </div>
  );
}
