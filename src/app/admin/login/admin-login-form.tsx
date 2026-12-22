"use client";
import { useActionState } from "react";
import { Notice, PasswordInput, SubmitButton } from "@/components/forms";
import { adminSignIn } from "../actions";

export function AdminLoginForm() {
  const [state, action] = useActionState(adminSignIn, null);
  return (
    <form action={action} className="mt-6">
      {state?.error && <Notice kind="error" className="mb-5">{state.error}</Notice>}
      <label className="label font-semibold" htmlFor="email">Email</label>
      <input id="email" name="email" type="email" className="input min-h-[46px]!" autoComplete="username" required />
      <label className="label mt-5 font-semibold" htmlFor="password">Password</label>
      <PasswordInput id="password" name="password" className="min-h-[46px]!" autoComplete="current-password" required />
      <SubmitButton className="btn btn-navy mt-7 h-12 w-full text-base font-semibold" pendingText="Signing in...">Sign In</SubmitButton>
    </form>
  );
}
