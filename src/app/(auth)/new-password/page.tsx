import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { requireCollege } from "@/lib/session";
import { NewPasswordForm } from "./new-password-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function NewPasswordPage() {
  const session = await requireCollege();
  const first = session.college.must_change_password;
  if (!first && session.profile?.role !== "admin") redirect("/select-profile");
  return (
    <AuthPage footer={first ? "After this, your staff choose their profile and enter their PIN" : "Other devices are signed out and need the new password"}>
      <h1 className="text-[28px] font-bold tracking-tight">Set a new password</h1>
      <p className="mt-2 text-[15.5px] leading-normal text-muted">
        {first ? "Replace the password you were given with one of your own." : `This changes the password for everyone at ${session.branding.display_name}.`}
      </p>
      <NewPasswordForm loginId={session.college.login_id} />
    </AuthPage>
  );
}
