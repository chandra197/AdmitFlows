import Link from "next/link";
import { Icon } from "./icons";

export function RecordHeader({ back, title, subtitle, children }: { back: string; title: React.ReactNode; subtitle: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-[66px] flex-wrap items-center gap-x-4 gap-y-3 border-b border-[#d9d9de] px-4 py-3 md:px-7">
      <Link href={back} aria-label="Back" className="grid size-9 shrink-0 place-items-center rounded-full border border-[#77777f] hover:bg-neutral-50"><Icon name="back" /></Link>
      <div className="min-w-0 flex-1"><h1 className="truncate text-base font-semibold">{title}</h1><p className="mt-0.5 text-[13.5px] text-muted">{subtitle}</p></div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
