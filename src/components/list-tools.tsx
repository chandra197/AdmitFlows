"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "./icons";

/** The address we asked for but that isn't showing yet. Without it, two quick changes undo each other. */
let asked: { path: string; search: string; at: number } | null = null;

function useParamSetter() {
  const router = useRouter();
  const path = usePathname();
  const shown = useSearchParams().toString();
  const [busy, start] = useTransition();
  useEffect(() => { if (asked?.search === shown) asked = null; }, [shown]);
  const set = (name: string, value: string) => {
    const waiting = asked && asked.path === path && Date.now() - asked.at < 5000;
    const next = new URLSearchParams(waiting ? asked!.search : window.location.search);
    if (value) next.set(name, value); else next.delete(name);
    next.delete("page");
    asked = { path, search: next.toString(), at: Date.now() };
    start(() => router.replace(`${path}?${next}`, { scroll: false }));
  };
  return { set, busy };
}

export function SearchBox({ name, label, className, icon }: { name: string; label: string; className?: string; icon?: boolean }) {
  const params = useSearchParams();
  const { set, busy } = useParamSetter();
  const current = params.get(name) ?? "";
  const [value, setValue] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const typed = useRef(current);
  // Follow the address when it changes for another reason, such as Clear filters.
  useEffect(() => { if (current !== typed.current) { typed.current = current; setValue(current); } }, [current]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function change(v: string) {
    setValue(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { typed.current = v.trim(); set(name, v.trim()); }, 350);
  }
  const input = <input type="search" aria-label={label} aria-busy={busy} placeholder="Search" value={value} onChange={(e) => change(e.target.value)} className={className ?? "h-[29px] w-full min-w-14 rounded-[5px] border border-[#a9a9b0] px-2 text-xs font-normal"} />;
  if (!icon) return input;
  return <span className="relative block w-full md:w-[250px]"><Icon name="search" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#6a6a72]" />{input}</span>;
}

export function FilterSelect({ name, label, options }: { name: string; label: string; options: { value: string; label: string }[] }) {
  const params = useSearchParams();
  const { set } = useParamSetter();
  return (
    <label className="block"><span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <select className="input" value={params.get(name) ?? ""} onChange={(e) => set(name, e.target.value)}><option value="">All</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
  );
}

export function FilterPanel({ names, children }: { names: string[]; children: React.ReactNode }) {
  const params = useSearchParams();
  const path = usePathname();
  const active = names.filter((n) => params.get(n)).length;
  const [open, setOpen] = useState(false);
  const scope = params.get("scope");
  return (
    <>
      <button type="button" className="relative grid size-10 shrink-0 place-items-center rounded-md text-[#444] hover:bg-neutral-100" aria-label={`Filters${active ? `, ${active} on` : ""}`} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="filter" size={23} />
        {active > 0 && <span className="absolute top-0.5 right-0.5 grid size-4 place-items-center rounded-full bg-brand text-[10px] font-semibold text-white">{active}</span>}</button>
      {open && <div className="card order-last grid w-full grid-cols-2 items-end gap-3 p-4 md:grid-cols-6">{children}<Link href={`${path}${scope ? `?scope=${scope}` : ""}`} className="btn">Clear filters</Link></div>}
    </>
  );
}

export function ScopeToggle({ scope }: { scope: "mine" | "team" }) {
  const { set } = useParamSetter();
  return (
    <div className="inline-flex h-10 overflow-hidden rounded-md border border-[#9a9aa2] text-[13px] font-medium" role="group" aria-label="Whose records">
      {(["mine", "team"] as const).map((s) => <button key={s} type="button" aria-pressed={scope === s} className={`px-3.5 ${scope === s ? "bg-brand text-white" : "bg-white"}`} onClick={() => set("scope", s)}>{s === "mine" ? "Mine" : "Whole team"}</button>)}
    </div>
  );
}

export function Pager({ page, size, total }: { page: number; size: number; total: number }) {
  const params = useSearchParams();
  const path = usePathname();
  const link = (p: number) => { const n = new URLSearchParams(params); n.set("page", String(p)); return `${path}?${n}`; };
  const from = total ? (page - 1) * size + 1 : 0;
  const arrow = "grid size-9 place-items-center rounded-md";
  return (
    <div className="flex items-center justify-center gap-2 border-t border-[#dedee2] py-1 text-[13px] text-[#444]">
      {page > 1 ? <Link className={`${arrow} hover:bg-neutral-100`} href={link(page - 1)} aria-label="Previous page"><Icon name="back" /></Link> : <span className={`${arrow} text-[#bbb]`}><Icon name="back" /></span>}
      {from} to {Math.min(page * size, total)} of {total}
      {page * size < total ? <Link className={`${arrow} hover:bg-neutral-100`} href={link(page + 1)} aria-label="Next page"><Icon name="next" /></Link> : <span className={`${arrow} text-[#bbb]`}><Icon name="next" /></span>}
    </div>
  );
}
