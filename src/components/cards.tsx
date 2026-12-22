import Link from "next/link";
import { formatNumber } from "@/lib/format";

type Card = { label: string; short?: string; value: number | string; href?: string; note?: string };

export function Cards({ items }: { items: Card[] }) {
  return (
    <div className="mt-3.5 mb-6 grid grid-cols-3 gap-2 md:mt-5 md:mb-9 md:gap-5">
      {items.map((c) => {
        const inside = (
          <><span className="block text-xs text-[#3c3c43] md:text-base"><span className="md:hidden">{c.short ?? c.label}</span><span className="hidden md:inline">{c.label}</span></span>
            <b className="mt-0.5 block text-[23px] font-bold tracking-tight md:mt-2 md:text-[34px] md:leading-tight">{typeof c.value === "number" ? formatNumber(c.value) : c.value}</b>
            {c.note && <span className="hint mt-0.5 block text-[11.5px] md:text-[13px]">{c.note}</span>}</>
        );
        const style = "card block p-2.5 shadow-xs md:min-h-[118px] md:px-6 md:py-5";
        return c.href ? <Link key={c.label} href={c.href} className={`${style} hover:border-brand hover:bg-tint`}>{inside}</Link> : <div key={c.label} className={style}>{inside}</div>;
      })}
    </div>
  );
}
