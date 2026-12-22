import { describe, expect, it } from "vitest";
import { type DailyReport, reportHtml, reportText } from "@/lib/daily-report";
import { addDays, formatDate, formatDateTime, initials, resolvePeriod, todayIST } from "@/lib/format";
import { contains, one, pageOf, phoneDigits, searchAnywhere } from "@/lib/list-query";
import { contactSchema, generatePassword, missingForContinue, step1, step2, url } from "@/lib/onboarding";
import { canonicalLoginId, displayPhone, loginEmail, normalizePhone, whatsAppLink } from "@/lib/phone";
import { fillTemplate, unknownBlanks } from "@/lib/templates";
import { detectType, ownsPath } from "@/lib/uploads";

describe("phone numbers", () => {
  it.each(["98765 43210", "098765-43210", "+91 98765 43210", "919876543210", "0091 9876543210"])("reads %s", (v) => expect(normalizePhone(v)).toBe("+919876543210"));
  it("keeps other countries", () => expect(normalizePhone("+1 415 555 2671")).toBe("+14155552671"));
  it.each(["", "12345", "98765 4321", "987654321012", "98765abc10", "+91 98765", null])("refuses %s", (v) => expect(normalizePhone(v)).toBeNull());
  it("shows and links", () => { expect(displayPhone("+919876543210")).toBe("+91 98765 43210"); expect(whatsAppLink("+919876543210", "Hi & bye\n₹")).toBe("https://wa.me/919876543210?text=Hi%20%26%20bye%0A%E2%82%B9"); });
  it("signs in with an email or a phone", () => { expect(loginEmail(" A@B.com ")).toBe("a@b.com"); expect(loginEmail("98765 43210")).toBe("919876543210@phone-login.invalid"); expect(canonicalLoginId("98765 43210")).toBe("+919876543210"); expect(loginEmail("nonsense")).toBeNull(); });
});

describe("dates in India", () => {
  it("changes day at midnight in India, not in London", () => { expect(todayIST(new Date("2027-04-14T18:29:00Z"))).toBe("2027-04-14"); expect(todayIST(new Date("2027-04-14T18:30:00Z"))).toBe("2027-04-15"); });
  it("formats", () => { expect(formatDate("2027-04-14")).toBe("14 Apr 2027"); expect(formatDateTime("2027-04-14T18:30:00Z")).toBe("15 Apr 2027, 00:00"); expect(addDays("2027-02-27", 3)).toBe("2027-03-02"); });
  it("works out periods", () => {
    const p = (period: string, more = {}) => resolvePeriod({ period, ...more }, "today", "2027-04-14");
    expect(p("week")).toMatchObject({ from: "2027-04-12", to: "2027-04-14" });
    expect(resolvePeriod({ period: "week" }, "today", "2027-04-18").from).toBe("2027-04-12");
    expect(p("month").from).toBe("2027-04-01"); expect(p("season").from).toBeNull(); expect(p("nonsense").key).toBe("today");
    expect(p("custom", { from: "2027-04-10", to: "2027-04-01" })).toMatchObject({ from: "2027-04-01", to: "2027-04-10" });
    expect(p("custom", { from: "x", to: "2027-04-01" }).key).toBe("today");
  });
  it("makes initials", () => { expect(initials("Dr. K. Raghava Rao")).toBe("KR"); expect(initials("Kavitha")).toBe("K"); });
});

describe("message templates", () => {
  it("fills blanks", () => expect(fillTemplate("Hello {parent}, about {student}.", { parent: "Suresh", student: "Ravi" })).toBe("Hello Suresh, about Ravi."));
  it("leaves out a line that only offers a missing file", () => expect(fillTemplate("Hello {parent}\n\nBrochure: {brochure_link}\nFees: {fee_link}\n\nThanks", { parent: "S", fee_link: "http://f" })).toBe("Hello S\n\nFees: http://f\n\nThanks"));
  it("drops a missing phone with its comma", () => expect(fillTemplate("I am {counselor}, {counselor_phone}", { counselor: "Bala" })).toBe("I am Bala"));
  it("never fills text that came from a person", () => expect(fillTemplate("Hello {parent}", { parent: "{student}", student: "X" })).toBe("Hello {student}"));
  it("finds unknown blanks", () => expect(unknownBlanks("{parent} {fees} {}")).toEqual(["fees", ""]));
});

describe("lists", () => {
  it("treats % and _ as ordinary letters", () => expect(contains("50%_\\")).toBe("%50\\%\\_\\\\%"));
  it("can't break out of a search", () => expect(searchAnywhere('a",id.neq.x', ["student"])).toBe('student.ilike."%a\\",id.neq.x%"'));
  it("finds phones typed with spaces", () => { expect(phoneDigits("098765 43210")).toBe("9876543210"); expect(phoneDigits("SRI-1001")).toBe(""); expect(phoneDigits("12")).toBe(""); });
  it("reads addresses safely", () => { expect(one(["a", "b"])).toBe("a"); expect(pageOf({ page: "-3" })).toBe(1); expect(pageOf({ page: "x" })).toBe(1); expect(pageOf({ page: "4" })).toBe(4); });
});

describe("onboarding", () => {
  const contact = { name: "Rao", designation: "", phone: "", email: "", receives_daily_report: false };
  it("needs an email for the 7 PM report", () => { expect(contactSchema.safeParse(contact).success).toBe(true); expect(contactSchema.safeParse({ ...contact, receives_daily_report: true }).success).toBe(false); });
  it("lets a draft be incomplete, but not Continue", () => {
    const d = step1.parse({ name: "X", code_prefix: "", phone: "", email: "", address: "", contacts: [] });
    expect(missingForContinue(1, d)).toHaveProperty("code_prefix"); expect(missingForContinue(1, d)).toHaveProperty("contacts");
  });
  it("reads numbers with commas and refuses the same course twice", () => {
    const base = { expected_leads: "2,500", college_strength: "", total_staff: "", target_admissions: "", has_hostel: false, has_transport: false, maps_url: "maps.google.com/x", courses: [{ name: "MPC", batches: [] }] };
    expect(step2.parse(base)).toMatchObject({ expected_leads: 2500, college_strength: null, maps_url: "https://maps.google.com/x" });
    expect(step2.safeParse({ ...base, courses: [{ name: "MPC", batches: [] }, { name: "mpc", batches: [] }] }).success).toBe(false);
  });
  it("only takes web addresses", () => { expect(url.safeParse("javascript:alert(1)").success).toBe(false); expect(url.parse("")).toBeNull(); });
  it("makes passwords that differ", () => { const p = generatePassword(); expect(p.length).toBeGreaterThanOrEqual(12); expect(p).not.toBe(generatePassword()); });
});

describe("uploads", () => {
  it("looks inside the file", () => { expect(detectType(new TextEncoder().encode("%PDF-1.7"))).toBe("pdf"); expect(detectType(new TextEncoder().encode("<svg onload=x>"))).toBeNull(); });
  it("keeps to the college's own files", () => { expect(ownsPath("abc", "abc/logo.png")).toBe(true); expect(ownsPath("abc", "abd/logo.png")).toBe(false); expect(ownsPath("abc", null)).toBe(true); });
});

describe("7 PM report", () => {
  const r: DailyReport = { date: "2027-04-14", college: "A & B <College>", new_leads: 3, admitted: 1, lost: 0, completed: 4, pending: 2, overdue: 1, season_leads: 120, season_admitted: 30, target: 300, sources: [{ name: "Walk-in", count: 3 }], staff: [{ name: "<img src=x>", new_leads: 3, completed: 4, overdue: 1 }] };
  it("shows names as text", () => { const html = reportHtml(r); expect(html).not.toContain("<img"); expect(html).not.toContain("<College>"); expect(html).not.toMatch(/<script|javascript:|\son\w+=/i); expect(html).toContain("30 admitted of a target of 300"); });
  it("has a plain version", () => expect(reportText(r)).toContain("New leads: 3"));
});
