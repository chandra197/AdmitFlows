import { fileUrl } from "@/lib/session";
import { serviceDb } from "@/lib/supabase";

/** The brochure and fee links sent to parents. Opens without a login, and always leads to the newest PDF. */
export async function GET(_: Request, { params }: RouteContext<"/c/[code]/[file]">) {
  const { code, file } = await params;
  if (/^[0-9a-f]{10}$/.test(code) && (file === "brochure" || file === "fees")) {
    const { data } = await serviceDb().from("branding_properties").select("brochure_path, fee_structure_path").eq("link_code", code).maybeSingle();
    const url = fileUrl(file === "brochure" ? data?.brochure_path : data?.fee_structure_path);
    if (url) return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
  }
  return new Response("This document isn't available. Please ask the college for a new link.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
