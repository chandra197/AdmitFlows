import { describe, expect, it } from "vitest";
import { type Answer, answerSchema, changesSchema, question, toDraft, type VoiceContext } from "@/lib/voice-note";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const context: VoiceContext = {
  today: "2027-04-14",
  now: { status_id: id(1), course_id: id(11), batch_id: id(21), is_high_priority: false, school_name: "ZPHS Uppal", city: "" },
  statuses: [{ id: id(1), name: "New", category: "open", is_active: true }, { id: id(2), name: "Contacted", category: "open", is_active: true }, { id: id(3), name: "Lost", category: "lost", is_active: true }, { id: id(4), name: "Old", category: "open", is_active: false }],
  courses: [{ id: id(11), name: "MPC", is_active: true, batches: [{ id: id(21), name: "Regular", is_active: true }, { id: id(22), name: "Spark", is_active: true }] }, { id: id(12), name: "BiPC", is_active: true, batches: [{ id: id(23), name: "Regular", is_active: true }] }],
};
const answer = (more: Partial<Answer> = {}): Answer => ({ note: "Spoke to the father.", channel: null, status: null, lost_reason: null, next_follow_up: null, group: null, batch: null, high_priority: null, school_name: null, city: null, ...more });
const changes = (more: Partial<Answer>) => toDraft(answer(more), context).changes;

describe("spoken notes", () => {
  it("changes nothing that was not said or is already true", () => {
    expect(changes({})).toEqual({});
    expect(changes({ status: "New", group: "MPC", batch: "Regular", high_priority: false, school_name: "zphs uppal" })).toEqual({});
  });
  it("fills in what was said", () => {
    expect(toDraft(answer({ channel: "call", status: "Contacted", next_follow_up: "2027-04-17", high_priority: true, city: " Uppal " }), context)).toEqual({ notes: "Spoke to the father.", channel: "call", changes: { status_id: id(2), next_due: "2027-04-17", is_high_priority: true, city: "Uppal" } });
  });
  it("takes a batch from the group it belongs to", () => {
    expect(changes({ batch: "Spark" })).toEqual({ batch_id: id(22) });
    expect(changes({ group: "BiPC", batch: "Regular" })).toEqual({ course_id: id(12), batch_id: id(23) });
    expect(changes({ group: "BiPC", batch: "Spark" })).toEqual({ course_id: id(12) });
  });
  it("drops impossible dates, and a next date on a closed lead", () => {
    for (const next_follow_up of ["2027-04-13", "2029-01-01", "2027-02-30", "Saturday"]) expect(changes({ next_follow_up })).toEqual({});
    expect(changes({ status: "Lost", lost_reason: "Fees too high", next_follow_up: "2027-04-17" })).toEqual({ status_id: id(3), lost_reason: "Fees too high" });
  });
  it("only allows statuses and groups the college uses", () => {
    expect(answerSchema(context).safeParse(answer({ status: "Old" })).success).toBe(false);
    expect(answerSchema(context).safeParse(answer({ group: "CEC" })).success).toBe(false);
    expect(changesSchema.safeParse({ next_due: "soon" }).success).toBe(false);
  });
  it("gives the weekday for every date in the calendar", () => {
    const q = question("Call on Saturday", context, { student: "Ananya", parent: "Suresh" });
    expect(q).toContain("Today: Wednesday 2027-04-14");
    expect(q).toContain("Saturday 2027-04-17");
  });
});
