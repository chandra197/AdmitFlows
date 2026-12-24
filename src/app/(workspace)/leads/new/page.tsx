import type { Metadata } from "next";
import { env } from "@/lib/env";
import { addDays, formatDate, todayIST } from "@/lib/format";
import { courseOptions, statusOptions } from "@/lib/options";
import { requireProfile } from "@/lib/session";
import { EnrollForm } from "./enroll-form";

export const metadata: Metadata = { title: "Enroll Lead" };

export default async function EnrollPage() {
  const { college, branding, profile } = await requireProfile();
  const [courses, statuses] = await Promise.all([courseOptions(), statusOptions()]);
  return <EnrollForm canSpeak={!!env.sarvamKey} courses={courses} college={branding.display_name} me={profile.name} status={statuses.find((s) => s.category === "open" && s.is_active)?.name ?? "New"} firstFollowUp={formatDate(addDays(todayIST(), college.follow_up_interval_days))} />;
}
