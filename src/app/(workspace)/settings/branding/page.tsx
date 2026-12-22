import type { Metadata } from "next";
import { fileUrl, requireCollegeAdmin, type Theme } from "@/lib/session";
import { db } from "@/lib/supabase";
import { BrandingForm } from "./branding-form";

export const metadata: Metadata = { title: "Branding and brochure" };

export default async function BrandingPage() {
  const { college } = await requireCollegeAdmin();
  const { data: b, error } = await (await db()).from("branding_properties").select("*").eq("college_id", college.id).single();
  if (error) throw new Error(error.message);
  return <BrandingForm logoUrl={fileUrl(b.logo_path)} files={{ brochure: fileUrl(b.brochure_path), fees: fileUrl(b.fee_structure_path) }} initial={{
    college_display_name: b.college_display_name ?? college.name, header_tagline: b.header_tagline ?? "", theme_preset: b.theme_preset as Theme, logo_path: b.logo_path, brochure_path: b.brochure_path, fee_structure_path: b.fee_structure_path,
    website_url: b.website_url ?? "", about_text: b.about_text ?? "", achievements_text: b.achievements_text ?? "" }} />;
}
