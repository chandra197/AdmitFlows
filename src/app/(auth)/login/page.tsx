import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdmitFlowsBrand } from "@/components/brand";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";
import { LoginForm } from "./login-form";
import picture from "./picture.webp";

export const metadata: Metadata = { title: "College login" };

export default async function LoginPage() {
  if (await getSession()) redirect("/select-profile");
  return (
    <div className="flex min-h-dvh flex-col bg-white lg:items-center lg:justify-center lg:bg-[#a9c5ec] lg:p-10">
      <div className="flex w-full flex-1 flex-col lg:max-h-[760px] lg:min-h-[640px] lg:max-w-[1180px] lg:flex-row lg:overflow-hidden lg:rounded-[28px] lg:bg-white lg:shadow-[0_24px_60px_rgba(15,30,61,.18)]">
        {/* The panel has the picture's own background color, so its edges don't show. */}
        <div className="grid place-items-center bg-[#f5f6fa] px-5 pt-5 pb-3 lg:w-1/2 lg:p-10">
          <img src={picture.src} width={picture.width} height={picture.height} alt="" fetchPriority="high" className="h-[clamp(170px,30dvh,300px)] w-auto lg:h-auto lg:w-full lg:max-w-[480px]" />
        </div>
        <div className="flex flex-1 flex-col items-center px-5 lg:w-1/2 lg:px-14">
          <div className="pt-7 lg:pt-12"><AdmitFlowsBrand /></div>
          <main className="mt-7 w-full max-w-[460px] lg:my-auto lg:py-6">
            <h1 className="text-[28px] font-bold tracking-tight">College login</h1>
            <p className="mt-2 text-[15.5px] text-muted">Sign in with your college&apos;s Login ID.</p>
            <LoginForm />
          </main>
          <footer className="mt-auto py-6 text-center text-[13.5px] text-[#66666e] lg:mt-0">Need help? Contact AdmitFlows support{env.supportContact && <>: {env.supportContact}</>}</footer>
        </div>
      </div>
    </div>
  );
}
