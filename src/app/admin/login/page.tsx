import type { Metadata } from "next";
import { AuthPage } from "@/components/auth-page";
import { AdminLoginForm } from "./admin-login-form";

export const metadata: Metadata = { title: "Control panel" };

export default function AdminLoginPage() {
  return (
    <AuthPage>
      <h1 className="text-[28px] font-bold tracking-tight">Control panel</h1>
      <p className="mt-2 text-[15.5px] text-muted">For the AdmitFlows team. Colleges sign in at <a className="link" href="/login">College login</a>.</p>
      <AdminLoginForm />
    </AuthPage>
  );
}
