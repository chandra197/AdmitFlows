"use client";
import { useState } from "react";
import { Field } from "@/components/field";
import { ImagePicker, PdfPicker } from "@/components/file-picker";
import { Icon } from "@/components/icons";
import { ThemeCards } from "@/components/theme-cards";
import type { Theme } from "@/lib/session";
import { saveBranding, uploadFile } from "../actions";
import { ResultNotice } from "../result";
import { useSave } from "../use-save";

type Data = { college_display_name: string; header_tagline: string; theme_preset: Theme; logo_path: string | null; brochure_path: string | null; fee_structure_path: string | null; website_url: string; about_text: string; achievements_text: string };

export function BrandingForm({ initial, logoUrl, files }: { initial: Data; logoUrl: string | null; files: { brochure: string | null; fees: string | null } }) {
  const [d, setD] = useState(initial);
  const { result, busy, run } = useSave();
  const e = result.errors ?? {};
  const set = (patch: Partial<Data>) => setD((old) => ({ ...old, ...patch }));
  const open = (label: string, url: string | null, same: boolean) => url && same && <a className="link mt-1.5 inline-block text-[13px]" href={url} target="_blank" rel="noreferrer">{label}</a>;
  return (
    <form className="max-w-3xl space-y-6" onSubmit={(ev) => { ev.preventDefault(); run(() => saveBranding(d)); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name shown at the top" error={e.college_display_name}>{(p) => <input {...p} value={d.college_display_name} onChange={(x) => set({ college_display_name: x.target.value })} />}</Field>
        <Field label="Tagline (optional)" error={e.header_tagline}>{(p) => <input {...p} value={d.header_tagline} onChange={(x) => set({ header_tagline: x.target.value })} />}</Field>
      </div>
      <div><h2 className="label">Logo</h2><ImagePicker kind="logo" value={d.logo_path} upload={uploadFile} onChange={(logo_path) => set({ logo_path })} preview={(src) => { const s = src ?? logoUrl; return s ? <img src={s} alt="College logo" className="size-14 rounded-lg border border-line object-contain" /> : <span className="grid size-14 place-items-center rounded-lg border border-line text-muted"><Icon name="file" /></span>; }}>logo</ImagePicker></div>
      <div><h2 className="label">Theme color</h2><ThemeCards value={d.theme_preset} onChange={(theme_preset) => set({ theme_preset })} /></div>
      <div><h2 className="label">Documents for parents</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><PdfPicker kind="brochure" title="College brochure" max="10 MB" value={d.brochure_path} upload={uploadFile} onChange={(brochure_path) => set({ brochure_path })} />{open("Open the current brochure", files.brochure, d.brochure_path === initial.brochure_path)}</div>
          <div><PdfPicker kind="fees" title="Fee structure" max="5 MB" value={d.fee_structure_path} upload={uploadFile} onChange={(fee_structure_path) => set({ fee_structure_path })} />{open("Open the current fee structure", files.fees, d.fee_structure_path === initial.fee_structure_path)}</div>
        </div><p className="hint mt-2">Links that parents already have always open the newest file.</p></div>
      <Field label="Website (optional)" error={e.website_url}>{(p) => <input {...p} inputMode="url" value={d.website_url} onChange={(x) => set({ website_url: x.target.value })} />}</Field>
      <Field label="About the college" error={e.about_text}>{(p) => <textarea {...p} rows={3} value={d.about_text} onChange={(x) => set({ about_text: x.target.value })} />}</Field>
      <Field label="Key achievements" error={e.achievements_text}>{(p) => <textarea {...p} rows={3} value={d.achievements_text} onChange={(x) => set({ achievements_text: x.target.value })} />}</Field>
      <ResultNotice result={result} className="" />
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving..." : "Save branding"}</button>
    </form>
  );
}
