"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/action-state";
import { KEEP_COOKIE } from "@/lib/auth-cookies";
import { loginEmail } from "@/lib/phone";
import { requireCollege, requireProfile } from "@/lib/session";
import { db, serviceDb } from "@/lib/supabase";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = loginEmail(text(form, "login_id"));
  const password = text(form, "password");
  if (!email || !password) return { error: "Enter your college's Login ID and password." };
  const keep = form.get("keep") === "on";
  // Set first, so the sign-in cookies written below follow the same choice.
  (await cookies()).set(KEEP_COOKIE, keep ? "1" : "0", { httpOnly: true, sameSite: "lax", path: "/", ...(keep ? { maxAge: 34560000 } : {}) });
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === 429) return { error: "Too many tries. Wait a few minutes and try again." };
    if (error.code === "invalid_credentials") return { error: "The Login ID or password is wrong." };
    console.error("Sign-in failed", error.code, error.message);
    return { error: "Sign-in isn't working right now. Please try again in a minute." };
  }
  const { data } = await supabase.rpc("session_context");
  if (!data) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "The Login ID or password is wrong." };
  }
  redirect("/select-profile");
}

export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const session = await requireCollege();
  // After the first sign-in, only an admin may change the college password.
  if (!session.college.must_change_password && session.profile?.role !== "admin") redirect("/select-profile");
  const password = text(form, "password");
  if (password.length < 10) return { error: "Use at least 10 characters." };
  if (password.length > 72) return { error: "Use 72 characters or fewer." };
  if (password !== text(form, "confirm")) return { error: "The two passwords don't match." };
  const supabase = await db();
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "Choose a password that is different from the one you have now." };
  if (error?.code === "weak_password") return { error: "That password is too easy to guess. Choose a longer or less common one." };
  if (error) { console.error("Password change failed", error.code, error.message); return { error: "The password was not changed. Please try again." }; }
  await supabase.auth.signOut({ scope: "others" });
  await serviceDb().from("colleges").update({ must_change_password: false }).eq("id", session.college.id);
  redirect(session.college.must_change_password ? "/select-profile" : "/settings/college?changed=1");
}

export type PinState = { result?: string; triesLeft?: number; at?: number } | null;

export async function openProfile(professorId: string, pin: string): Promise<PinState> {
  await requireCollege();
  const supabase = await db();
  const { data, error } = await supabase.rpc("open_profile", { p_professor: professorId, p_pin: pin });
  if (error) return { result: "error", at: Date.now() };
  const r = data as { result: string; tries_left?: number };
  if (r.result === "ok") redirect("/dashboard");
  if (r.result === "change_password") redirect("/new-password");
  return { result: r.result, triesLeft: r.tries_left, at: Date.now() };
}

export async function chooseOwnPin(professorId: string, oldPin: string, newPin: string): Promise<PinState> {
  await requireCollege();
  const supabase = await db();
  const { data, error } = await supabase.rpc("set_own_pin", { p_professor: professorId, p_old_pin: oldPin, p_new_pin: newPin });
  if (error) return { result: "error", at: Date.now() };
  const r = data as { result: string; tries_left?: number };
  if (r.result === "ok") redirect("/dashboard");
  return { result: r.result, triesLeft: r.tries_left, at: Date.now() };
}

export async function switchProfile() {
  await requireProfile();
  await (await db()).rpc("close_profile");
  redirect("/select-profile");
}

export async function signOut() {
  const supabase = await db();
  await supabase.rpc("close_profile");
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
