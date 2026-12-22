import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { as, createCollege, enroll, service, today } from "../support";

type Email = { from: string; to: string[]; subject: string; html: string };
// The website has to be started with RESEND_API_URL=http://127.0.0.1:4010 for this test.
test.skip(process.env.RESEND_API_URL !== "http://127.0.0.1:4010", "No stand-in email service is set");

test("the 7 PM report goes out once, and a failed one is sent again", async ({ request }) => {
  const [c, quiet] = await Promise.all([createCollege(), createCollege()]);
  await enroll(await as(c, "Bala"), c);
  await service.from("college_contacts").update({ receives_daily_report: false }).eq("college_id", quiet.id);
  const inbox: Email[] = [], keys: string[] = [];
  let refuse = true;
  const mail = createServer((req, res) => {
    let body = "";
    req.on("data", (x) => (body += x)).on("end", () => {
      const email = JSON.parse(body) as Email;
      if (email.subject.startsWith(c.name)) { keys.push(String(req.headers["idempotency-key"])); if (refuse) { res.writeHead(500).end("busy"); return; } inbox.push(email); }
      res.writeHead(200, { "Content-Type": "application/json" }).end('{"id":"x"}');
    });
  });
  await new Promise<void>((done) => mail.listen(4010, "127.0.0.1", done));
  try {
    const call = (secret = process.env.JOBS_SECRET) => request.post("/api/jobs/daily-report", { headers: { Authorization: `Bearer ${secret}` } });
    const state = async (id: string) => (await service.from("daily_reports").select("status, recipients, report_date").eq("college_id", id)).data;
    expect((await call("wrong")).status()).toBe(401);
    expect((await request.post("/api/jobs/daily-report")).status()).toBe(401);
    expect((await call()).status()).toBe(500);
    expect(await state(c.id)).toMatchObject([{ status: "failed" }]);
    refuse = false;
    await Promise.all([call(), call()]);
    await call();
    expect(inbox).toHaveLength(1);
    expect(inbox[0]).toMatchObject({ to: ["owner@college.example"], subject: expect.stringContaining("1 new lead, 0 admitted") });
    expect(new Set(keys)).toEqual(new Set([`daily-${c.id}-${await today()}`]));
    expect(await state(c.id)).toEqual([{ status: "sent", recipients: ["owner@college.example"], report_date: await today() }]);
    expect(await state(quiet.id)).toMatchObject([{ status: "no_recipients" }]);
  } finally { mail.closeAllConnections(); mail.close(); }
});
