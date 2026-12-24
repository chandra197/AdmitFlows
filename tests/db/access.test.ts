import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, as, type College, createCollege, type Db, enroll, pool, service, signIn, sql } from "../support";

let a: College, b: College, admin: Db, bala: Db, other: Db;
beforeAll(async () => {
  [a, b] = await Promise.all([createCollege(), createCollege()]);
  [admin, bala, other] = await Promise.all([as(a, "Asha"), as(a, "Bala"), as(b, "Asha")]);
  await Promise.all([enroll(bala, a), enroll(other, b)]);
});
afterAll(() => pool.end());

const everything = ["branding_properties", "college_contacts", "college_courses", "course_batches", "professors", "admission_statuses", "students", "leads", "follow_ups", "lead_history", "message_templates", "message_schedule_steps", "messages", "data_transfers"] as const;

describe("one college can never see or change another", () => {
  it("lists every table that holds college data", async () => {
    const tables = await sql<{ t: string }>("select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'college_id' and table_name in (select tablename from pg_tables where schemaname = 'public')");
    expect(tables.map((x) => x.t).sort()).toEqual([...everything, "professor_pins", "profile_sessions", "daily_reports", "voice_notes"].sort());
    expect(await sql("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity")).toEqual([]);
  });
  it.each(everything)("reads only its own %s", async (table) => {
    const { data, error } = await admin.from(table).select("college_id");
    expect(error).toBeNull();
    if (table !== "lead_history" && table !== "data_transfers") expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((r) => r.college_id === a.id)).toBe(true);
  });
  it.each(["lead_list", "follow_up_list"] as const)("%s holds only its own leads", async (view) => {
    const { data } = await admin.from(view).select("lead_number");
    expect(data!.length).toBeGreaterThan(0);
    expect(data!.every((r) => r.lead_number!.startsWith(a.code))).toBe(true);
  });
  it("can't write into another college", async () => {
    const lead = await enroll(other, b);
    expect((await admin.from("leads").update({ assigned_to: a.people.Bala.id }).eq("id", lead.id).select()).data).toEqual([]);
    expect((await admin.from("admission_statuses").insert({ college_id: b.id, name: "Mine", sort_order: 9 })).error).not.toBeNull();
    expect((await admin.from("college_contacts").update({ college_id: b.id }).eq("college_id", a.id)).error).not.toBeNull();
    expect((await admin.from("colleges").update({ address: "x" }).eq("id", b.id).select("id")).data).toEqual([]);
    expect((await admin.rpc("log_follow_up", { p_lead: lead.id, p_notes: "x", p_channel: "call" })).error).not.toBeNull();
    expect((await admin.rpc("reset_pin", { p_professor: b.people.Bala.id })).error).not.toBeNull();
    expect((await admin.rpc("build_daily_report", { p_college: b.id })).error).not.toBeNull();
    expect((await admin.rpc("open_profile", { p_professor: b.people.Bala.id, p_pin: b.people.Bala.pin })).data).toEqual({ result: "not_found" });
  });
  it("can't point a lead at another college's course, batch, status or staff", async () => {
    const lead = await enroll(bala, a);
    for (const change of [{ course_id: b.courses.MPC }, { status_id: b.statuses.New }, { assigned_to: b.people.Bala.id }]) expect((await admin.from("leads").update(change).eq("id", lead.id)).error).not.toBeNull();
    await expect(enroll(bala, a, { course_id: b.courses.MPC })).rejects.toThrow();
  });
});

describe("what a login can reach", () => {
  it("shows nothing to someone who is not signed in", async () => {
    const guest = anon();
    for (const table of ["leads", "students", "colleges", "professors", "professor_pins", "platform_admins", "daily_reports"] as const) { const { data, error } = await guest.from(table).select("*").limit(1); expect(error !== null || data!.length === 0, table).toBe(true); }
    for (const fn of ["session_context", "list_profiles", "leader_board"] as const) expect((await guest.rpc(fn)).error, fn).not.toBeNull();
  });
  it("shows no leads until a profile is open", async () => {
    const db = await signIn(a);
    expect((await db.from("leads").select("id")).data).toEqual([]);
    expect((await db.from("students").select("id")).data).toEqual([]);
    expect((await db.rpc("list_profiles")).data).toHaveLength(4);
    await expect(enroll(db, a)).rejects.toThrow();
  });
  it("keeps PINs, report logs and private functions away from every login", async () => {
    for (const table of ["professor_pins", "profile_sessions", "daily_reports", "platform_admins"] as const) expect((await admin.from(table).select("*")).error, table).not.toBeNull();
    for (const [fn, args] of [["issue_temporary_pin", { p_professor: a.people.Bala.id }], ["check_pin", { p_professor: a.people.Bala.id, p_pin: "1" }], ["start_profile", { p_professor: a.people.Asha.id }], ["platform_reset_admin_pin", { p_professor: a.people.Asha.id }], ["platform_end_sessions", { p_college: b.id }], ["next_follow_up", { p_lead: a.id }], ["mark_missed_follow_ups", {}], ["create_due_messages", {}], ["call_website_job", { p_job: "x" }]] as const)
      expect((await admin.rpc(fn as never, args as never)).error, fn).not.toBeNull();
  });
  it("lets only an admin change the setup", async () => {
    expect((await bala.from("admission_statuses").insert({ college_id: a.id, name: "Extra", sort_order: 9 })).error).not.toBeNull();
    expect((await bala.from("branding_properties").update({ theme_preset: "red" }).eq("college_id", a.id).select("college_id")).data).toEqual([]);
    expect((await bala.from("college_contacts").delete().eq("college_id", a.id).select("id")).data).toEqual([]);
    expect((await bala.from("professors").update({ role: "admin" }).eq("id", a.people.Bala.id)).error).not.toBeNull();
    for (const r of [bala.rpc("reset_pin", { p_professor: a.people.Asha.id }), bala.rpc("move_open_leads", { p_from: a.people.Charan.id, p_to: a.people.Bala.id }), bala.rpc("import_leads", { p_file_name: "x", p_rows: [], p_errors: [] }), bala.rpc("build_daily_report", { p_college: a.id })]) expect((await r).error?.message).toMatch(/admin/i);
    expect((await bala.from("data_transfers").select("id")).data).toEqual([]);
  });
  it("lets only a primary contact add, change or switch off staff", async () => {
    const c = await createCollege({ staff: [{ name: "Asha Owner", role: "admin" }, { name: "Omar Office", role: "admin" }, { name: "Bala Counselor", role: "counselor" }] });
    const [owner, office, counselor] = await Promise.all([as(c, "Asha"), as(c, "Omar"), as(c, "Bala")]);
    const add = (db: Db, name: string) => db.rpc("save_staff", { p_id: null as unknown as string, p_data: { name, role: "counselor" } });
    for (const db of [office, counselor]) {
      expect((await add(db, "Nope")).error?.message).toMatch(/Only a primary contact/);
      expect((await db.rpc("set_staff_active", { p_id: c.people.Bala.id, p_active: false })).error?.message).toMatch(/Only a primary contact/);
      expect((await db.rpc("set_primary_contact", { p_id: c.people.Omar.id, p_on: true })).error?.message).toMatch(/Only a primary contact/);
      expect((await db.rpc("platform_make_primary_contact", { p_professor: c.people.Omar.id })).error).not.toBeNull();
      expect((await db.from("professors").update({ is_primary_contact: true }).eq("id", c.people.Omar.id)).error).not.toBeNull();
    }
    expect((await add(owner, "Esha New")).data).toMatchObject({ pin: expect.stringMatching(/^\d{4}$/) });
    // Another admin can help with a forgotten PIN, but can't get into the primary contact's profile that way.
    expect((await office.rpc("reset_pin", { p_professor: c.people.Bala.id })).data).toMatch(/^\d{4}$/);
    expect((await office.rpc("reset_pin", { p_professor: c.people.Asha.id })).error?.message).toMatch(/Only a primary contact/);
    // Never nobody, never a counselor. Handing over works.
    expect((await owner.rpc("set_primary_contact", { p_id: c.people.Asha.id, p_on: false })).error?.message).toMatch(/at least one primary contact/);
    expect((await owner.rpc("set_primary_contact", { p_id: c.people.Bala.id, p_on: true })).error?.message).toMatch(/active admin/);
    expect((await owner.rpc("set_primary_contact", { p_id: c.people.Omar.id, p_on: true })).error).toBeNull();
    expect((await office.rpc("set_staff_active", { p_id: c.people.Asha.id, p_active: false })).error).toBeNull();
    expect((await office.rpc("set_staff_active", { p_id: c.people.Asha.id, p_active: true })).error).toBeNull();
    expect((await service.from("professors").select("name").eq("college_id", c.id).eq("is_primary_contact", true)).data).toEqual([{ name: "Omar Office" }]);
    const other = await createCollege();
    expect((await office.rpc("set_primary_contact", { p_id: other.people.Asha.id, p_on: true })).error).not.toBeNull();
  });
  it("gives the primary contact an admin profile when the college starts", async () => {
    const c = await createCollege({ staff: [{ name: "Bala Counselor", role: "counselor" }] });
    expect((await service.from("professors").select("name, role, is_primary_contact").eq("college_id", c.id).order("name")).data).toEqual([{ name: "Bala Counselor", role: "counselor", is_primary_contact: false }, { name: "Owner Contact", role: "admin", is_primary_contact: true }]);
  });
  it("lets an admin change branding but not the lead counter, status or login", async () => {
    expect((await admin.from("branding_properties").update({ theme_preset: "red" }).eq("college_id", a.id).select("college_id")).data).toHaveLength(1);
    for (const change of [{ status: "suspended" }, { next_lead_seq: 1 }, { login_id: "x" }, { must_change_password: true }]) expect((await admin.from("colleges").update(change).eq("id", a.id)).error).not.toBeNull();
  });
});

describe("signing in", () => {
  it("locks a profile after five wrong PINs until an admin resets it", async () => {
    const c = await createCollege(), db = await signIn(c), id = c.people.Bala.id;
    for (const left of [4, 3, 2, 1]) expect((await db.rpc("open_profile", { p_professor: id, p_pin: "0000" })).data).toEqual({ result: "wrong_pin", tries_left: left });
    expect((await db.rpc("open_profile", { p_professor: id, p_pin: "0000" })).data).toEqual({ result: "locked" });
    expect((await db.rpc("open_profile", { p_professor: id, p_pin: c.people.Bala.pin })).data).toEqual({ result: "locked" });
    const boss = await as(c, "Asha"), temporary = (await boss.rpc("reset_pin", { p_professor: id })).data!;
    expect((await db.rpc("open_profile", { p_professor: id, p_pin: temporary })).data).toEqual({ result: "must_set_pin" });
    expect((await db.from("leads").select("id")).data).toEqual([]);
    const set = (p_new_pin: string) => db.rpc("set_own_pin", { p_professor: id, p_old_pin: temporary, p_new_pin });
    expect((await set("1111")).data).toEqual({ result: "weak_pin" });
    expect((await set("12")).data).toEqual({ result: "bad_pin" });
    expect((await set("8642")).data).toEqual({ result: "ok" });
    expect((await db.rpc("session_context")).data).toMatchObject({ profile: { id } });
  });
  it("counts wrong PINs correctly when several arrive together", async () => {
    const c = await createCollege(), db = await signIn(c);
    const r = await Promise.all(Array.from({ length: 12 }, () => db.rpc("open_profile", { p_professor: c.people.Bala.id, p_pin: "0000" })));
    expect(r.filter((x) => (x.data as { result: string }).result === "wrong_pin")).toHaveLength(4);
  });
  it("asks for a new college password before any PIN works", async () => {
    const c = await createCollege({ keepTemporaryPins: true }), db = await signIn(c);
    expect((await db.rpc("open_profile", { p_professor: c.people.Asha.id, p_pin: c.people.Asha.pin })).data).toEqual({ result: "change_password" });
  });
  it("keeps two devices on their own profiles", async () => {
    const [one, two] = await Promise.all([as(a, "Bala"), as(a, "Charan")]);
    expect((await one.rpc("session_context")).data).toMatchObject({ profile: { name: "Bala Counselor" } });
    expect((await two.rpc("session_context")).data).toMatchObject({ profile: { name: "Charan Counselor" } });
  });
  it("closes a device at once when it is signed out, switched off or suspended", async () => {
    const c = await createCollege(), [x, y, z] = await Promise.all([as(c, "Bala"), as(c, "Charan"), as(c, "Asha")]);
    await enroll(z, c);
    const seen = async (db: Db) => (await db.from("leads").select("id")).data?.length ?? 0;
    expect(await seen(x)).toBe(1);
    await z.rpc("set_staff_active", { p_id: c.people.Bala.id, p_active: false });
    expect(await seen(x)).toBe(0);
    await service.from("colleges").update({ status: "suspended" }).eq("id", c.id);
    expect(await seen(y)).toBe(0);
    await service.from("colleges").update({ status: "active" }).eq("id", c.id);
    expect(await seen(y)).toBe(1);
    await service.rpc("platform_end_sessions", { p_college: c.id });
    expect(await seen(y)).toBe(0);
    expect(await seen(z)).toBe(0);
  });
});
