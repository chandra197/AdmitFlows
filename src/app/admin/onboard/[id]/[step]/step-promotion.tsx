"use client";
import { useState } from "react";
import { ImagePicker, PdfPicker } from "@/components/file-picker";
import { Field } from "@/components/field";
import { Icon } from "@/components/icons";
import { ThemeCards } from "@/components/theme-cards";
import type { Theme } from "@/lib/session";
import { uploadForCollege } from "../../../actions";
import { StepFooter, StepHeading, useStep } from "./parts";

type Data = { website_url: string; about_text: string; achievements_text: string; logo_path: string | null; brochure_path: string | null; fee_structure_path: string | null; theme_preset: Theme };

export function StepPromotion({ collegeId, initial, logoUrl }: { collegeId: string; initial: Data; logoUrl: string | null }) {
  const [d, setD] = useState(initial);
  const { errors, error, pending, save } = useStep(collegeId, 3);
  const set = (patch: Partial<Data>) => setD((old) => ({ ...old, ...patch }));
  const upload = uploadForCollege.bind(null, collegeId);
  return (
    <>
      <StepHeading title="Promotion & Branding Details">Upload college marketing assets, brochure, fee structure, logo, and customize the theme color palette.</StepHeading>
      <div className="space-y-4">
        <Field label="Website URL (optional)" error={errors.website_url}>{(p) => <input {...p} inputMode="url" placeholder="e.g., https://www.college.edu.in" value={d.website_url} onChange={(e) => set({ website_url: e.target.value })} />}</Field>
        <Field label="About the College" error={errors.about_text}>{(p) => <textarea {...p} rows={3} placeholder="Brief 2-3 sentence overview of the college, vision, and campus facilities..." value={d.about_text} onChange={(e) => set({ about_text: e.target.value })} />}</Field>
        <Field label="Key Achievements" error={errors.achievements_text}>{(p) => <textarea {...p} rows={2} placeholder="e.g., 98% IPE Pass Rate, 45+ IIT-JEE Selections, Top State Ranks" value={d.achievements_text} onChange={(e) => set({ achievements_text: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <PdfPicker kind="brochure" title="Upload Brochure PDF" max="10MB" value={d.brochure_path} upload={upload} onChange={(brochure_path) => set({ brochure_path })} />
          <PdfPicker kind="fees" title="Upload Fee Structure PDF" max="5MB" value={d.fee_structure_path} upload={upload} onChange={(fee_structure_path) => set({ fee_structure_path })} />
        </div>
        <div>
          <span className="label">College Logo Upload</span>
          <div className="inline-block rounded-lg border border-[#dfe3ea] p-2.5 pr-4">
            <ImagePicker kind="logo" value={d.logo_path} upload={upload} onChange={(logo_path) => set({ logo_path })}
              preview={(local) => (local ?? logoUrl) ? <img src={local ?? logoUrl!} alt="Logo preview" className="size-11 rounded object-contain" /> : <span className="grid size-11 place-items-center rounded bg-[#eef1f6] text-[#6b7487]"><Icon name="file" /></span>}>Logo</ImagePicker>
          </div>
        </div>
        <div><span className="label">Theme Color Palette</span><ThemeCards value={d.theme_preset} onChange={(theme_preset) => set({ theme_preset })} /></div>
      </div>
      <StepFooter error={error} pending={pending} onDraft={() => save(d, "draft")} onNext={() => save(d, "continue")} />
    </>
  );
}
