import { initials } from "@/lib/format";

export function AdmitFlowsBrand({ size = 26 }: { size?: number }) {
  return (
    <div className="flex items-center gap-3 font-bold tracking-tight text-navy" style={{ fontSize: size }}>
      <svg width={size * 1.6} height={size} viewBox="0 0 47 29" fill="none" stroke="#0F1E3D" strokeWidth="4.2" strokeLinejoin="round" aria-hidden="true">
        <path d="M1.5 18 17 3l9 8.5M11.5 18l9 8.5L43 4M31.5 2.5H45V15" />
      </svg>
      AdmitFlows
    </div>
  );
}

export function CollegeLogo({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  if (src) return <img src={src} alt={`${name} logo`} width={size} height={size} className="rounded-md bg-white object-contain" style={{ width: size, height: size }} />;
  return (
    <span className="grid place-items-center rounded-md bg-white/90 font-bold text-header" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Avatar({ name, src, size = 92 }: { name: string; src?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.35, borderRadius: Math.max(8, size * 0.15) };
  if (src) return <img src={src} alt="" className="shrink-0 object-cover" style={style} />;
  return <span className="grid shrink-0 place-items-center bg-side font-semibold text-white" style={style} aria-hidden="true">{initials(name)}</span>;
}
