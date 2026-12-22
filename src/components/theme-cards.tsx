"use client";
import type { Theme } from "@/lib/session";
import { Icon } from "./icons";

const themes: { key: Theme; name: string; note: string; swatch: string; tint: string; line: string }[] = [
  { key: "red", name: "Red", note: "Crimson / Red Presets", swatch: "linear-gradient(135deg,#8C1B2B 50%,#4F0912 50%)", tint: "#fdf3f3", line: "#efc4c6" },
  { key: "blue", name: "Blue", note: "Royal / Dark Blue", swatch: "linear-gradient(135deg,#1E3A8A 50%,#0B2450 50%)", tint: "#f0f5ff", line: "#c5d3f3" },
  { key: "purple", name: "Purple", note: "Violet / Indigo Presets", swatch: "linear-gradient(135deg,#5B1E68 50%,#36063F 50%)", tint: "#f9f3fc", line: "#dcc7e6" },
];

export function ThemeCards({ value, onChange }: { value: Theme; onChange: (t: Theme) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Theme color">
      {themes.map((t) => {
        const on = t.key === value;
        return (
          <button key={t.key} type="button" role="radio" aria-checked={on} onClick={() => onChange(t.key)} className="relative flex items-center gap-3 rounded-lg border-2 px-3 py-2.5 text-left"
            style={{ background: t.tint, borderColor: on ? "#1E3A8A" : t.line }}>
            <span className="size-8 shrink-0 rounded-md" style={{ background: t.swatch }} />
            <span><span className="block font-medium">{t.name}</span><span className="block text-xs text-[#4b5568]">{t.note}</span></span>
            {on && <span className="absolute top-2 right-2 grid size-4 place-items-center rounded-full bg-navy-2 text-white"><Icon name="check" size={12} /></span>}
          </button>
        );
      })}
    </div>
  );
}
