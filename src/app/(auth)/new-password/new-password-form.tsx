"use client";
import { useActionState, useState } from "react";
import { Notice, PasswordInput, SubmitButton } from "@/components/forms";
import { Icon } from "@/components/icons";
import { setNewPassword } from "../actions";

export function NewPasswordForm({ loginId }: { loginId: string }) {
  const [state, action] = useActionState(setNewPassword, null);
  const [password, setPassword] = useState("");
  const long = password.length >= 10;
  return (
    <form action={action} className="mt-6">
      {state?.error && <Notice kind="error" className="mb-5">{state.error}</Notice>}
      <input type="text" name="username" autoComplete="username" value={loginId} readOnly hidden />
      <label className="label font-semibold" htmlFor="password">New password</label>
      <PasswordInput id="password" name="password" className="min-h-[46px]!" autoComplete="new-password" required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} />
      <ul className="mt-3 space-y-1.5 text-[13.5px]">
        <li className={`flex items-center gap-2 ${long ? "" : "text-muted"}`}><Icon name="check" size={17} className={long ? "text-[#1f7a3a]" : "text-[#b5b5bc]"} />At least 10 characters</li>
        <li className="flex items-center gap-2 text-muted"><Icon name="info" size={17} />Different from the password you have now</li>
      </ul>
      <label className="label mt-5 font-semibold" htmlFor="confirm">Confirm new password</label>
      <PasswordInput id="confirm" name="confirm" className="min-h-[46px]!" autoComplete="new-password" required />
      <SubmitButton className="btn btn-navy mt-7 h-12 w-full text-base font-semibold">Save and Continue</SubmitButton>
    </form>
  );
}
