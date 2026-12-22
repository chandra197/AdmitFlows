import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "College login" };

export default async function LoginPage() {
  if (await getSession()) redirect("/select-profile");
  return (
    <AuthPage footer={<>Need help? Contact AdmitFlows support{env.supportContact && <>: {env.supportContact}</>}</>}>
      <h1 className="text-[28px] font-bold tracking-tight">College login</h1>
      <p className="mt-2 text-[15.5px] text-muted">Sign in with your college&apos;s Login ID.</p>
      <LoginForm />
    </AuthPage>
  );
}
