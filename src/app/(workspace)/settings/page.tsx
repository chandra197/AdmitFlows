import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/session";

export default async function SettingsPage() {
  redirect((await requireProfile()).profile.role === "admin" ? "/settings/staff" : "/settings/pin");
}
