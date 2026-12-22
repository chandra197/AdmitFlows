"use server";
import { plainError } from "@/lib/action-state";
import type { Json } from "@/lib/database.types";
import { type ImportCheck, readImport, type RowProblem } from "@/lib/excel";
import { requireCollegeAdmin } from "@/lib/session";
import { db } from "@/lib/supabase";
import { existingPhones, importLookups } from "./lookups";

export type CheckResult = { error: string } | { ready: number; sample: { student: string; parent: string; phone: string }[]; problems: RowProblem[]; repeats: RowProblem[] };

async function read(form: FormData): Promise<{ error: string } | (ImportCheck & { name: string })> {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose an Excel file first." };
  if (file.size > 5 * 1024 * 1024) return { error: "This file is larger than 5 MB. Split it into smaller files." };
  const result = await readImport(await file.arrayBuffer(), { ...(await importLookups()), existing: await existingPhones() }, form.get("skip") === "1");
  return "error" in result ? result : { ...result, name: file.name.slice(0, 200) };
}

export async function checkImport(form: FormData): Promise<CheckResult> {
  await requireCollegeAdmin();
  const r = await read(form);
  if ("error" in r) return r;
  return { ready: r.rows.length, sample: r.rows.slice(0, 5).map((x) => ({ student: x.full_name, parent: x.parent_name, phone: x.parent_phone })), problems: r.problems.slice(0, 200), repeats: r.repeats.slice(0, 200) };
}

/** Reads the file again, so what is saved never depends on what the browser sends back. */
export async function runImport(form: FormData): Promise<{ error: string } | { imported: number; skipped: number }> {
  await requireCollegeAdmin();
  const r = await read(form);
  if ("error" in r) return r;
  if (!r.rows.length) return { error: "No rows can be imported." };
  const skipped = [...r.problems, ...(form.get("skip") === "1" ? r.repeats.filter((x) => x.problem.startsWith("same student")) : [])];
  const { data, error } = await (await db()).rpc("import_leads", { p_file_name: r.name, p_rows: r.rows as unknown as Json, p_errors: skipped as unknown as Json });
  if (error) return { error: plainError(error) };
  return { imported: (data as { imported: number }).imported, skipped: skipped.length };
}
