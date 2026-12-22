import "server-only";
import { randomUUID } from "node:crypto";
import { serviceDb } from "./supabase";

const MB = 1024 * 1024;
const kinds = {
  logo: { max: 2 * MB, types: ["png", "jpg", "webp"], words: "a PNG, JPG or WebP image under 2 MB" },
  photo: { max: 3 * MB, types: ["png", "jpg", "webp"], words: "a PNG, JPG or WebP image under 3 MB" },
  brochure: { max: 10 * MB, types: ["pdf"], words: "a PDF under 10 MB" },
  fees: { max: 5 * MB, types: ["pdf"], words: "a PDF under 5 MB" },
} as const;
export type FileKind = keyof typeof kinds;
const mime = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", pdf: "application/pdf" } as const;

/** Looks at the file's first bytes, because its name and stated type can be anything. */
export function detectType(b: Uint8Array): keyof typeof mime | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 5) === "%PDF-") return "pdf";
  if (b[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** Check who is asking before calling this. */
export async function storeFile(collegeId: string, kind: string, file: unknown): Promise<{ path: string } | { error: string }> {
  if (!(kind in kinds) || !(file instanceof File) || file.size === 0) return { error: "Choose a file first." };
  const rule = kinds[kind as FileKind];
  if (file.size > rule.max) return { error: `This file is too large. Use ${rule.words}.` };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectType(bytes);
  if (!type || !(rule.types as readonly string[]).includes(type)) return { error: `This file type isn't supported. Use ${rule.words}.` };
  const path = `${collegeId}/${kind}-${randomUUID()}.${type}`;
  const { error } = await serviceDb().storage.from("college-files").upload(path, bytes, { contentType: mime[type], cacheControl: "31536000" });
  if (error) { console.error("Upload failed", error.message); return { error: "The upload didn't work. Please try again." }; }
  return { path };
}

/** Stops a form from pointing at another college's file. */
export const ownsPath = (collegeId: string, path: string | null | undefined) => !path || path.startsWith(`${collegeId}/`);
