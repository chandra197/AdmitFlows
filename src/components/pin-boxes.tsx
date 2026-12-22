"use client";
import { useEffect, useRef } from "react";

/** One hidden number field drawn as separate boxes, so phones show their own number pad. */
export function PinBoxes({ label, length, value, onChange, onComplete, autoFocus, disabled, invalid, keypad }: {
  label: string; length: number; value: string; onChange: (v: string) => void; onComplete?: (v: string) => void;
  autoFocus?: boolean; disabled?: boolean; invalid?: boolean; keypad?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  // On phones the number keys below are used, so the phone's own keyboard stays closed.
  useEffect(() => {
    const usesKeypad = keypad && window.matchMedia("(max-width: 767px)").matches;
    if (autoFocus && !disabled && !usesKeypad) ref.current?.focus({ preventScroll: true });
  }, [autoFocus, disabled, keypad]);
  function update(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, length);
    if (digits === value) return;
    onChange(digits);
    if (digits.length === length) onComplete?.(digits);
  }
  return (
    <>
      <div className={`relative mt-2.5 flex justify-center ${length > 4 ? "gap-2.5" : "gap-3.5"}`}>
        {Array.from({ length }, (_, i) => (
          <span key={i} aria-hidden="true" className={`grid place-items-center rounded-[10px] border-[1.5px] ${length > 4 ? "h-[56px] w-[44px] sm:h-[60px] sm:w-[50px]" : "h-[66px] w-[58px]"} ${invalid ? "border-[#b3261e]" : i === value.length && !disabled ? "border-2 border-brand" : "border-[#9a9aa2]"}`}>
            {i < value.length && <span className="size-[13px] rounded-full bg-ink" />}
          </span>
        ))}
        <input ref={ref} aria-label={label} aria-invalid={invalid} type="password" inputMode="numeric" autoComplete="off" data-1p-ignore data-lpignore="true" maxLength={length} value={value} disabled={disabled}
          onChange={(e) => update(e.target.value)} className={`absolute inset-0 cursor-pointer text-base opacity-0 ${keypad ? "max-md:pointer-events-none" : ""}`} />
      </div>
      {keypad && (
        <div className="mt-6 grid w-[310px] max-w-full grid-cols-3 gap-2.5 md:hidden">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k) => k === "" ? <span key="gap" /> : (
            <button key={k} type="button" disabled={disabled} aria-label={k === "del" ? "Delete last digit" : k} onClick={() => update(k === "del" ? value.slice(0, -1) : value + k)}
              className="h-14 rounded-[10px] border border-line text-[23px] font-medium active:bg-tint">{k === "del" ? "⌫" : k}</button>
          ))}
        </div>
      )}
    </>
  );
}
