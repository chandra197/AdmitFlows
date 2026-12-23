import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomInt } from "node:crypto";
import pg from "pg";
import type { Database } from "@/lib/database.types";

try { process.loadEnvFile(".env.local"); } catch { /* CI sets these directly */ }
const url = process.env.SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("These tests create data. Run them against a local Supabase only.");
export type Db = SupabaseClient<Database>;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const service: Db = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, options);
export const anon = (): Db => createClient<Database>(url, process.env.SUPABASE_PUBLISHABLE_KEY!, options);
/** Straight to the local database, for things no login may do, such as moving dates back. */
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres", max: 4 });
export const sql = async <T = Record<string, unknown>>(text: string, values: unknown[] = []) => (await pool.query(text, values)).rows as T[];

export type Person = { id: string; name: string; role: string; pin: string };
export type College = { id: string; code: string; name: string; loginId: string; password: string; people: Record<string, Person>; courses: Record<string, string>; statuses: Record<string, string> };
export const letters = () => Array.from({ length: 6 }, () => String.fromCharCode(65 + randomInt(26))).join("");
const OWN: Record<string, string> = { admin: "258036", counselor: "2580", receptionist: "1470" };
type Setup = { name?: string; code?: string; theme?: "red" | "blue" | "purple"; tagline?: string; staff?: { name: string; role: string; phone?: string }[]; keepTemporaryPins?: boolean };

/** Makes an active college the same way the control panel does. */
export async function createCollege({ name, code = letters(), theme = "purple", staff, keepTemporaryPins, tagline }: Setup = {}): Promise<College> {
  name ??= `Test College ${code}`;
  staff ??= [{ name: "Asha Admin", role: "admin" }, { name: "Bala Counselor", role: "counselor" }, { name: "Charan Counselor", role: "counselor" }, { name: "Divya Desk", role: "receptionist" }];
  const step = async (n: number, d: unknown, id: string | null) => { const r = await service.rpc("save_onboarding_step", { p_college: id as string, p_step: n, d: d as never, p_next: n + 1 }); if (r.error) throw new Error(r.error.message); return r.data; };
  const id = await step(1, { name, code_prefix: code, phone: "+919000000000", email: null, address: "Hyderabad", contacts: [{ name: staff.find((s) => s.role === "admin")?.name ?? "Owner Contact", designation: "Owner", phone: "+919000000001", email: "owner@college.example", receives_daily_report: true }] }, null);
  await step(2, { target_admissions: 300, has_hostel: true, has_transport: true, courses: [{ name: "MPC", batches: ["Spark", "Regular"] }, { name: "BiPC", batches: ["Regular"] }] }, id);
  await step(3, { theme_preset: theme }, id);
  await step(4, { staff: staff.map((s) => ({ phone: null, ...s })) }, id);
  const loginId = `${code.toLowerCase()}@college.example`, password = "college-pass-1";
  const user = await service.auth.admin.createUser({ email: loginId, password, email_confirm: true });
  if (user.error) throw user.error;
  const active = await service.rpc("activate_college", { p_college: id, p_auth_user: user.data.user.id, p_login_id: loginId });
  if (active.error) throw new Error(active.error.message);
  if (tagline) await service.from("branding_properties").update({ header_tagline: tagline }).eq("college_id", id);
  const pins = Object.fromEntries((active.data as { name: string; pin: string }[]).map((p) => [p.name, p.pin]));
  if (!keepTemporaryPins) {
    await service.from("colleges").update({ must_change_password: false }).eq("id", id);
    await sql("update professor_pins k set is_temporary = false, pin_hash = extensions.crypt(case p.role when 'admin' then $2 when 'counselor' then $3 else $4 end, extensions.gen_salt('bf', 4)) from professors p where p.id = k.professor_id and p.college_id = $1", [id, OWN.admin, OWN.counselor, OWN.receptionist]);
  }
  const [people, courses, statuses] = await Promise.all([service.from("professors").select("id, name, role").eq("college_id", id), service.from("college_courses").select("id, course_name").eq("college_id", id), service.from("admission_statuses").select("id, name").eq("college_id", id)]);
  return {
    id, code, name, loginId, password,
    people: Object.fromEntries(people.data!.map((p) => [p.name.split(" ")[0], { ...p, pin: keepTemporaryPins ? pins[p.name] : OWN[p.role] }])),
    courses: Object.fromEntries(courses.data!.map((c) => [c.course_name, c.id])), statuses: Object.fromEntries(statuses.data!.map((s) => [s.name, s.id])),
  };
}

export async function signIn(college: College): Promise<Db> {
  const db = anon();
  const { error } = await db.auth.signInWithPassword({ email: college.loginId, password: college.password });
  if (error) throw error;
  return db;
}

/** One device, signed in to the college with this person's profile open. */
export async function as(college: College, person: string): Promise<Db> {
  const db = await signIn(college);
  const { data, error } = await db.rpc("open_profile", { p_professor: college.people[person].id, p_pin: college.people[person].pin });
  if (error || (data as { result: string }).result !== "ok") throw new Error(`Profile ${person} did not open: ${error?.message ?? JSON.stringify(data)}`);
  return db;
}

let counter = randomInt(10_000);
export const phoneNumber = () => `+9190${String(10_000_000 + ++counter * 13 % 89_999_999).padStart(8, "0")}`;
export async function enroll(db: Db, college: College, more: Record<string, unknown> = {}) {
  const { data, error } = await db.rpc("create_lead", { p: { full_name: "Ravi Teja", parent_name: "Suresh Teja", parent_phone: phoneNumber(), course_id: college.courses.MPC, batch_id: null, source: "Walk-in", consent: true, ...more } as never });
  if (error) throw new Error(error.message);
  return data as { id: string; lead_number: string };
}
export const today = async () => (await sql<{ d: string }>("select today_ist()::text d"))[0].d;
