import { AfterCall } from "@/components/after-call";
import { Shell } from "@/components/shell";
import { env } from "@/lib/env";
import { fileUrl, requireProfile } from "@/lib/session";

export default async function WorkspaceLayout({ children }: LayoutProps<"/">) {
  const { branding, profile } = await requireProfile();
  return (
    <Shell theme={branding.theme} college={branding.display_name} tagline={branding.tagline} logo={fileUrl(branding.logo_path)}
      profile={{ name: profile.name, role: profile.role, managesStaff: profile.is_primary_contact, photo: fileUrl(profile.photo_path) }}>{children}{env.sarvamKey && <AfterCall />}</Shell>
  );
}
