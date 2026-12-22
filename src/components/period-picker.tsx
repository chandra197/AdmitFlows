"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { Period } from "@/lib/format";
import { DialogButton } from "./forms";
import { Icon } from "./icons";

export function PeriodPicker({ period, options }: { period: Period; options: ("today" | "week" | "month" | "season")[] }) {
  const router = useRouter();
  const path = usePathname();
  const [from, setFrom] = useState(period.from ?? "");
  const [to, setTo] = useState(period.to ?? "");
  const labels = { today: "Today", week: "This Week", month: "This Month", season: "All Time" };
  return (
    <div className="ml-auto flex items-center gap-2.5">
      <select aria-label="Period" className="input w-auto! md:min-w-[150px]" value={period.key} onChange={(e) => router.push(`${path}?period=${e.target.value}`, { scroll: false })}>
        {options.map((o) => <option key={o} value={o}>{labels[o]}</option>)}
        {period.key === "custom" && <option value="custom">{period.label}</option>}
      </select>
      <DialogButton title="Choose dates" className="grid size-10 shrink-0 place-items-center rounded-full border border-[#9a9aa2] text-[#444]" label={<><Icon name="calendar" /><span className="sr-only">Choose dates</span></>}>
        {(close) => (
          <form onSubmit={(e) => { e.preventDefault(); close(); router.push(`${path}?period=custom&from=${from}&to=${to}`, { scroll: false }); }}>
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">From</span><input type="date" className="input" required value={from} onChange={(e) => setFrom(e.target.value)} /></label>
              <label><span className="label">To</span><input type="date" className="input" required value={to} onChange={(e) => setTo(e.target.value)} /></label>
            </div>
            <div className="mt-5 flex justify-end"><button className="btn btn-primary">Show</button></div>
          </form>
        )}
      </DialogButton>
    </div>
  );
}
