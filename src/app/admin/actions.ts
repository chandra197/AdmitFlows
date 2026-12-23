"use server";
import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type FormState, plainError } from "@/lib/action-state";
import { type FieldErrors, fieldErrors, missingForContinue, step1, step2, step3, step4 } from "@/lib/onboarding";
import { canonicalLoginId, loginEmail } from "@/lib/phone";
import { requirePlatformAdmin } from "@/lib/session";
import { db, serviceDb } from "@/lib/supabase";
import { ownsPath, storeFile } from "@/lib/uploads";
import type { Json } from "@/lib/database.types";

export async function adminSignIn(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await db("admin");
  const { data, error } = await supabase.auth.signInWithPassword({ email: String(form.get("email") ?? "").trim(), password: String(form.get("password") ?? "") });
  if (error?.status === 429) return { error: "Too many tries. Wait a few minutes and try again." };
  if (error) return { error: "The email or password is wrong." };
  const { data: admin } = await serviceDb().from("platform_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!admin) { await supabase.auth.signOut({ scope: "local" }); return { error: "The email or password is wrong." }; }
  redirect("/admin");
}

export async function adminSignOut() {
  await (await db("admin")).auth.signOut({ scope: "local" });
  redirect("/admin/login");
}

const schemas = { 1: step1, 2: step2, 3: step3, 4: step4 } as const;
export type StepResult = { errors?: FieldErrors; error?: string } | void;

export async function saveStep(collegeId: string | null, step: 1 | 2 | 3 | 4, data: unknown, intent: "draft" | "continue"): Promise<StepResult> {
  await requirePlatformAdmin();
  const parsed = schemas[step].safeParse(data);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), error: "Please check the marked fields." };
  if (intent === "continue") {
    const missing = missingForContinue(step, parsed.data);
    if (Object.keys(missing).length) return { errors: missing, error: "Please fill in the marked fields." };
  }
  if (collegeId) {
    const d = parsed.data as { logo_path?: string; brochure_path?: string; fee_structure_path?: string; staff?: { photo_path: string | null }[] };
    const paths = [d.logo_path, d.brochure_path, d.fee_structure_path, ...(d.staff ?? []).map((s) => s.photo_path)];
    if (!paths.every((p) => ownsPath(collegeId, p))) return { error: "Please upload the files again." };
  } else if (step !== 1) return { error: "Save step 1 first." };
  const { data: id, error } = await serviceDb().rpc("save_onboarding_step", {
    p_college: collegeId as string, p_step: step, d: parsed.data as unknown as Json, p_next: intent === "continue" ? step + 1 : step,
  });
  if (error) return { error: plainError(error) };
  if (intent === "draft") redirect("/admin");
  redirect(`/admin/onboard/${id}/${step + 1}`);
}

export async function uploadForCollege(collegeId: string, kind: string, form: FormData) {
  await requirePlatformAdmin();
  const { data } = await serviceDb().from("colleges").select("id").eq("id", collegeId).eq("status", "draft").maybeSingle();
  if (!data) return { error: "This college can't be changed here." };
  return storeFile(collegeId, kind, form.get("file"));
}

export type Activated = { loginId: string; password: string; pins: { name: string; role: string; pin: string }[] };

export async function activateCollege(collegeId: string, loginId: string, password: string): Promise<{ error: string } | { done: Activated }> {
  await requirePlatformAdmin();
  const id = canonicalLoginId(loginId);
  const authEmail = loginEmail(loginId);
  if (!id || !authEmail) return { error: "Enter a valid email address or 10-digit phone number as the Login ID." };
  if (password.length < 10) return { error: "Use a password of at least 10 characters." };
  const service = serviceDb();
  const { data: college } = await service.from("colleges").select("status").eq("id", collegeId).maybeSingle();
  if (college?.status !== "draft") return { error: "This college is already active." };
  const { data: created, error: authError } = await service.auth.admin.createUser({ email: authEmail, password, email_confirm: true });
  if (authError) {
    if (authError.code === "email_exists") return { error: "Another college already uses this Login ID." };
    console.error("Creating the login failed", authError.code, authError.message);
    return { error: "The login could not be created. Please try again." };
  }
  const { data: pins, error } = await service.rpc("activate_college", { p_college: collegeId, p_auth_user: created.user.id, p_login_id: id });
  if (error) {
    await service.auth.admin.deleteUser(created.user.id);
    return { error: plainError(error) };
  }
  // No refresh here: the PINs are shown once, and leaving this screen loses them.
  return { done: { loginId: id, password, pins: pins as unknown as Activated["pins"] } };
}

export async function setCollegeStatus(collegeId: string, status: "active" | "suspended") {
  await requirePlatformAdmin();
  await serviceDb().from("colleges").update({ status }).eq("id", collegeId).in("status", ["active", "suspended"]);
  revalidatePath("/admin", "layout");
}

export async function resetCollegePassword(collegeId: string, password: string): Promise<{ error?: string }> {
  await requirePlatformAdmin();
  if (password.length < 10) return { error: "Use a password of at least 10 characters." };
  const service = serviceDb();
  const { data: college } = await service.from("colleges").select("auth_user_id").eq("id", collegeId).single();
  if (!college?.auth_user_id) return { error: "This college has no login yet." };
  // Set the flag first, so an old password can't be kept if the next step fails.
  const { error: flagError } = await service.from("colleges").update({ must_change_password: true }).eq("id", collegeId);
  if (flagError) return { error: plainError(flagError) };
  const { error } = await service.auth.admin.updateUserById(college.auth_user_id, { password });
  if (error) { console.error("Password reset failed", error.message); return { error: "The password was not changed. Please try again." }; }
  const { error: endError } = await service.rpc("platform_end_sessions", { p_college: collegeId });
  return endError ? { error: "The password was changed, but devices that are already signed in were not signed out. Please try again." } : {};
}

export async function resetAdminPin(professorId: string): Promise<{ pin?: string; error?: string }> {
  await requirePlatformAdmin();
  const { data, error } = await serviceDb().rpc("platform_reset_admin_pin", { p_professor: professorId });
  return error ? { error: plainError(error) } : { pin: data };
}

export async function makePrimaryContact(professorId: string): Promise<{ error?: string }> {
  await requirePlatformAdmin();
  const { error } = await serviceDb().rpc("platform_make_primary_contact", { p_professor: professorId });
  if (error) return { error: plainError(error) };
  refresh();
  return {};
}

export async function deleteDraft(collegeId: string) {
  await requirePlatformAdmin();
  await serviceDb().from("colleges").delete().eq("id", collegeId).eq("status", "draft");
  redirect("/admin");
}
