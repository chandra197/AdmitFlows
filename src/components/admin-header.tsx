import Link from "next/link";
import { AdmitFlowsBrand } from "./brand";

export function AdminHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="relative flex min-h-[68px] items-center justify-center border-b border-[#e3e6ec] px-4">
      <Link href="/admin" aria-label="AdmitFlows colleges"><AdmitFlowsBrand size={24} /></Link>
      {children && <div className="absolute right-4 md:right-7">{children}</div>}
    </header>
  );
}
