import { exportWorkbook } from "@/lib/excel";
import { formatDate, todayIST } from "@/lib/format";
import { findLeads } from "@/lib/lead-query";
import { displayPhone } from "@/lib/phone";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";

const columns = ([["Lead Id", 12], ["Student Name", 24], ["Parent Name", 24], ["Parent Phone", 18], ["Student Phone", 18], ["Group", 10], ["Batch", 12], ["Source", 15], ["Status", 24], ["Lost Reason", 24], ["Counselor", 20], ["Enrolled By", 20],
  ["High Priority", 13], ["10th Board", 12], ["School Name", 26], ["Address", 32], ["City", 16], ["Next Follow Up", 16], ["Created", 14], ["Notes", 40]] as const).map(([header, width]) => ({ header, width }));

export async function GET(request: Request) {
  const session = await requireCollegeAdmin();
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const rows: (string | null)[][] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await findLeads(params, session, from, 1000);
    if (error && error.code !== "PGRST103") return new Response("The export didn't work. Please try again.", { status: 500 });
    for (const r of data ?? []) rows.push([r.lead_number, r.student, r.parent, displayPhone(r.parent_phone), displayPhone(r.student_phone), r.course, r.batch, r.source, r.status, r.lost_reason, r.assigned_to_name, r.enrolled_by_name,
      r.is_high_priority ? "Yes" : "No", r.tenth_board, r.school_name, r.address, r.city, formatDate(r.next_follow_up), formatDate(r.created_at), r.first_note]);
    if ((data?.length ?? 0) < 1000) break;
  }
  const name = `${session.college.code_prefix}-leads-${todayIST()}.xlsx`;
  // Recorded before the file leaves, so no export goes unlogged.
  const { error } = await (await db()).from("data_transfers").insert({ college_id: session.college.id, direction: "export", done_by: session.profile.id, file_name: name, row_count: rows.length });
  if (error) return new Response("The export didn't work. Please try again.", { status: 500 });
  return new Response(new Uint8Array(await exportWorkbook(columns, rows)), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
