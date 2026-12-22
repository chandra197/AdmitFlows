import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CollegeLogo } from "@/components/brand";
import { fileUrl, requireCollege, type Role } from "@/lib/session";
import { db } from "@/lib/supabase";
import { ProfilePicker } from "./profile-picker";

export const metadata: Metadata = { title: "Choose your profile" };

export default async function SelectProfilePage() {
  const { college, branding, profile } = await requireCollege();
  if (college.must_change_password) redirect("/new-password");
  if (profile) redirect("/dashboard");
  const { data } = await (await db()).rpc("list_profiles");
  const profiles = (data ?? []).map((p) => ({ id: p.id, name: p.name, role: p.role as Role, photo: fileUrl(p.photo_path), locked: p.is_locked }));
  return (
    <div data-theme={branding.theme} className="flex min-h-dvh flex-col">
      <header className="relative flex min-h-[58px] items-center justify-center bg-header px-16 py-2 text-white md:min-h-[72px]">
        <span className="absolute left-4"><CollegeLogo src={fileUrl(branding.logo_path)} name={branding.display_name} size={38} /></span>
        <div className="text-center">
          <div className="text-[17px] font-semibold md:text-[23px]">{branding.display_name}</div>
          {branding.tagline && <div className="text-xs text-white/75">{branding.tagline}</div>}
        </div>
      </header>
      <ProfilePicker profiles={profiles} />
    </div>
  );
}
