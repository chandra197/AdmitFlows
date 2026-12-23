import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin-header";
import { DialogButton } from "@/components/forms";
import { formatDate, formatNumber } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { requirePlatformAdmin } from "@/lib/session";
import { serviceDb } from "@/lib/supabase";
import { setCollegeStatus } from "../../actions";
import { MakePrimary, ResetPassword, ResetPin } from "./reset-tools";

export const metadata: Metadata = { title: "College" };

export default async function CollegePage({ params }: PageProps<"/admin/colleges/[id]">) {
  await requirePlatformAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const service = serviceDb();
  const [{ data: college }, { data: stats }, { data: contacts }, { data: staff }, { data: reports }] = await Promise.all([
    service.from("colleges").select("*").eq("id", id).neq("status", "draft").maybeSingle(),
    service.from("platform_college_list").select("*").eq("id", id).maybeSingle(),
    service.from("college_contacts").select("*").eq("college_id", id).order("created_at"),
    service.from("professors").select("id, name, role, is_active, is_primary_contact").eq("college_id", id).order("role").order("name"),
    service.from("daily_reports").select("*").eq("college_id", id).order("report_date", { ascending: false }).limit(7),
  ]);
  if (!college) notFound();
  const suspended = college.status === "suspended";
  return (
    <>
      <AdminHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 md:px-8">
        <Link href="/admin" className="link">Back to colleges</Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="h2">{college.name}</h1><p className="hint mt-1">{college.code_prefix} · {suspended ? "Suspended" : "Active"} · Login ID {displayPhone(college.login_id)}</p></div>
          <div className="flex flex-wrap gap-2">
            <ResetPassword collegeId={id} loginId={displayPhone(college.login_id)} />
            <DialogButton label={suspended ? "Activate" : "Suspend"} className={suspended ? "btn btn-navy" : "btn btn-danger"} title={suspended ? "Activate this college?" : "Suspend this college?"}>
              <p className="leading-relaxed">{suspended ? "Staff can sign in again right away. Their data is as they left it." : "Staff lose access on every device right away. Nothing is deleted, and you can activate the college again at any time."}</p>
              <form action={setCollegeStatus.bind(null, id, suspended ? "active" : "suspended")} className="mt-5 flex justify-end"><button className={suspended ? "btn btn-navy" : "btn btn-danger"}>{suspended ? "Activate" : "Suspend"}</button></form>
            </DialogButton>
          </div>
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[["Leads", formatNumber(stats?.total_leads ?? 0)], ["Staff", stats?.staff ?? 0], ["Admission year", college.admission_year], ["Last follow-up", stats?.last_activity ? formatDate(stats.last_activity) : "None yet"]].map(([k, v]) => (
            <div key={k} className="card px-4 py-3"><dt className="hint">{k}</dt><dd className="mt-1 text-lg font-semibold">{v}</dd></div>
          ))}
        </dl>
        <section className="card mt-6 p-5">
          <h2 className="text-base font-semibold">Contacts</h2>
          <ul className="mt-3 space-y-2">{(contacts ?? []).map((c) => <li key={c.id}>{c.name}{c.designation && `, ${c.designation}`} <span className="hint">{[displayPhone(c.phone), c.email, c.receives_daily_report ? "gets the 7 PM report" : ""].filter(Boolean).join(" · ")}</span></li>)}</ul>
        </section>
        <section className="card mt-4 p-5">
          <h2 className="text-base font-semibold">Admins</h2>
          <p className="hint mt-1">Reset a PIN here only when the college has no other admin who can do it. The primary contact is the one who adds and removes staff.</p>
          <ul className="mt-3 space-y-2">{(staff ?? []).filter((s) => s.role === "admin" && s.is_active).map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3"><span>{s.name}{s.is_primary_contact && <span className="hint"> · Primary contact</span>}</span><span className="flex flex-wrap items-center gap-2">{!s.is_primary_contact && <MakePrimary id={s.id} name={s.name} />}<ResetPin id={s.id} name={s.name} /></span></li>)}</ul>
        </section>
        <section className="card mt-4 p-5">
          <h2 className="text-base font-semibold">7 PM reports</h2>
          {reports?.length ? <ul className="mt-3 space-y-1.5">{reports.map((r) => <li key={r.id} className="flex justify-between gap-3"><span>{formatDate(r.report_date)}</span><span className="hint">{{ sent: `Sent to ${r.recipients.length}`, failed: `Not sent: ${r.error}`, sending: "Sending", no_recipients: "Nobody is marked to receive it" }[r.status]}</span></li>)}</ul> : <p className="hint mt-2">None sent yet.</p>}
        </section>
      </main>
    </>
  );
}
