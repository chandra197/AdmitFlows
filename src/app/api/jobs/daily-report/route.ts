import { createHash, timingSafeEqual } from "node:crypto";
import { type DailyReport, reportHtml, reportSubject, reportText } from "@/lib/daily-report";
import { env } from "@/lib/env";
import { todayIST } from "@/lib/format";
import { serviceDb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 90;
const digest = (s: string) => createHash("sha256").update(s).digest();

/** Called by Supabase Cron at 7:00, 7:10 and 7:20 PM. Each college gets at most one report a day. */
export async function POST(request: Request) {
  if (!timingSafeEqual(digest(request.headers.get("authorization") ?? ""), digest(`Bearer ${env.jobsSecret}`))) return new Response("Not allowed", { status: 401 });
  if (!env.resendKey) return Response.json({ skipped: "RESEND_API_KEY is not set" });
  const db = serviceDb(), date = todayIST(), result = { sent: 0, failed: 0, skipped: 0 };
  const { data: colleges, error } = await db.from("colleges").select("id, college_contacts(email, receives_daily_report)").eq("status", "active");
  if (error) return Response.json({ error: error.message }, { status: 500 });

  for (const college of colleges) {
    // Claim today's report first, so two runs at once can't both send it.
    const claim = await db.from("daily_reports").insert({ college_id: college.id, report_date: date }).select("id").maybeSingle();
    let id = claim.data?.id;
    if (!id) {
      const stuck = new Date(Date.now() - 5 * 60_000).toISOString();
      const retry = await db.from("daily_reports").update({ status: "sending", error: null, updated_at: new Date().toISOString() }).eq("college_id", college.id).eq("report_date", date)
        .or(`status.eq.failed,and(status.eq.sending,updated_at.lt.${stuck})`).select("id").maybeSingle();
      id = retry.data?.id;
    }
    if (!id) { result.skipped++; continue; }
    const finish = (change: { status: string; error?: string; recipients?: string[] }) => db.from("daily_reports").update({ ...change, updated_at: new Date().toISOString() }).eq("id", id);
    const to = [...new Set(college.college_contacts.filter((c) => c.receives_daily_report && c.email).map((c) => c.email!))].slice(0, 50);
    if (!to.length) { await finish({ status: "no_recipients" }); result.skipped++; continue; }
    try {
      const report = await db.rpc("build_daily_report", { p_college: college.id, p_date: date });
      if (report.error) throw new Error(report.error.message);
      const r = report.data as unknown as DailyReport;
      const response = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
        method: "POST", signal: AbortSignal.timeout(15_000),
        // Resend ignores a repeat with the same key, in case the first answer got lost.
        headers: { Authorization: `Bearer ${env.resendKey}`, "Content-Type": "application/json", "Idempotency-Key": `daily-${college.id}-${date}` },
        body: JSON.stringify({ from: env.reportFrom, to, subject: reportSubject(r), html: reportHtml(r), text: reportText(r) }),
      });
      if (!response.ok) throw new Error(`Resend answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
      await finish({ status: "sent", recipients: to });
      result.sent++;
    } catch (e) {
      console.error("Daily report failed", college.id, e);
      await finish({ status: "failed", error: e instanceof Error ? e.message : "Unknown error" });
      result.failed++;
    }
  }
  return Response.json(result, { status: result.failed ? 500 : 200 });
}
