import type { Metadata } from "next";
import Link from "next/link";
import { AdminHeader } from "@/components/admin-header";
import { formatDate, formatNumber } from "@/lib/format";
import { requirePlatformAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase";
import { adminSignOut } from "./actions";

export const metadata: Metadata = { title: "Colleges" };
const badge: Record<string, string> = { active: "bg-[#eaf6ed] text-[#1c5a30]", draft: "bg-[#eef1f6] text-[#3a4660]", suspended: "bg-[#fdeeed] text-[#8f1d17]" };

export default async function CollegesPage() {
  await requirePlatformAdmin();
  const { data, error } = await serviceDb().from("platform_college_list").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const active = data.filter((c) => c.status === "active").length;
  return (
    <>
      <AdminHeader><form action={adminSignOut}><button className="text-[13.5px] font-medium text-muted hover:text-ink">Sign out</button></form></AdminHeader>
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="h2">Colleges</h1><p className="hint mt-1">{active} active of {data.length}</p></div>
          <Link href="/admin/onboard/new/1" className="btn btn-navy">+ Onboard College</Link>
        </div>
        {data.length === 0 ? (
          <div className="card mt-6 px-6 py-14 text-center"><p className="font-medium">No colleges yet</p><p className="hint mt-1">Onboard your first college to see it here.</p></div>
        ) : (
          <ul className="card mt-6 divide-y divide-line overflow-hidden">
            {data.map((c) => (
              <li key={c.id}>
                <Link href={c.status === "draft" ? `/admin/onboard/${c.id}/${c.onboarding_step}` : `/admin/colleges/${c.id}`} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 px-5 py-4 hover:bg-[#f8fafc] md:grid-cols-[1fr_110px_120px_90px_150px]">
                  <div className="min-w-0"><div className="truncate font-semibold">{c.name}</div><div className="hint">{c.code_prefix ?? "No code yet"} · Added {formatDate(c.created_at)}</div></div>
                  <span className={`justify-self-start rounded-full px-2.5 py-1 text-xs font-medium capitalize ${badge[c.status!]}`}>{c.status}</span>
                  {c.status === "draft" ? <span className="hint md:col-span-3">Step {c.onboarding_step} of 5</span> : (
                    <><span><b>{formatNumber(c.total_leads ?? 0)}</b> <span className="hint">leads</span></span><span><b>{c.staff}</b> <span className="hint">staff</span></span>
                      <span className="hint">{c.last_activity ? `Active ${formatDate(c.last_activity)}` : "No follow-ups yet"}</span></>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-6"><Link href="/admin/compare" className="link">Compare AI models for spoken notes</Link></p>
      </main>
    </>
  );
}
