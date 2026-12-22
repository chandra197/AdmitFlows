"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Field } from "@/components/field";
import { CopyButton, DialogButton, Notice, PasswordInput } from "@/components/forms";
import { roleLabel } from "@/lib/format";
import { generatePassword } from "@/lib/onboarding";
import { displayPhone } from "@/lib/phone";
import type { Theme } from "@/lib/session";
import { type Activated, activateCollege, deleteDraft } from "../../../actions";
import { StepFooter, StepHeading } from "./parts";

type Summary = { name: string; prefix: string; theme: Theme; courses: string[]; batches: number; staff: number; hasAdmin: boolean; contact: { name: string; designation: string | null; phone: string } | null; loginId: string };
const swatch: Record<Theme, string> = { red: "#8C1B2B", blue: "#1E3A8A", purple: "#5B1E68" };

export function StepLogin({ collegeId, summary: s }: { collegeId: string; summary: Summary }) {
  const [loginId, setLoginId] = useState(s.loginId);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<Activated | null>(null);
  const [pending, start] = useTransition();

  if (done) {
    const text = [`${s.name}: AdmitFlows login`, `Website: ${window.location.origin}/login`, `Login ID: ${displayPhone(done.loginId)}`, `Password: ${done.password}`, "", "Temporary PINs", ...done.pins.map((p) => `${p.name} (${roleLabel[p.role]}): ${p.pin}`), "", "You will choose a new password at the first sign-in, and each person chooses their own PIN."].join("\n");
    return (
      <>
        <StepHeading title={`${s.name} is active`}>Copy these details now and share them with the college yourself.</StepHeading>
        <Notice kind="warn">The password and PINs are shown only once. If you lose them, you can reset them from the college&apos;s page.</Notice>
        <div className="mt-4 rounded-lg border border-[#dfe3ea] p-5">
          <dl className="grid grid-cols-[110px_1fr] gap-y-2"><dt className="text-[#4b5568]">Login ID</dt><dd className="font-medium break-all">{displayPhone(done.loginId)}</dd><dt className="text-[#4b5568]">Password</dt><dd className="font-mono text-[15px] font-medium select-all" data-testid="new-password">{done.password}</dd></dl>
          <h2 className="mt-5 mb-2 font-semibold">Temporary PINs</h2>
          <ul className="divide-y divide-[#e9ecf2]">{done.pins.map((p, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{p.name} <span className="text-[#4b5568]">{roleLabel[p.role]}</span></span><b className="font-mono text-[15px] select-all" data-pin={p.name}>{p.pin}</b></li>)}</ul>
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-3"><CopyButton text={text}>Copy Login Credentials</CopyButton><Link href="/admin" className="btn btn-navy">Go to Colleges</Link></div>
      </>
    );
  }
  const items: [string, React.ReactNode][] = [
    ["College Name", s.name],
    ["Lead Prefix", <span key="p" className="rounded-full border border-[#dfe3ea] bg-[#f8fafc] px-2.5 py-0.5 text-[13px] font-medium">{s.prefix || "Missing"}</span>],
    ["Branding Theme", <span key="t" className="flex items-center gap-2 capitalize"><span className="size-4 rounded" style={{ background: swatch[s.theme] }} />{s.theme} Theme</span>],
    ["Academic Offerings", `${s.courses.length} ${s.courses.length === 1 ? "Course" : "Courses"} (${s.courses.join(", ")}) • ${s.batches} Batches`],
    ["Staff Agents", s.staff ? `${s.staff} Registered` : "None yet"],
    ["Primary Contact", s.contact ? <>{s.contact.name}<br />({[s.contact.designation, s.contact.phone].filter(Boolean).join(" • ")})</> : "Missing"],
  ];
  return (
    <>
      <StepHeading title="Review & Generate College Login">Review the college summary and create its login for the admissions workspace.</StepHeading>
      <section className="overflow-hidden rounded-lg border border-[#dfe3ea]">
        <h2 className="border-b border-[#dfe3ea] bg-[#f8fafc] px-5 py-3.5 text-[15px] font-semibold">College Overview Summary</h2>
        <dl className="grid gap-5 p-5 sm:grid-cols-3">{items.map(([k, v]) => <div key={k}><dt className="text-[#4b5568]">{k}</dt><dd className="mt-1">{v}</dd></div>)}</dl>
      </section>
      {!s.hasAdmin && s.contact && <Notice className="mt-4">No admin was added in step 4, so {s.contact.name} becomes the college&apos;s first admin and can add the rest of the team.</Notice>}
      <section className="mt-5 rounded-lg border border-[#dfe3ea] p-5">
        <h2 className="text-[15px] font-semibold">Generate College Login</h2>
        <p className="mt-1 mb-4 text-[#4b5568]">Configure the single shared account for the college workspace.</p>
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Login ID (Email or Phone)">{(p) => <input {...p} autoComplete="off" value={loginId} onChange={(e) => setLoginId(e.target.value)} />}</Field>
          <Field label="Password">{(p) => <PasswordInput id={p.id} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}</Field>
          <button type="button" className="btn" onClick={() => setPassword(generatePassword())}>Auto-Generate</button>
        </div>
        <p className="mt-3 text-[12.5px] text-[#4b5568]">You share the login with the college yourself. They replace this password at the first sign-in.</p>
      </section>
      <DialogButton label="Delete this draft" className="mt-6 text-[13px] font-medium text-danger" title="Delete this draft?">
        <p>Everything entered for {s.name} is removed. This can&apos;t be undone.</p>
        <form action={deleteDraft.bind(null, collegeId)} className="mt-5 flex justify-end"><button className="btn btn-danger">Delete draft</button></form>
      </DialogButton>
      <StepFooter error={error} pending={pending} nextLabel="Activate College & Generate Login"
        onNext={() => start(async () => { const r = await activateCollege(collegeId, loginId, password); if ("error" in r) setError(r.error); else { setDone(r.done); window.scrollTo(0, 0); } })} />
    </>
  );
}
