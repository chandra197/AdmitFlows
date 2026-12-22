import { redirect } from "next/navigation";
import { AuthPage } from "@/components/auth-page";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";
import { signOut } from "../actions";

export default async function SuspendedPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.college.status === "active") redirect("/select-profile");
  return (
    <AuthPage footer={env.supportContact}>
      <h1 className="text-[28px] font-bold tracking-tight">Account on hold</h1>
      <p className="mt-3 text-[15.5px] leading-relaxed text-muted">AdmitFlows is paused for {session.branding.display_name}. Your data is safe. Contact AdmitFlows support to switch it back on.</p>
      <form action={signOut}><button className="btn mt-7">Sign out</button></form>
    </AuthPage>
  );
}
