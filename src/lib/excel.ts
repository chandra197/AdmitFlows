import "server-only";
import ExcelJS from "exceljs";
import { BOARDS, type CourseOption, SOURCES, type StatusOption } from "./leads";
import { normalizePhone } from "./phone";

const HEADERS = ["Student Name", "Parent Name", "Parent Phone", "Student Phone", "Group", "Batch", "Source", "Status", "Lost Reason", "Counselor", "High Priority", "10th Board", "School Name", "Address", "City", "Notes"] as const;
type Header = (typeof HEADERS)[number];
const REQUIRED: Header[] = ["Student Name", "Parent Name", "Parent Phone", "Group"];
export const MAX_ROWS = 2000;

export type ImportRow = {
  full_name: string; parent_name: string; parent_phone: string; student_phone: string | null; course_id: string; batch_id: string | null; source: string; status_id: string;
  lost_reason: string | null; professor_id: string | null; is_high_priority: boolean; tenth_board: string | null; school_name: string | null; address: string | null; city: string | null; first_note: string | null;
};
export type RowProblem = { row: number; student: string; problem: string };
export type Lookups = { courses: CourseOption[]; statuses: StatusOption[]; staff: { id: string; name: string; emp_id: string | null }[]; existing: Map<string, string[]> };
export type ImportCheck = { rows: ImportRow[]; problems: RowProblem[]; repeats: RowProblem[] };

function header(sheet: ExcelJS.Worksheet) {
  const row = sheet.getRow(1);
  row.font = { bold: true, color: { argb: "FFFFFFFF" } };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F1E3D" } };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
}

export async function importTemplate(l: Pick<Lookups, "courses" | "statuses" | "staff">): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Leads");
  sheet.columns = HEADERS.map((h) => ({ header: REQUIRED.includes(h) ? `${h} *` : h, width: Math.max(14, h.length + 4), style: h.includes("Phone") ? { numFmt: "@" } : {} }));
  header(sheet);
  const help = book.addWorksheet("How to fill this");
  help.columns = [{ header: "Column", width: 18 }, { header: "What to enter", width: 90 }];
  header(help);
  const names = (list: string[]) => list.join(", ");
  help.addRows([
    ["Columns with *", "Must be filled. Leave the others empty if you don't know."],
    ["Parent Phone", "10 digits, such as 9876543210"],
    ["Group", names(l.courses.filter((c) => c.is_active).map((c) => c.name))],
    ["Batch", l.courses.filter((c) => c.is_active).map((c) => `${c.name}: ${names(c.batches.filter((b) => b.is_active).map((b) => b.name))}`).join("; ")],
    ["Source", `${names(SOURCES)}. Empty becomes Other`],
    ["Status", `${names(l.statuses.filter((s) => s.is_active).map((s) => s.name))}. Empty becomes the first one`],
    ["Lost Reason", "Only for lost leads"],
    ["Counselor", `${names(l.staff.map((s) => s.name))}. Name or employee ID. Empty gives the lead to you`],
    ["High Priority", "Yes or No"],
    ["10th Board", names(BOARDS)],
  ]);
  return Buffer.from(await book.xlsx.writeBuffer());
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((t) => t.text).join("").trim();
    if ("text" in value) return cellText(value.text as ExcelJS.CellValue);
    if ("result" in value) return cellText(value.result as ExcelJS.CellValue);
    return "";
  }
  return String(value).trim();
}

/** Reads a filled-in template. Nothing is saved here. */
export async function readImport(file: ArrayBuffer, l: Lookups, skipRepeats: boolean): Promise<ImportCheck | { error: string }> {
  const book = new ExcelJS.Workbook();
  try { await book.xlsx.load(file); } catch { return { error: "This file can't be read. Save it as an Excel workbook (.xlsx) and try again." }; }
  const sheet = book.getWorksheet("Leads") ?? book.worksheets[0];
  if (!sheet) return { error: "This workbook has no sheets." };
  const same = (a: string, b: string) => a.toLowerCase().replace(/\s+/g, " ") === b.toLowerCase().replace(/\s+/g, " ");
  const at = new Map<Header, number>();
  sheet.getRow(1).eachCell((cell, n) => {
    const title = cellText(cell.value).replace(/\s*\*$/, "");
    const known = HEADERS.find((h) => same(h, title));
    if (known) at.set(known, n);
  });
  const missing = REQUIRED.filter((h) => !at.has(h));
  if (missing.length) return { error: `The first row must have these columns: ${missing.join(", ")}. Download the template to get them.` };

  const rows: ImportRow[] = [], problems: RowProblem[] = [], repeats: RowProblem[] = [];
  const seen = new Map([...l.existing].map(([k, v]) => [k, [...v]]));
  const firstStatus = l.statuses.find((s) => s.is_active && s.category === "open")!;
  let filled = 0;
  for (let n = 2; n <= sheet.rowCount; n++) {
    const get = (h: Header) => (at.has(h) ? cellText(sheet.getRow(n).getCell(at.get(h)!).value) : "").slice(0, 2000);
    if (HEADERS.every((h) => !get(h))) continue;
    if (++filled > MAX_ROWS) return { error: `This file has more than ${MAX_ROWS.toLocaleString("en-IN")} rows. Split it into smaller files.` };
    const student = get("Student Name"), wrong: string[] = [];
    if (!student) wrong.push("student name is missing");
    if (!get("Parent Name")) wrong.push("parent name is missing");
    const phone = normalizePhone(get("Parent Phone"));
    if (!phone) wrong.push(get("Parent Phone") ? `parent phone "${get("Parent Phone")}" is not valid` : "parent phone is missing");
    const studentPhone = normalizePhone(get("Student Phone"));
    if (get("Student Phone") && !studentPhone) wrong.push(`student phone "${get("Student Phone")}" is not valid`);
    const course = l.courses.find((c) => c.is_active && same(c.name, get("Group")));
    if (!course) wrong.push(get("Group") ? `group "${get("Group")}" is not in Settings` : "group is missing");
    const batch = course?.batches.find((b) => b.is_active && same(b.name, get("Batch")));
    if (course && get("Batch") && !batch) wrong.push(`batch "${get("Batch")}" is not in ${course.name}`);
    const status = get("Status") ? l.statuses.find((s) => s.is_active && same(s.name, get("Status"))) : firstStatus;
    if (!status) wrong.push(`status "${get("Status")}" is not in Settings`);
    const people = get("Counselor") ? l.staff.filter((s) => same(s.name, get("Counselor")) || (s.emp_id && same(s.emp_id, get("Counselor")))) : [];
    if (get("Counselor") && people.length !== 1) wrong.push(people.length ? `more than one "${get("Counselor")}", use the employee ID` : `counselor "${get("Counselor")}" is not an active staff member`);
    if (wrong.length) { problems.push({ row: n, student: student || "No name", problem: wrong.join("; ") }); continue; }
    const others = seen.get(phone!) ?? [];
    if (others.some((name) => same(name, student))) {
      repeats.push({ row: n, student, problem: "same student and phone number as another lead" });
      if (skipRepeats) continue;
    } else if (others.length) repeats.push({ row: n, student, problem: `phone number also used for ${others.slice(0, 3).join(", ")}. Kept, as they may be brothers or sisters` });
    seen.set(phone!, [...others, student]);
    const text = (h: Header) => get(h) || null;
    rows.push({
      full_name: student.slice(0, 200), parent_name: get("Parent Name").slice(0, 200), parent_phone: phone!, student_phone: studentPhone, course_id: course!.id, batch_id: batch?.id ?? null,
      source: SOURCES.find((s) => same(s, get("Source"))) ?? (get("Source").slice(0, 60) || "Other"), status_id: status!.id, lost_reason: status!.category === "lost" ? (text("Lost Reason") ?? "Not given (imported)") : null,
      professor_id: people[0]?.id ?? null, is_high_priority: /^(y|yes|true|1|high)$/i.test(get("High Priority")), tenth_board: text("10th Board"), school_name: text("School Name"), address: text("Address"), city: text("City"), first_note: text("Notes"),
    });
  }
  if (!filled) return { error: "This file has no leads in it." };
  return { rows, problems, repeats };
}

export async function exportWorkbook(columns: { header: string; width: number }[], rows: (string | number | Date | null)[][]): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Leads");
  sheet.columns = columns;
  header(sheet);
  sheet.addRows(rows);
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return Buffer.from(await book.xlsx.writeBuffer());
}
