"use client";
import { useState, useTransition } from "react";
import { Notice } from "@/components/forms";
import { Icon } from "@/components/icons";
import type { FieldErrors } from "@/lib/onboarding";
import { saveStep } from "../../../actions";

export function useStep(collegeId: string | null, step: 1 | 2 | 3 | 4) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const save = (data: unknown, intent: "draft" | "continue") =>
    start(async () => {
      const r = await saveStep(collegeId, step, data, intent);
      setErrors(r?.errors ?? {});
      setError(r?.error ?? "");
      if (r?.errors) requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    });
  return { errors, error, pending, save };
}

export function StepHeading({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mt-7 mb-6"><h1 className="text-[22px] font-bold tracking-tight">{title}</h1><p className="mt-1.5 text-[#4b5568]">{children}</p></div>;
}

export function StepFooter({ error, pending, onDraft, onNext, onSkip, nextLabel = "Save & Continue" }:
  { error: string; pending: boolean; onDraft?: () => void; onNext: () => void; onSkip?: () => void; nextLabel?: string }) {
  return (
    <div className="sticky bottom-0 -mx-4 mt-8 border-t border-[#e3e6ec] bg-white px-4 py-3.5">
      {error && <Notice kind="error" className="mb-3">{error}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onDraft ? <button type="button" className="px-1 py-2 font-medium text-[#4b5568] hover:text-ink" disabled={pending} onClick={onDraft}>Save Draft &amp; Exit</button> : <span />}
        <div className="flex gap-2.5">
          {onSkip && <button type="button" className="btn" disabled={pending} onClick={onSkip}>Skip for Now</button>}
          <button type="button" className="btn btn-navy px-4" disabled={pending} onClick={onNext}>{pending ? "Saving..." : nextLabel}<Icon name="arrow" size={18} /></button>
        </div>
      </div>
    </div>
  );
}
