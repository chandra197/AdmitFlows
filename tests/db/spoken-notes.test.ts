import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays } from "@/lib/format";
import { anon, as, type College, createCollege, type Db, enroll, pool, service, signIn, sql, today } from "../support";

let c: College, bala: Db, charan: Db, t: string;
beforeAll(async () => { c = await createCollege(); [bala, charan] = await Promise.all([as(c, "Bala"), as(c, "Charan")]); t = await today(); });
afterAll(() => pool.end());
const save = (db: Db, lead: string, p: Record<string, unknown> = {}, more = {}) => db.rpc("save_call_note", { p_lead: lead, p_notes: "Spoke to the father", p_channel: "call", p: p as never, ...more });
const lead = async (id: string) => (await service.from("leads").select("*, students!leads_college_id_student_id_fkey(school_name, city, parent_name)").eq("id", id).single()).data!;
const followUps = async (id: string) => (await service.from("follow_ups").select("status, due_on, notes, completed_by").eq("lead_id", id).order("created_at")).data!;

describe("saving a spoken note", () => {
  it("saves the note, the next date and the lead's changes together", async () => {
    const l = await enroll(bala, c, { city: "Uppal" });
    const r = await save(charan, l.id, { status_id: c.statuses.Contacted, course_id: c.courses.BiPC, is_high_priority: true, school_name: "ZPHS", next_due: addDays(t, 5) });
    expect(r.data).toMatchObject({ next_due: addDays(t, 5) });
    expect(await lead(l.id)).toMatchObject({ status_id: c.statuses.Contacted, course_id: c.courses.BiPC, is_high_priority: true, assigned_to: c.people.Bala.id, students: { school_name: "ZPHS", city: "Uppal", parent_name: "Suresh Teja" } });
    expect(await followUps(l.id)).toEqual(expect.arrayContaining([expect.objectContaining({ status: "completed", completed_by: c.people.Charan.id }), expect.objectContaining({ status: "pending", due_on: addDays(t, 5) })]));
    expect((await service.from("lead_history").select("field_name").eq("lead_id", l.id).eq("changed_by", c.people.Charan.id)).data!.map((h) => h.field_name)).toEqual(expect.arrayContaining(["status", "course", "is_high_priority"]));
  });
  it("uses the usual date when none was said, and leaves the rest alone", async () => {
    const l = await enroll(bala, c), before = await lead(l.id);
    expect((await save(bala, l.id)).data).toMatchObject({ next_due: addDays(t, 3) });
    expect(await lead(l.id)).toEqual(before);
  });
  it("clears a batch of the old group", async () => {
    const [b] = await sql<{ id: string }>("select id from course_batches where course_id = $1 limit 1", [c.courses.MPC]);
    const l = await enroll(bala, c, { batch_id: b.id });
    await save(bala, l.id, { is_high_priority: true });
    expect((await lead(l.id)).batch_id).toBe(b.id);
    expect((await save(bala, l.id, { course_id: c.courses.BiPC })).error).toBeNull();
    expect((await lead(l.id)).batch_id).toBeNull();
  });
  it("closes the lead with a reason and leaves no follow-up", async () => {
    const l = await enroll(bala, c);
    expect((await save(bala, l.id, { status_id: c.statuses.Lost, lost_reason: "Too far", next_due: addDays(t, 2) })).data).toMatchObject({ next_due: null });
    expect((await followUps(l.id)).some((f) => f.status === "pending")).toBe(false);
  });
  it("saves nothing at all when one part is refused", async () => {
    const l = await enroll(bala, c), before = await followUps(l.id);
    for (const p of [{ status_id: c.statuses.Lost }, { next_due: addDays(t, -1) }, { next_due: addDays(t, 400) }]) expect((await save(bala, l.id, p)).error).not.toBeNull();
    expect(await followUps(l.id)).toEqual(before);
  });
  it("never moves a date without a note", async () => { const l = await enroll(bala, c); expect((await bala.rpc("set_next_follow_up", { p_lead: l.id, p_due: addDays(t, 30) })).error?.message).toMatch(/Add a note/); });
  it("keeps other colleges, closed profiles and visitors out", async () => {
    const l = await enroll(bala, c), other = await createCollege(), outsider = await as(other, "Bala");
    for (const db of [outsider, await signIn(c), anon()]) {
      expect((await save(db, l.id, { is_high_priority: true })).error).not.toBeNull();
      expect((await db.rpc("claim_voice_note", { p_lead: l.id })).error).not.toBeNull();
      expect((await db.rpc("set_next_follow_up", { p_lead: l.id, p_due: addDays(t, 5) })).error).not.toBeNull();
    }
    expect((await save(bala, l.id, { status_id: other.statuses.Contacted })).error).not.toBeNull();
    expect((await save(bala, l.id, { course_id: other.courses.MPC })).error).not.toBeNull();
    expect((await lead(l.id)).is_high_priority).toBe(false);
  });
  it("counts recordings, hides the count, and stops at the daily limit", async () => {
    const x = await createCollege(), db = await as(x, "Bala"), l = await enroll(db, x);
    expect((await db.rpc("claim_voice_note", { p_lead: l.id })).error).toBeNull();
    expect((await db.from("voice_notes").select("id")).data ?? []).toEqual([]);
    await sql("insert into voice_notes (college_id, lead_id, professor_id) select $1, $2, $3 from generate_series(1, 399)", [x.id, l.id, x.people.Bala.id]);
    expect((await db.rpc("claim_voice_note", { p_lead: l.id })).error?.message).toMatch(/type the note/);
  });
});
