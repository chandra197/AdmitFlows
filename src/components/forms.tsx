"use client";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "./icons";

export function SubmitButton({ children, className = "btn btn-primary", pendingText = "Saving...", disabled, ...rest }:
  { children: React.ReactNode; className?: string; pendingText?: string; disabled?: boolean } & Pick<React.ComponentProps<"button">, "name" | "value" | "form">) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending || disabled} {...rest}>{pending ? pendingText : children}</button>;
}

export function PasswordInput(props: React.ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input {...props} type={shown ? "text" : "password"} className={`input pr-11 ${props.className ?? ""}`} />
      <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-[#444]"><Icon name="eye" /></button>
    </span>
  );
}

export function Notice({ kind = "info", children, className = "" }: { kind?: "info" | "error" | "success" | "warn"; children: React.ReactNode; className?: string }) {
  const style = { info: "bg-tint text-ink", error: "bg-[#fdeeed] text-[#8f1d17]", success: "bg-[#eaf6ed] text-[#1c5a30]", warn: "border border-[#ecd296] bg-[#fff6e0] text-[#7a4b00]" }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-lg px-4 py-3 text-sm leading-normal ${style} ${className}`}>
      <Icon name={kind === "success" ? "check" : "info"} className="mt-px shrink-0" /><div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function CopyButton({ text, children = "Copy", className = "btn" }: { text: string; children?: React.ReactNode; className?: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setState("done"); } catch { setState("failed"); }
    setTimeout(() => setState(""), 2500);
  }
  return <button type="button" className={className} onClick={copy}><Icon name={state === "done" ? "check" : "copy"} size={17} />{state === "done" ? "Copied" : state === "failed" ? "Select and copy by hand" : children}</button>;
}

/** A button that opens a small window. Pass a function as children to close it from inside. */
export function DialogButton({ label, title, className = "btn", children, defaultOpen = false }:
  { label: React.ReactNode; title: string; className?: string; defaultOpen?: boolean; children: React.ReactNode | ((close: () => void) => React.ReactNode) }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
      {open && <Dialog title={title} onClose={() => setOpen(false)}>{typeof children === "function" ? children(() => setOpen(false)) : children}</Dialog>}
    </>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title}
      className="m-auto max-h-[92dvh] w-[min(94vw,520px)] overflow-y-auto rounded-xl p-5 whitespace-normal shadow-2xl backdrop:bg-black/45 md:p-6">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <button type="button" aria-label="Close" className="-mt-1 -mr-1 grid size-9 place-items-center rounded-md hover:bg-neutral-100" onClick={onClose}><Icon name="close" /></button>
      </div>
      {children}
    </dialog>
  );
}
