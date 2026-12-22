"use client";
import { useState, useTransition } from "react";
import type { Result } from "./actions";

/** Runs a settings action and keeps what it answered, for the notice under the form. */
export function useSave() {
  const [result, setResult] = useState<Result>({});
  const [busy, start] = useTransition();
  const run = (action: () => Promise<Result>, then?: (r: Result) => void) => {
    setResult({});
    start(async () => {
      const r = await action();
      setResult(r);
      if (!r.error) then?.(r);
    });
  };
  return { result, busy, run };
}
