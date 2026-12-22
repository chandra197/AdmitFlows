import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminHeader } from "@/components/admin-header";
import { Icon } from "@/components/icons";
import { STEPS } from "@/lib/onboarding";
import { displayPhone } from "@/lib/phone";
import { fileUrl, requirePlatformAdmin, type Theme } from "@/lib/session";
import { serviceDb } from "@/lib/supabase";
import { StepBasic } from "./step-basic";
import { StepBusiness } from "./step-business";
import { StepLogin } from "./step-login";
import { StepPromotion } from "./step-promotion";
import { StepStaff } from "./step-staff";

export const metadata: Metadata = { title: "Onboard a college" };

export default async function OnboardPage({ params }: PageProps<"/admin/onboard/[id]/[step]">) {
  await requirePlatformAdmin();
  const { id: rawId, step: rawStep } = await params;
  const step = Number(rawStep);
  if (![1, 2, 3, 4, 5].includes(step)) notFound();
  const id = rawId === "new" ? null : rawId;
  if (!id && step !== 1) redirect("/admin/onboard/new/1");
  if (id && !/^[0-9a-f-]{36}$/.test(id)) notFound();

  const service = serviceDb();
  const { data: college } = id
    ? await service.from("colleges").select("*, branding_properties(*), college_contacts(*), college_courses(*, course_batches(*)), professors!professors_college_id_fkey(*)").eq("id", id)
        .order("created_at", { referencedTable: "college_contacts" }).order("created_at", { referencedTable: "college_courses" })
        .order("created_at", { referencedTable: "college_courses.course_batches" }).order("created_at", { referencedTable: "professors" }).maybeSingle()
    : { data: null };
  if (id && !college) notFound();
  if (college && college.status !== "draft") redirect(`/admin/colleges/${id}`);
  const reached = college?.onboarding_step ?? 1;
  if (step > reached) redirect(`/admin/onboard/${rawId}/${reached}`);
  const done = (n: number) => n < reached && n !== step;
  const b = college?.branding_properties;

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <AdminHeader />
      <div className="flex flex-1 flex-col md:flex-row">
        <nav aria-label="Onboarding steps" className="hidden w-[272px] shrink-0 border-r border-[#e3e6ec] px-3.5 py-6 md:block">
          <ol>
            {STEPS.map((s, i) => {
              const n = i + 1, current = n === step;
              const row = (
                <span className={`flex h-8 items-center gap-2.5 rounded-md px-1.5 ${current ? "bg-[#f3f6fb]" : ""} ${done(n) || current ? "font-medium text-ink" : "text-[#8a94a8]"}`}>
                  <span className={`grid size-[19px] shrink-0 place-items-center rounded-full border ${done(n) ? "border-navy-2 bg-navy-2 text-white" : current ? "border-[#c9d6f2] bg-[#c9d6f2]" : "border-[#d3d8e2]"}`}>
                    {done(n) ? <Icon name="check" size={13} /> : current ? <span className="size-[11px] rounded-full bg-navy-2" /> : null}
                  </span>
                  <span className="flex-1">{n}. {s.menu}</span>
                  {done(n) && <span className="grid size-[17px] place-items-center rounded-full bg-navy-2 text-white"><Icon name="check" size={12} /></span>}
                </span>
              );
              return (
                <li key={s.menu}>
                  {n <= reached && !current && id ? <Link href={`/admin/onboard/${id}/${n}`}>{row}</Link> : <span aria-current={current ? "step" : undefined}>{row}</span>}
                  {n < 5 && <span className={`my-0.5 ml-[15px] block h-3 w-0.5 ${n < reached ? "bg-navy-2" : "bg-[#dfe3ea]"}`} />}
                </li>
              );
            })}
          </ol>
        </nav>
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-[704px] flex-1 px-4 pt-6 pb-10 xl:max-w-[760px]">
            <div className="flex items-center" aria-hidden="true">
              {STEPS.map((s, i) => {
                const n = i + 1;
                return (
                  <div key={s.menu} className={`flex items-center ${i ? "flex-1" : ""}`}>
                    {i > 0 && <span className={`mx-2 h-0 flex-1 border-t-2 ${n <= step ? "border-navy-2" : "border-dashed border-[#dfe3ea]"}`} />}
                    <span className={`grid size-[22px] shrink-0 place-items-center rounded-full text-[11px] font-semibold ${n <= step ? "bg-navy-2 text-white" : "border border-[#d3d8e2] text-[#4b5568]"}`}>{n < step ? <Icon name="check" size={13} /> : n}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-center text-[13px] text-[#4b5568]">Step {step} of 5: {STEPS[step - 1].stepper}</p>
            {step === 1 && <StepBasic collegeId={id} initial={{
              name: college?.name ?? "", code_prefix: college?.code_prefix ?? "", phone: displayPhone(college?.phone), email: college?.email ?? "", address: college?.address ?? "",
              contacts: college?.college_contacts.length ? college.college_contacts.map((c) => ({ name: c.name, designation: c.designation ?? "", phone: displayPhone(c.phone), email: c.email ?? "", receives_daily_report: c.receives_daily_report })) : [{ name: "", designation: "Owner", phone: "", email: "", receives_daily_report: true }],
            }} />}
            {step === 2 && <StepBusiness collegeId={id!} initial={{
              expected_leads: college!.expected_leads?.toString() ?? "", college_strength: college!.college_strength?.toString() ?? "", total_staff: college!.total_staff?.toString() ?? "", target_admissions: college!.target_admissions?.toString() ?? "",
              has_hostel: college!.has_hostel, has_transport: college!.has_transport, maps_url: college!.maps_url ?? "",
              courses: college!.college_courses.map((c) => ({ name: c.course_name, batches: c.course_batches.map((x) => x.batch_name) })),
            }} />}
            {step === 3 && <StepPromotion collegeId={id!} logoUrl={fileUrl(b!.logo_path)} initial={{
              website_url: b!.website_url ?? "", about_text: b!.about_text ?? "", achievements_text: b!.achievements_text ?? "",
              logo_path: b!.logo_path, brochure_path: b!.brochure_path, fee_structure_path: b!.fee_structure_path, theme_preset: b!.theme_preset as Theme,
            }} />}
            {step === 4 && <StepStaff collegeId={id!} initial={college!.professors.map((p) => ({ name: p.name, role: p.role, emp_id: p.emp_id ?? "", phone: displayPhone(p.phone), email: p.email ?? "", photo_path: p.photo_path, photoUrl: fileUrl(p.photo_path) }))} />}
            {step === 5 && <StepLogin collegeId={id!} summary={{
              name: college!.name, prefix: college!.code_prefix ?? "", theme: b!.theme_preset as Theme,
              courses: college!.college_courses.map((c) => c.course_name), batches: college!.college_courses.reduce((n, c) => n + c.course_batches.length, 0),
              staff: college!.professors.length, hasAdmin: college!.professors.some((p) => p.role === "admin"),
              contact: college!.college_contacts[0] ? { name: college!.college_contacts[0].name, designation: college!.college_contacts[0].designation, phone: displayPhone(college!.college_contacts[0].phone) } : null,
              loginId: college!.email ?? displayPhone(college!.phone),
            }} />}
          </div>
        </main>
      </div>
    </div>
  );
}
