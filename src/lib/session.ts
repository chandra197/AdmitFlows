import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env } from "./env";
import { db, serviceDb } from "./supabase";

export type Role = "admin" | "counselor" | "receptionist";
export type Theme = "red" | "blue" | "purple";
export type Session = {
  college: {
    id: string; name: string; status: "active" | "suspended"; code_prefix: string; must_change_password: boolean;
    login_id: string; admission_year: number; follow_up_interval_days: number;
  };
  branding: { display_name: string; tagline: string | null; theme: Theme; logo_path: string | null };
  profile: { id: string; name: string; role: Role; photo_path: string | null; is_primary_contact: boolean } | null;
};

/** The college signed in on this device, its branding, and the staff profile that is open. */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await db();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) return null;
  const { data, error } = await supabase.rpc("session_context");
  if (error) throw new Error(error.message);
  return data as Session | null;
});

/** For the profile and password pages, which open before anyone has entered a PIN. */
export async function requireCollege(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.college.status !== "active") redirect("/suspended");
  return session;
}

export type OpenSession = Session & { profile: NonNullable<Session["profile"]> };

export async function requireProfile(): Promise<OpenSession> {
  const session = await requireCollege();
  if (session.college.must_change_password) redirect("/new-password");
  if (!session.profile) redirect("/select-profile");
  return session as OpenSession;
}

export async function requireCollegeAdmin(): Promise<OpenSession> {
  const session = await requireProfile();
  if (session.profile.role !== "admin") redirect("/dashboard");
  return session;
}

/** The control panel at /admin. */
export const requirePlatformAdmin = cache(async () => {
  const supabase = await db("admin");
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/admin/login");
  const { data } = await serviceDb().from("platform_admins").select("user_id, name").eq("user_id", auth.claims.sub).maybeSingle();
  if (!data) redirect("/admin/login");
  return data;
});

export function fileUrl(path: string | null | undefined): string | null {
  return path ? `${env.supabaseUrl}/storage/v1/object/public/college-files/${path}` : null;
}
