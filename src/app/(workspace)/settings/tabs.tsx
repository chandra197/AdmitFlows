"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const tabs = [["staff", "Staff & PINs"], ["statuses", "Admission Statuses"], ["courses", "Courses & Batches"], ["branding", "Branding & Brochure"], ["messages", "Message Templates"], ["college", "College & Password"], ["deleted", "Deleted Leads"], ["pin", "My PIN"]];

export function SettingsTabs() {
  const path = usePathname();
  const bar = useRef<HTMLElement>(null);
  // On a phone the bar scrolls sideways, so bring the open tab into view.
  useEffect(() => { const on = bar.current?.querySelector<HTMLElement>("[aria-current]"); if (on) bar.current!.scrollLeft = on.offsetLeft - 16; }, [path]);
  return <nav ref={bar} aria-label="Settings" className="relative -mx-4 mt-4 flex gap-1 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0">{tabs.map(([key, label]) => { const on = path === `/settings/${key}`; return <Link key={key} href={`/settings/${key}`} aria-current={on ? "page" : undefined} className={`-mb-px border-b-2 px-3 py-2.5 font-medium whitespace-nowrap ${on ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>{label}</Link>; })}</nav>;
}
