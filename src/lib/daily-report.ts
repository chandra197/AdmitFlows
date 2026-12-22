import { formatDate, formatNumber } from "./format";

export type DailyReport = {
  date: string; college: string; new_leads: number; admitted: number; lost: number; completed: number; pending: number; overdue: number; season_leads: number; season_admitted: number; target: number | null;
  sources: { name: string; count: number }[]; staff: { name: string; new_leads: number; completed: number; overdue: number }[];
};

const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const reportSubject = (r: DailyReport) => `${r.college}: ${r.new_leads} new ${r.new_leads === 1 ? "lead" : "leads"}, ${r.admitted} admitted on ${formatDate(r.date)}`;

export function reportHtml(r: DailyReport): string {
  const cell = "padding:10px 12px;border-top:1px solid #dedee2;font-size:14px";
  const box = (label: string, value: number) => `<td style="width:33%;padding:12px;border:1px solid #d3d3d8"><div style="font-size:12px;color:#55555d">${esc(label)}</div><div style="font-size:24px;font-weight:700">${formatNumber(value)}</div></td>`;
  const staff = r.staff.map((s) => `<tr><td style="${cell}">${esc(s.name)}</td>${[s.new_leads, s.completed, s.overdue].map((n, i) => `<td style="${cell};text-align:right${i === 2 && n > 0 ? ";color:#a3222c;font-weight:600" : ""}">${n}</td>`).join("")}</tr>`).join("");
  const target = r.target ? ` of a target of ${formatNumber(r.target)}` : "";
  return `<!doctype html><html><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1b1b1f"><div style="max-width:600px;margin:0 auto;background:#fff;padding:24px">
<h1 style="font-size:20px;margin:0">${esc(r.college)}</h1><p style="margin:4px 0 20px;color:#55555d">Admissions report for ${formatDate(r.date)}</p>
<table role="presentation" style="width:100%;border-collapse:collapse"><tr>${box("New leads", r.new_leads)}${box("Admitted", r.admitted)}${box("Lost", r.lost)}</tr><tr>${box("Follow-ups done", r.completed)}${box("Still pending", r.pending)}${box("Overdue", r.overdue)}</tr></table>
${r.sources.length ? `<p style="font-size:14px;line-height:1.5"><b>Where today's leads came from:</b> ${r.sources.map((s) => `${esc(s.name)} ${s.count}`).join(", ")}</p>` : ""}
<h2 style="font-size:16px;margin:24px 0 8px">Staff today</h2>
<table style="width:100%;border-collapse:collapse"><tr>${["Name", "New leads", "Follow-ups done", "Overdue"].map((h, i) => `<th style="padding:8px 12px;font-size:12px;text-align:${i ? "right" : "left"}">${h}</th>`).join("")}</tr>${staff}</table>
<p style="font-size:14px;margin:24px 0 0"><b>This season:</b> ${formatNumber(r.season_leads)} leads, ${formatNumber(r.season_admitted)} admitted${target}.</p>
<p style="font-size:12px;color:#66666e;margin:24px 0 0">Sent by AdmitFlows every day at 7 PM. An admin can change who gets it in Settings.</p></div></body></html>`;
}

export function reportText(r: DailyReport): string {
  return [`${r.college}: admissions report for ${formatDate(r.date)}`, "", `New leads: ${r.new_leads}`, `Admitted: ${r.admitted}`, `Lost: ${r.lost}`, `Follow-ups done: ${r.completed}`, `Still pending: ${r.pending}`, `Overdue: ${r.overdue}`, "",
    ...r.staff.map((s) => `${s.name}: ${s.new_leads} new leads, ${s.completed} follow-ups done, ${s.overdue} overdue`), "", `This season: ${r.season_leads} leads, ${r.season_admitted} admitted${r.target ? ` of a target of ${r.target}` : ""}.`].join("\n");
}
