"use client";
import { useState } from "react";
import { addStatus, editStatus, moveStatus } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Status = { id: string; name: string; category: string; is_active: boolean };
const kind: Record<string, string> = { open: "Follow-ups continue", admitted: "Counts as admitted", lost: "Counts as lost" };

export function StatusList({ statuses }: { statuses: Status[] }) {
  const { result, busy, run } = useSave();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const open = statuses.filter((s) => s.category === "open");
  return (
    <>
      <p className="max-w-2xl text-muted">These are the stages a lead goes through, in order. Rename them to match how your college works. A hidden status can&apos;t be chosen any more, and leads that already have it keep it.</p>
      <ul className="card mt-5 divide-y divide-[#dedee2]">
        {statuses.map((s) => {
          const place = open.findIndex((o) => o.id === s.id);
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <span className="flex w-14 gap-1">{place >= 0 && <>
                <button type="button" className="size-7 rounded border border-line disabled:opacity-30" disabled={busy || place === 0} aria-label={`Move ${s.name} up`} onClick={() => run(() => moveStatus(s.id, -1))}>↑</button>
                <button type="button" className="size-7 rounded border border-line disabled:opacity-30" disabled={busy || place === open.length - 1} aria-label={`Move ${s.name} down`} onClick={() => run(() => moveStatus(s.id, 1))}>↓</button></>}</span>
              {editing?.id === s.id ? (
                <form className="flex flex-1 flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(() => editStatus(s.id, { name: editing.name }), () => setEditing(null)); }}>
                  <input autoFocus aria-label="Status name" maxLength={60} className="input max-w-64" value={editing.name} onChange={(e) => setEditing({ id: s.id, name: e.target.value })} />
                  <button className="btn btn-primary" disabled={busy}>Save</button><button type="button" className="btn" onClick={() => setEditing(null)}>Cancel</button>
                </form>
              ) : <>
                <span className={`min-w-0 flex-1 basis-40 ${s.is_active ? "" : "text-muted"}`}><b className="font-semibold">{s.name}</b>{!s.is_active && " (hidden)"}<span className="hint block">{kind[s.category]}</span></span>
                <button type="button" className="link" aria-label={`Rename ${s.name}`} onClick={() => setEditing({ id: s.id, name: s.name })}>Rename</button>
                <button type="button" className="link" aria-label={`${s.is_active ? "Hide" : "Show"} ${s.name}`} disabled={busy} onClick={() => run(() => editStatus(s.id, { is_active: !s.is_active }))}>{s.is_active ? "Hide" : "Show"}</button></>}
            </li>
          );
        })}
      </ul>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); run(() => addStatus(name), () => setName("")); }}>
        <input aria-label="New status" placeholder="New status, such as Hostel Visit" maxLength={60} className="input max-w-72" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={busy || !name.trim()}>Add status</button>
      </form>
      <ResultNotice result={result} />
    </>
  );
}
