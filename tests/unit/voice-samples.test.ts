import { describe, expect, it } from "vitest";
import { type Answer, answerSchema } from "@/lib/voice-note";
import { rupees } from "@/lib/voice-models";
import { mistakes, SAMPLE_CONTEXT, SAMPLES } from "@/lib/voice-samples";

const empty: Answer = { note: "x", channel: null, status: null, lost_reason: null, next_follow_up: null, group: null, batch: null, high_priority: null, school_name: null, city: null };
describe("comparing models", () => {
  it("has a right answer for every sample that the college could really save", () => {
    for (const s of SAMPLES) {
      const answer = { ...empty, ...Object.fromEntries(Object.entries(s.right).map(([k, v]) => [k, v instanceof RegExp ? { school_name: "ZPHS Uppal", city: "Uppal", lost_reason: "Joined another college" }[k] : v.at(-1)])) };
      expect(answerSchema(SAMPLE_CONTEXT).safeParse(answer).error, s.title).toBeUndefined();
      expect(mistakes(s, answer as Answer), s.title).toEqual([]);
    }
  });
  it("marks what is wrong, missing or invented, but not what the lead already has", () => {
    expect(mistakes(SAMPLES[1], { ...empty, status: "Lost", next_follow_up: "2027-04-19", city: "Uppal" })).toEqual(["status", "group", "city"]);
    expect(mistakes(SAMPLES[0], { ...empty, status: "New", group: "MPC", high_priority: false, next_follow_up: "2027-04-17" })).toEqual([]);
  });
  it("works out the price", () => expect(rupees({ input: 4, output: 20 }, 1500, 500)).toBeCloseTo(1.52));
});
