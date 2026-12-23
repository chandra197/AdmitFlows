"use client";
import { useState, useTransition } from "react";
import { CopyButton, DialogButton, Notice } from "@/components/forms";
import { generatePassword } from "@/lib/onboarding";
import { makePrimaryContact, resetAdminPin, resetCollegePassword } from "../../actions";

export function ResetPassword({ collegeId, loginId }: { collegeId: string; loginId: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <DialogButton label="Reset password" title="Reset the college password">
      {password ? (
        <>
          <p>Share this with the college. They choose their own at the next sign-in.</p>
          <p className="mt-3 rounded-lg bg-[#f3f5f9] px-4 py-3 font-mono text-[15px] select-all">{password}</p>
          <div className="mt-4"><CopyButton text={`Login ID: ${loginId}\nPassword: ${password}`}>Copy Login Credentials</CopyButton></div>
        </>
      ) : (
        <>
          <p className="leading-relaxed">This makes a new password and signs the college out on every device. Check that the request really came from the college first.</p>
          {error && <Notice kind="error" className="mt-3">{error}</Notice>}
          <div className="mt-5 flex justify-end"><button className="btn btn-navy" disabled={busy} onClick={() => start(async () => {
            const next = generatePassword();
            const r = await resetCollegePassword(collegeId, next);
            if (r.error) setError(r.error); else setPassword(next);
          })}>{busy ? "Resetting..." : "Make a new password"}</button></div>
        </>
      )}
    </DialogButton>
  );
}

/** For when a college's primary contact has left and nobody there can add staff. */
export function MakePrimary({ id, name }: { id: string; name: string }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return <>{error && <span className="text-danger">{error}</span>}<button className="btn" disabled={busy} aria-label={`Make ${name} a primary contact`} onClick={() => start(async () => { const r = await makePrimaryContact(id); setError(r.error ?? ""); })}>Make primary contact</button></>;
}

export function ResetPin({ id, name }: { id: string; name: string }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  if (pin) return <span className="hint">Temporary PIN <b className="font-mono text-[15px] text-ink select-all">{pin}</b></span>;
  return (
    <span className="flex items-center gap-2">{error && <span className="text-danger">{error}</span>}
      <button className="btn" disabled={busy} aria-label={`Reset PIN for ${name}`} onClick={() => start(async () => { const r = await resetAdminPin(id); if (r.pin) setPin(r.pin); else setError(r.error ?? ""); })}>{busy ? "Resetting..." : "Reset PIN"}</button></span>
  );
}
