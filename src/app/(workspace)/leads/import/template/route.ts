import { importTemplate } from "@/lib/excel";
import { requireCollegeAdmin } from "@/lib/session";
import { importLookups } from "../lookups";

export async function GET() {
  await requireCollegeAdmin();
  const file = await importTemplate(await importLookups());
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="AdmitFlows-lead-template.xlsx"', "Cache-Control": "no-store" } });
}
