export const BLANKS = {
  parent: "Parent's name",
  student: "Student's name",
  course: "Interested group",
  college: "College name",
  counselor: "Counselor's name",
  counselor_phone: "Counselor's phone",
  brochure_link: "Link to the brochure PDF",
  fee_link: "Link to the fee structure PDF",
} as const;
export type Blank = keyof typeof BLANKS;

/** Fills {parent}, {student} and so on. A line that only offers a missing link or phone is dropped. */
export function fillTemplate(body: string, values: Partial<Record<Blank, string | null>>): string {
  const lines = body.split("\n").flatMap((line) => {
    const missing = [...line.matchAll(/\{(\w+)\}/g)].some(([, k]) => k in BLANKS && !values[k as Blank]);
    if (missing && /\{(brochure_link|fee_link)\}/.test(line) && lineIsOnlyLink(line)) return [];
    return [line.replace(/(,? ?)\{(\w+)\}/g, (whole, before, k) => (!(k in BLANKS) ? whole : values[k as Blank] ? before + values[k as Blank] : ""))];
  });
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const lineIsOnlyLink = (line: string) => /^[^{}]{0,40}\{(brochure_link|fee_link)\}[.\s]*$/.test(line);

export function unknownBlanks(body: string): string[] {
  return [...new Set([...body.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]).filter((k) => !(k in BLANKS)))];
}
