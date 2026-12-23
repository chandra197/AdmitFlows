"use client";
import { useActionState, useState } from "react";
import { DialogButton, Notice, PasswordInput, SubmitButton } from "@/components/forms";
import { signIn } from "../actions";

export function LoginForm() {
  const [state, action] = useActionState(signIn, null);
  const [loginId, setLoginId] = useState("");
  return (
    <form action={action} className="mt-6">
      {state?.error && <Notice kind="error" className="mb-5">{state.error}</Notice>}
      <label className="label font-semibold" htmlFor="login_id">Login ID (email or phone)</label>
      <input id="login_id" name="login_id" className="input min-h-[46px]!" autoComplete="username" autoCapitalize="none" required value={loginId} onChange={(e) => setLoginId(e.target.value)} />
      <label className="label mt-5 font-semibold" htmlFor="password">Password</label>
      <PasswordInput id="password" name="password" className="min-h-[46px]!" autoComplete="current-password" required />
      <div className="mt-4 flex items-center justify-between gap-2 max-[380px]:text-[13.5px] whitespace-nowrap">
        <label className="flex items-center gap-2"><input type="checkbox" name="keep" defaultChecked className="check accent-navy" />Keep this device signed in</label>
        <DialogButton label="Forgot password?" title="Forgot password?" className="font-semibold text-navy-2 hover:underline">
          <p className="leading-relaxed">Contact AdmitFlows support. After checking who you are, we give your college a new password, and you choose your own at the next sign-in.</p>
          <p className="mt-3 leading-relaxed">Your leads and staff profiles are not affected.</p>
        </DialogButton>
      </div>
      <SubmitButton className="btn btn-navy mt-7 h-12 w-full text-base font-semibold" pendingText="Signing in...">Sign In</SubmitButton>
    </form>
  );
}
