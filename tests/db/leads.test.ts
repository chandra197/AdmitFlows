import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays } from "@/lib/format";
import { as, type College, createCollege, type Db, enroll, phoneNumber, pool, service, sql, today } from "../support";

let c: College, admin: Db, bala: Db, charan: Db, t: string;
beforeAll(async () => { c = await createCollege(); [admin, bala, charan] = await Promise.all([as(c, "Asha"), as(c, "Bala"), as(c, "Charan")]); t = await today(); });
afterAll(() => pool.end());

const pending = async (lead: string) => (await service.from("follow_ups").select("*").eq("lead_id", lead).eq("status", "pending")).data!;
const log = (db: Db, lead: string, more = {}) => db.rpc("log_follow_up", { p_lead: lead, p_notes: "Spoke to the father", p_channel: "call", ...more });
const due = (lead: string, days: number) => sql("update follow_ups set due_on = today_ist() + $2::int where lead_id = $1 and status = 'pending'", [lead, days]);
const lead = async (id: string) => (await service.from("leads").select("*").eq("id", id).single()).data!;

describe("enrolling", () => {
  it("gives a number, an owner, a follow-up in 3 days and a welcome message", async () => {
    const l = await enroll(bala, c);
    expect(l.lead_number).toMatch(new RegExp(`^${c.code}-\\d{4}$`));
    expect(await lead(l.id)).toMatchObject({ enrolled_by: c.people.Bala.id, assigned_to: c.people.Bala.id, status_id: c.statuses.New });
    expect(await pending(l.id)).toMatchObject([{ due_on: addDays(t, 3), type: "scheduled", assigned_to: c.people.Bala.id }]);
    expect((await service.from("messages").select("status").eq("lead_id", l.id)).data).toEqual([{ status: "due" }]);
  });
  it("prepares no message without consent", async () => { const l = await enroll(bala, c, { consent: false }); expect((await service.from("messages").select("id").eq("lead_id", l.id)).data).toEqual([]); });
  it("never repeats or skips a number when many are saved together", async () => {
    const x = await createCollege(), [p, q] = await Promise.all([as(x, "Bala"), as(x, "Charan")]);
    const made = await Promise.all(Array.from({ length: 30 }, (_, i) => enroll(i % 2 ? p : q, x)));
    expect(made.map((m) => Number(m.lead_number.split("-")[1])).sort((m, n) => m - n)).toEqual(Array.from({ length: 30 }, (_, i) => 1001 + i));
  });
  it("can't be saved in someone else's name", async () => {
    const s = (await bala.from("students").insert({ college_id: c.id, full_name: "X", parent_name: "Y", parent_phone: phoneNumber() }).select("id").single()).data!;
    const { data } = await bala.from("leads").insert({ college_id: c.id, lead_number: "FAKE-1", student_id: s.id, course_id: c.courses.MPC, status_id: c.statuses.New, enrolled_by: c.people.Charan.id, assigned_to: c.people.Charan.id, source: "Other", admission_year: 2020 }).select("id").single();
    expect(await lead(data!.id)).toMatchObject({ enrolled_by: c.people.Bala.id, assigned_to: c.people.Bala.id, lead_number: expect.stringMatching(c.code) });
  });
});

describe("follow-ups", () => {
  it("counts a call before the due date as unscheduled and restarts the clock", async () => {
    const l = await enroll(bala, c); await due(l.id, 1);
    expect((await log(charan, l.id)).data).toMatchObject({ type: "unscheduled", next_due: addDays(t, 3) });
    expect(await pending(l.id)).toHaveLength(1);
    expect((await lead(l.id)).assigned_to).toBe(c.people.Bala.id);
  });
  it("completes the scheduled one when it is due or overdue", async () => {
    for (const days of [0, -2]) { const l = await enroll(bala, c); await due(l.id, days); expect((await log(charan, l.id)).data).toMatchObject({ type: "scheduled", next_due: addDays(t, 3) });
      expect((await service.from("follow_ups").select("completed_by, assigned_to").eq("lead_id", l.id).eq("status", "completed")).data).toEqual([{ completed_by: c.people.Charan.id, assigned_to: c.people.Bala.id }]); }
  });
  it("completes an early one when it was opened directly", async () => { const l = await enroll(bala, c), [f] = await pending(l.id); expect((await log(bala, l.id, { p_follow_up: f.id })).data).toMatchObject({ type: "scheduled", number: f.follow_up_number }); });
  it("leaves one pending follow-up when two people log at the same moment", async () => {
    const l = await enroll(bala, c); await due(l.id, 0);
    const r = await Promise.all([log(bala, l.id), log(charan, l.id)]);
    expect(r.map((x) => x.error)).toEqual([null, null]);
    expect(await pending(l.id)).toHaveLength(1);
    expect((await service.from("follow_ups").select("id").eq("lead_id", l.id).eq("status", "completed")).data).toHaveLength(2);
  });
  it("needs a note, and a note can't be changed later", async () => {
    const l = await enroll(bala, c);
    expect((await log(bala, l.id, { p_notes: "  " })).error).not.toBeNull();
    await log(bala, l.id);
    expect((await admin.from("follow_ups").update({ notes: "changed" }).eq("lead_id", l.id).eq("status", "completed").select("id")).data).toEqual([]);
  });
  it("becomes Missed after 3 days overdue and comes back on today's list", async () => {
    const [late, almost] = await Promise.all([enroll(bala, c), enroll(bala, c)]);
    await due(late.id, -4); await due(almost.id, -3);
    await service.rpc("mark_missed_follow_ups");
    expect((await service.from("follow_ups").select("status, due_on").eq("lead_id", late.id).order("due_on")).data).toEqual([{ status: "missed", due_on: addDays(t, -4) }, { status: "pending", due_on: t }]);
    expect(await pending(almost.id)).toHaveLength(1);
  });
});

describe("who has the lead", () => {
  it("moves by Take over or by an admin only, with its follow-up and history", async () => {
    const l = await enroll(bala, c);
    expect((await bala.from("leads").update({ assigned_to: c.people.Divya.id }).eq("id", l.id)).error?.message).toMatch(/Only an admin/);
    await charan.from("leads").update({ assigned_to: c.people.Charan.id }).eq("id", l.id);
    expect((await pending(l.id))[0].assigned_to).toBe(c.people.Charan.id);
    await admin.from("leads").update({ assigned_to: c.people.Divya.id }).eq("id", l.id);
    expect(await lead(l.id)).toMatchObject({ assigned_to: c.people.Divya.id, enrolled_by: c.people.Bala.id });
    expect((await service.from("lead_history").select("old_value, new_value, changed_by").eq("lead_id", l.id).order("changed_at")).data).toEqual([{ old_value: "Bala Counselor", new_value: "Charan Counselor", changed_by: c.people.Charan.id }, { old_value: "Charan Counselor", new_value: "Divya Desk", changed_by: c.people.Asha.id }]);
  });
  it("asks who takes the open leads before a profile is switched off", async () => {
    const x = await createCollege(), [boss, p] = await Promise.all([as(x, "Asha"), as(x, "Bala")]), l = await enroll(p, x);
    expect((await boss.rpc("set_staff_active", { p_id: x.people.Bala.id, p_active: false })).error?.message).toMatch(/1 open leads/);
    expect((await boss.rpc("set_staff_active", { p_id: x.people.Bala.id, p_active: false, p_move_to: x.people.Charan.id })).data).toMatchObject({ moved: 1 });
    expect((await pending(l.id))[0].assigned_to).toBe(x.people.Charan.id);
    expect((await boss.from("leads").update({ assigned_to: x.people.Bala.id }).eq("id", l.id)).error?.message).toMatch(/no longer active/);
  });
  it("always keeps one admin", async () => {
    const x = await createCollege(), boss = await as(x, "Asha");
    expect((await boss.rpc("set_staff_active", { p_id: x.people.Asha.id, p_active: false })).error?.message).toMatch(/at least one active admin/);
    expect((await boss.rpc("save_staff", { p_id: x.people.Asha.id, p_data: { name: "Asha", role: "counselor" } })).error?.message).toMatch(/at least one active admin/);
  });
});

describe("closing and deleting", () => {
  it("needs a reason for Lost, stops follow-ups and messages, and starts again when reopened", async () => {
    const l = await enroll(bala, c), set = (change: { status_id: string; lost_reason?: string }) => bala.from("leads").update(change).eq("id", l.id);
    expect((await set({ status_id: c.statuses.Lost })).error?.message).toMatch(/reason/);
    expect((await set({ status_id: c.statuses.Lost, lost_reason: "Joined elsewhere" })).error).toBeNull();
    expect(await pending(l.id)).toEqual([]);
    expect((await service.from("messages").select("status").eq("lead_id", l.id)).data).toEqual([{ status: "skipped" }]);
    await log(bala, l.id); expect(await pending(l.id)).toEqual([]);
    await set({ status_id: c.statuses.Contacted });
    expect(await pending(l.id)).toHaveLength(1); expect((await lead(l.id)).lost_reason).toBeNull();
  });
  it("lets only an admin delete, and the lead can come back", async () => {
    const l = await enroll(bala, c), now = new Date().toISOString();
    expect((await bala.from("leads").update({ deleted_at: now }).eq("id", l.id)).error).not.toBeNull();
    expect((await admin.from("leads").update({ deleted_at: now }).eq("id", l.id)).error).toBeNull();
    expect((await bala.from("leads").select("id").eq("id", l.id)).data).toEqual([]);
    expect((await admin.from("leads").delete().eq("id", l.id)).error).not.toBeNull();
    await admin.from("leads").update({ deleted_at: null }).eq("id", l.id);
    expect(await pending(l.id)).toHaveLength(1);
  });
  it("refuses to save over someone else's change", async () => {
    const l = await enroll(bala, c), old = await lead(l.id), s = (await service.from("students").select("*").eq("id", old.student_id).single()).data!;
    const data = { ...s, course_id: old.course_id, batch_id: null, status_id: c.statuses.Contacted, source: old.source, is_high_priority: true, messages_paused: false, consent: true, opted_out: false, updated_at: old.updated_at };
    expect((await bala.rpc("update_lead", { p_lead: l.id, p: data as never })).error).toBeNull();
    expect((await charan.rpc("update_lead", { p_lead: l.id, p: data as never })).error?.message).toMatch(/Someone else changed/);
  });
});

describe("messages", () => {
  const age = (id: string, days: number) => sql("update leads set created_at = created_at where false").then(() => sql("alter table leads disable trigger leads_bu")).then(() => sql("update leads set created_at = now() - make_interval(days => $2::int) where id = $1", [id, days])).finally(() => sql("alter table leads enable trigger leads_bu"));
  it("lists each timed message once, on its day, and skips people who stopped", async () => {
    const x = await createCollege(), p = await as(x, "Bala");
    const [day3, day1, paused, closed, noConsent] = [await enroll(p, x), await enroll(p, x), await enroll(p, x), await enroll(p, x), await enroll(p, x, { consent: false })];
    for (const l of [day3, paused, closed, noConsent]) await age(l.id, 3);
    await age(day1.id, 1);
    await p.from("leads").update({ messages_paused_at: new Date().toISOString() }).eq("id", paused.id);
    await p.from("leads").update({ status_id: x.statuses.Admitted }).eq("id", closed.id);
    await service.rpc("create_due_messages"); await service.rpc("create_due_messages");
    const { data } = await service.from("messages").select("lead_id").eq("college_id", x.id).not("schedule_step_id", "is", null);
    expect(data).toEqual([{ lead_id: day3.id }]);
  });
  it("stops for every child of a parent who opts out", async () => {
    const phone = phoneNumber(), [l1, l2] = [await enroll(bala, c, { parent_phone: phone }), await enroll(bala, c, { parent_phone: phone })];
    await bala.from("students").update({ whatsapp_opted_out_at: new Date().toISOString() }).eq("id", (await lead(l1.id)).student_id);
    const l3 = await enroll(bala, c, { parent_phone: phone });
    const { data } = await service.from("messages").select("lead_id, status").in("lead_id", [l1.id, l2.id, l3.id]);
    expect(data!.every((m) => m.status === "skipped")).toBe(true); expect(data!.some((m) => m.lead_id === l3.id)).toBe(false);
  });
  it("records who sent it, once", async () => {
    const l = await enroll(bala, c), change = { status: "sent", sent_by: c.people.Bala.id, sent_at: new Date().toISOString(), phone: "+91", body: "x" };
    expect((await charan.from("messages").update(change).eq("lead_id", l.id)).error).not.toBeNull();
    expect((await bala.from("messages").update(change).eq("lead_id", l.id).select("id")).data).toHaveLength(1);
    expect((await bala.from("messages").update(change).eq("lead_id", l.id).select("id")).data ?? []).toHaveLength(0);
  });
});

describe("import, dashboard and reports", () => {
  it("imports a full file of 1,000 rows and carries on numbering after it", async () => {
    const x = await createCollege(), boss = await as(x, "Asha");
    await enroll(boss, x);
    const rows = Array.from({ length: 1000 }, (_, i) => ({ full_name: `S${i}`, parent_name: "P", parent_phone: phoneNumber(), course_id: x.courses.MPC, status_id: x.statuses.New, source: "Other" }));
    expect((await boss.rpc("import_leads", { p_file_name: "a.xlsx", p_rows: rows, p_errors: [] })).data).toEqual({ imported: 1000 });
    expect((await enroll(boss, x)).lead_number).toBe(`${x.code}-2002`);
    expect(await sql("select count(distinct follow_up_number)::int f, count(distinct lead_id)::int l from follow_ups where college_id = $1", [x.id])).toEqual([{ f: 1002, l: 1002 }]);
  });
  it("imports for a named counselor, spreads first calls, sends nothing, and saves all or none", async () => {
    const x = await createCollege(), boss = await as(x, "Asha");
    const row = (i: number) => ({ full_name: `S${i}`, parent_name: "P", parent_phone: phoneNumber(), course_id: x.courses.MPC, status_id: x.statuses.New, source: "Other", professor_id: x.people.Charan.id });
    expect((await boss.rpc("import_leads", { p_file_name: "a.xlsx", p_rows: Array.from({ length: 6 }, (_, i) => row(i)), p_errors: [] })).data).toEqual({ imported: 6 });
    const { data } = await service.from("follow_ups").select("due_on, assigned_to").eq("college_id", x.id);
    expect(new Set(data!.map((f) => f.due_on))).toEqual(new Set([1, 2, 3].map((n) => addDays(t, n))));
    expect(data!.every((f) => f.assigned_to === x.people.Charan.id)).toBe(true);
    expect((await service.from("messages").select("id").eq("college_id", x.id)).data).toEqual([]);
    expect((await boss.rpc("import_leads", { p_file_name: "b.xlsx", p_rows: [row(7), { ...row(8), course_id: c.courses.MPC }], p_errors: [] })).error).not.toBeNull();
    expect((await service.from("leads").select("id").eq("college_id", x.id)).data).toHaveLength(6);
  });
  it("adds up", async () => {
    const x = await createCollege(), [boss, p, q] = await Promise.all([as(x, "Asha"), as(x, "Bala"), as(x, "Charan")]);
    const [l1, l2, l3] = [await enroll(p, x, { is_high_priority: true }), await enroll(p, x, { source: "Referral" }), await enroll(q, x)];
    await due(l1.id, 0); await log(q, l1.id);
    await due(l3.id, -1);
    await p.from("leads").update({ status_id: x.statuses.Visited }).eq("id", l2.id);
    await p.from("leads").update({ status_id: x.statuses.Lost, lost_reason: "Fees" }).eq("id", l2.id);
    await q.from("leads").update({ assigned_to: x.people.Charan.id }).eq("id", l1.id);
    await q.from("leads").update({ status_id: x.statuses.Admitted }).eq("id", l1.id);
    expect((await boss.rpc("dashboard_stats", { p_from: t, p_to: t })).data).toMatchObject({ total: 3, high: 1, admitted: 1, p_admitted: 1, fu_pending: 1, fu_overdue: 1, fu_done: 1 });
    expect((await boss.rpc("leader_board")).data).toEqual([{ name: "Bala Counselor", total: 2, active: 0, converted: 1 }, { name: "Charan Counselor", total: 1, active: 1, converted: 0 }]);
    const r = (await boss.rpc("report_stats", {})).data as { total: number; admitted: number; funnel: { name: string; count: number }[]; sources: unknown[]; activity: { name: string }[] };
    expect(r).toMatchObject({ total: 3, admitted: 1, completed: 1, missed: 0 });
    expect(Object.fromEntries(r.funnel.map((f) => [f.name, f.count]))).toEqual({ New: 3, Contacted: 2, "Campus Visit Scheduled": 2, Visited: 2, "Fee Discussed": 1, Admitted: 1 });
    expect(r.sources).toEqual([{ name: "Walk-in", count: 2, admitted: 1 }, { name: "Referral", count: 1, admitted: 0 }]);
    expect(r.activity.find((s) => s.name.startsWith("Charan"))).toMatchObject({ enrolled: 1, completed: 1, calls: 1, overdue: 1 });
    expect((await boss.rpc("build_daily_report", { p_college: x.id })).data).toMatchObject({ new_leads: 3, admitted: 1, lost: 1, completed: 1, overdue: 1, season_leads: 3, target: 300 });
    await boss.from("colleges").update({ admission_year: 2031 }).eq("id", x.id);
    expect((await boss.rpc("dashboard_stats", { p_from: t, p_to: t })).data).toMatchObject({ total: 0 });
  });
});
