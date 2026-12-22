import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { exportWorkbook, importTemplate, type Lookups, readImport } from "@/lib/excel";

const lookups: Lookups = {
  courses: [{ id: "mpc", name: "MPC", is_active: true, batches: [{ id: "spark", name: "Spark", is_active: true }] }, { id: "old", name: "HEC", is_active: false, batches: [] }],
  statuses: [{ id: "new", name: "New", category: "open", is_active: true }, { id: "lost", name: "Lost", category: "lost", is_active: true }],
  staff: [{ id: "bala", name: "Bala", emp_id: "E1" }, { id: "s1", name: "Sai", emp_id: "E2" }, { id: "s2", name: "Sai", emp_id: "E3" }],
  existing: new Map([["+919876543210", ["Ravi Teja"]]]),
};
/** Fills in the real template, so the template and the reader can't drift apart. */
async function file(rows: Record<string, ExcelJS.CellValue>[]) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load((await importTemplate(lookups)) as unknown as ArrayBuffer);
  const sheet = book.getWorksheet("Leads")!;
  const titles = (sheet.getRow(1).values as string[]).map((t) => t?.replace(" *", ""));
  rows.forEach((r, i) => Object.entries(r).forEach(([k, v]) => { expect(titles).toContain(k); sheet.getRow(i + 2).getCell(titles.indexOf(k)).value = v; }));
  return (await book.xlsx.writeBuffer()) as unknown as ArrayBuffer;
}
const good = { "Student Name": "Anu", "Parent Name": "Mohan", "Parent Phone": 9000012345, Group: "mpc" };
const read = async (rows: Record<string, ExcelJS.CellValue>[], skip = true) => { const r = await readImport(await file(rows), lookups, skip); if ("error" in r) throw new Error(r.error); return r; };

describe("Excel import", () => {
  it("reads a row and fills in what is empty", async () => {
    const r = await read([good]);
    expect(r.problems).toEqual([]);
    expect(r.rows[0]).toMatchObject({ full_name: "Anu", parent_phone: "+919000012345", course_id: "mpc", batch_id: null, status_id: "new", source: "Other", professor_id: null, is_high_priority: false });
  });
  it("matches batch, counselor by employee ID, source and priority", async () => {
    const r = await read([{ ...good, Batch: "spark", Counselor: "e3", Source: "walk-in", "High Priority": "Yes", Status: "Lost" }]);
    expect(r.rows[0]).toMatchObject({ batch_id: "spark", professor_id: "s2", source: "Walk-in", is_high_priority: true, status_id: "lost", lost_reason: "Not given (imported)" });
  });
  it("explains each bad row and keeps the good ones", async () => {
    const r = await read([{ "Student Name": "X" }, { ...good, "Parent Phone": "123" }, { ...good, Group: "HEC" }, { ...good, Counselor: "Sai" }, { ...good, Counselor: "Nobody" }, { ...good, "Student Name": "Fine" }]);
    expect(r.rows.map((x) => x.full_name)).toEqual(["Fine"]);
    expect(r.problems.map((p) => p.row)).toEqual([2, 3, 4, 5, 6]);
    expect(r.problems[3].problem).toContain("employee ID");
  });
  it("skips a repeated student and keeps a brother or sister", async () => {
    const rows = [{ ...good, "Student Name": "ravi teja", "Parent Phone": "98765 43210" }, { ...good, "Student Name": "Sita Teja", "Parent Phone": "98765 43210" }, good, good];
    const r = await read(rows);
    expect(r.rows.map((x) => x.full_name)).toEqual(["Sita Teja", "Anu"]);
    expect(r.repeats).toHaveLength(3);
    expect((await read(rows, false)).rows).toHaveLength(4);
  });
  it("refuses files it can't use", async () => {
    expect(await readImport(new TextEncoder().encode("hello").buffer as ArrayBuffer, lookups, true)).toHaveProperty("error");
    expect(await readImport(await file([]), lookups, true)).toEqual({ error: "This file has no leads in it." });
  });
  it("exports text that looks like a formula as text", async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load((await exportWorkbook([{ header: "Student", width: 10 }], [["=1+1"]])) as unknown as ArrayBuffer);
    expect(book.worksheets[0].getCell("A2").value).toBe("=1+1");
  });
});
