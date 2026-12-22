"use client";
import { setDeleted } from "../../leads/actions";
import { useSave } from "../use-save";

export function RestoreButton({ id, number }: { id: string; number: string }) {
  const { result, busy, run } = useSave();
  return <span>{result.error && <span role="alert" className="mr-3 text-danger">{result.error}</span>}<button type="button" className="btn" aria-label={`Restore ${number}`} disabled={busy} onClick={() => run(() => setDeleted(id, false))}>Restore</button></span>;
}
