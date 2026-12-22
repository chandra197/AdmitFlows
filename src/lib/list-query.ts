export type Params = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) ?? "";
export const PAGE_SIZE = 25;
export const pageOf = (params: Params) => Math.max(1, Math.min(100000, Number.parseInt(one(params.page), 10) || 1));

/** A "contains" pattern where % and _ typed by a person mean themselves. */
export const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

/** One search box over several columns. Phone numbers match with or without spaces and +91. */
export function searchAnywhere(text: string, columns: string[]): string {
  const quoted = (v: string) => `"${v.replace(/[\\"]/g, "\\$&")}"`;
  const parts = columns.map((c) => `${c}.ilike.${quoted(contains(text))}`);
  const digits = phoneDigits(text);
  if (digits) parts.push(`parent_phone.ilike.${quoted(`%${digits}%`)}`);
  return parts.join(",");
}

export function phoneDigits(text: string): string {
  if (/[^\d\s+()\-]/.test(text)) return "";
  const digits = text.replace(/\D/g, "");
  return digits.length >= 3 ? digits.replace(/^0(?=\d{10}$)/, "") : "";
}
