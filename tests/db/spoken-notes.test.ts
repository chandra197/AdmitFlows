import { afterAll, describe, expect, it } from "vitest";
import { anon, as, createCollege, pool, signIn, sql } from "../support";

afterAll(() => pool.end());

describe("counting spoken notes", () => {
  it("keeps closed profiles and visitors out", async () => {
    const c = await createCollege();
    for (const db of [await signIn(c), anon()]) expect((await db.rpc("claim_voice_note")).error).not.toBeNull();
  });
  it("counts recordings, hides the count, and stops at the college's daily limit", async () => {
    const c = await createCollege(), other = await createCollege(), bala = await as(c, "Bala");
    expect((await bala.rpc("claim_voice_note")).error).toBeNull();
    expect((await bala.from("voice_notes").select("id")).data ?? []).toEqual([]);
    await sql("insert into voice_notes (college_id, professor_id) select $1, $2 from generate_series(1, 399)", [c.id, c.people.Bala.id]);
    expect((await bala.rpc("claim_voice_note")).error?.message).toMatch(/type the note/);
    expect((await (await as(other, "Bala")).rpc("claim_voice_note")).error).toBeNull();
  });
});
