import { requireProfile } from "@/lib/session";
import { SettingsTabs } from "./tabs";

export default async function SettingsLayout({ children }: LayoutProps<"/settings">) {
  const { profile } = await requireProfile();
  return <div className="p-4 md:p-8"><h1 className="h2">Settings</h1>{profile.role === "admin" && <SettingsTabs />}<div className="mt-6 max-w-5xl">{children}</div></div>;
}
