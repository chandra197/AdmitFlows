import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/forms";
import { displayPhone } from "@/lib/phone";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { CollegeForm } from "./college-form";

export const metadata: Metadata = { title: "College and password" };

export default async function CollegePage({ searchParams }: PageProps<"/settings/college">) {
  const { college } = await requireCollegeAdmin();
  const { data: c, error } = await (await db()).from("colleges").select("name, code_prefix, phone, email, address, maps_url, target_admissions, follow_up_interval_days, admission_year, college_contacts(*)").eq("id", college.id).order("created_at", { referencedTable: "college_contacts" }).single();
  if (error) throw new Error(error.message);
  return (
    <>
      {(await searchParams).changed && <Notice kind="success" className="mb-6">The college password is changed. Other devices are signed out and need the new one.</Notice>}
      <section className="card mb-8 flex max-w-3xl flex-wrap items-center justify-between gap-4 p-4 md:p-5">
        <div><h2 className="text-base font-semibold">College login</h2><p className="mt-1 text-muted">Login ID: {displayPhone(college.login_id)}. Change the password whenever a staff member leaves.</p></div>
        <Link href="/new-password" className="btn">Change password</Link>
      </section>
      <CollegeForm name={c.name} prefix={c.code_prefix ?? ""} initial={{
        phone: displayPhone(c.phone), email: c.email ?? "", address: c.address ?? "", maps_url: c.maps_url ?? "", target_admissions: c.target_admissions?.toString() ?? "", follow_up_interval_days: String(c.follow_up_interval_days), admission_year: String(c.admission_year),
        contacts: c.college_contacts.map((x) => ({ name: x.name, designation: x.designation ?? "", phone: displayPhone(x.phone), email: x.email ?? "", receives_daily_report: x.receives_daily_report })) }} />
    </>
  );
}
