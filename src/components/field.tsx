"use client";
import { useId } from "react";

type InputProps = { id: string; className: string; "aria-invalid": boolean; "aria-describedby"?: string };

/** A label, an input, and room for a hint or an error under it. */
export function Field({ label, error, hint, className, children }:
  { label: string; error?: string; hint?: string; className?: string; children: (props: InputProps) => React.ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>{label}</label>
      {children({ id, className: "input", "aria-invalid": !!error, "aria-describedby": note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={`mt-1 text-[12.5px] ${error ? "text-danger" : "text-muted"}`}>{note}</p>}
    </div>
  );
}
