import { expect, type Page, test } from "@playwright/test";
import ExcelJS from "exceljs";
import { type College, createCollege, service, sql } from "../support";
import { collegeSignIn, enter, enterPin, firstPin, shot } from "./helpers";

test.use({ viewport: { width: 1360, height: 850 } });
const dialog = (page: Page) => page.getByRole("dialog");
async function enrollOnPage(page: Page, student: string, phone: string, consent = true) {
  await page.goto("/leads/new");
  await page.getByLabel("Student Name").fill(student);
  await page.getByLabel("Parent Name").fill("Suresh Teja");
  await page.getByLabel("Parent Phone").fill(phone);
  await page.getByLabel("Interested Group").selectOption("MPC");
  await page.getByLabel("Batch").selectOption("Spark");
  await page.getByLabel("Source").selectOption("Referral");
  if (consent) await page.getByLabel(/parent agreed to get WhatsApp/).check();
  await page.getByRole("button", { name: "Save Lead" }).first().click();
  await page.waitForURL(/\/leads\/[0-9a-f-]{36}/);
}
const switchTo = async (page: Page, c: College, person: string) => {
  await page.getByRole("button", { name: /Profile menu/ }).click();
  await page.getByRole("button", { name: "Switch Profile" }).click();
  await page.waitForURL("**/select-profile");
  await page.getByRole("button", { name: new RegExp(c.people[person].name) }).click();
  await enterPin(page, /Enter your \d-digit PIN/, c.people[person].pin);
  await page.waitForURL("**/dashboard");
};

test("a counselor enrolls a lead, sends the welcome message and logs calls", async ({ page, context }) => {
  // Stands in for the real WhatsApp.
  await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ body: "WhatsApp" }));
  const c = await createCollege();
  await enter(page, c, "Bala");
  await page.goto("/leads/new");
  await page.getByRole("button", { name: "Save Lead" }).first().click();
  await expect(page.getByText("Enter the student's name")).toBeVisible();
  await enrollOnPage(page, "Ravi Teja", "90000 12345");
  await expect(page.getByText(`${c.code}-1001`).first()).toBeVisible();

  const link = page.getByRole("link", { name: "Send on WhatsApp" });
  const target = new URL((await link.getAttribute("href"))!);
  expect(target.origin + target.pathname).toBe("https://wa.me/919000012345");
  expect(target.searchParams.get("text")).toContain("Hello Suresh Teja");
  expect(target.searchParams.get("text")).not.toMatch(/[{}]/);
  const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await popup.close();
  await page.getByRole("button", { name: "Yes, sent" }).click();
  await expect.poll(async () => (await service.from("messages").select("status, sent_by").eq("college_id", c.id)).data).toEqual([{ status: "sent", sent_by: c.people.Bala.id }]);

  await page.getByLabel("New follow up").fill("Father will visit on Saturday");
  await page.getByRole("button", { name: "In person" }).click();
  await page.locator("#log").getByRole("button", { name: "Add Follow Up" }).click();
  await expect(page.getByText(/saved\. The next follow-up is on/)).toBeVisible();
  await expect(page.getByText("Father will visit on Saturday")).toBeVisible();

  await page.getByLabel("Status", { exact: true }).selectOption("Visited");
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByText("Saved.", { exact: true })).toBeVisible();

  // The same number for a brother: a warning, and it can still be saved
  await page.goto("/leads/new");
  await page.getByLabel("Parent Phone").fill("+91 90000 12345");
  await expect(page.getByText(/already on/)).toBeVisible();
  await enrollOnPage(page, "Rahul Teja", "9000012345", false);
  await expect(page.getByText(`${c.code}-1002`).first()).toBeVisible();

  // Work the follow-up from today's list
  await sql("update follow_ups set due_on = today_ist() - 1 where college_id = $1 and status = 'pending'", [c.id]);
  await page.goto("/dashboard/follow-ups");
  await page.getByRole("link", { name: /FU0/ }).first().click();
  await page.getByRole("region", { name: "Contact" }).getByRole("button", { name: "Call" }).click();
  await expect(dialog(page).getByText("+91 90000 12345")).toBeVisible();
  await expect(dialog(page).getByRole("img", { name: /QR code/ })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByLabel("New follow up").fill("No answer, try tomorrow");
  await page.getByRole("button", { name: "Complete Follow Up" }).click();
  await expect(page.getByText("No answer, try tomorrow")).toBeVisible();
  await expect(page.getByText("Completed").first()).toBeVisible();
});

test("leads are searched, taken over, reassigned, lost, deleted and restored", async ({ page }) => {
  const c = await createCollege();
  await enter(page, c, "Bala");
  await enrollOnPage(page, "Sneha 100% Reddy", "9000022222");
  await enrollOnPage(page, "Arjun Rao", "9000033333");
  await switchTo(page, c, "Charan");
  await page.goto("/leads");
  await expect(page.getByText("No leads are assigned to you yet.")).toBeVisible();
  await page.getByRole("button", { name: "Whole team" }).click();
  await expect(page.getByRole("link", { name: `${c.code}-1001` })).toBeVisible();
  await page.getByLabel("Search leads").fill("90000 33333");
  await expect(page.getByRole("link", { name: `${c.code}-1001` })).toBeHidden();
  await page.getByLabel("Search leads").fill("");
  await page.getByLabel("Search Student").fill("100%");
  await expect(page.getByRole("link", { name: `${c.code}-1002` })).toBeHidden();
  await expect(page.getByRole("link", { name: "Import" })).toHaveCount(0);
  await page.getByRole("link", { name: `${c.code}-1001` }).click();
  await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await page.getByRole("button", { name: "Take over" }).click();
  await dialog(page).getByRole("button", { name: "Take over" }).click();
  await expect(page.getByLabel("Assigned To")).toHaveValue("Charan Counselor");
  await page.getByRole("button", { name: "Mark as Lost" }).click();
  await dialog(page).getByLabel("Why was it lost?").fill("Joined another college");
  await dialog(page).getByRole("button", { name: /lost/i }).click();
  await expect(page.getByLabel("Next Follow Up")).toHaveValue(/Closed|None/);

  const url = page.url();
  for (const path of ["/settings/staff", "/reports/daily", "/leads/import", "/settings/branding"]) { await page.goto(path); await expect(page).toHaveURL(/dashboard/); }
  expect((await page.request.get("/leads/export?scope=team")).headers()["content-type"] ?? "").not.toContain("spreadsheet");

  await switchTo(page, c, "Asha");
  await page.goto(url);
  await page.getByRole("button", { name: "Reassign" }).click();
  await dialog(page).getByLabel("Assign to").selectOption("Bala Counselor (Counselor)");
  await dialog(page).getByRole("button", { name: "Reassign" }).click();
  await expect(page.getByLabel("Assigned To")).toHaveValue("Bala Counselor");
  await page.getByRole("button", { name: "Delete" }).click();
  await dialog(page).getByRole("button", { name: "Delete" }).click();
  await page.waitForURL("**/leads");
  await expect(page.getByRole("link", { name: `${c.code}-1002` })).toBeVisible();
  await expect(page.getByRole("link", { name: `${c.code}-1001` })).toHaveCount(0);
  await page.goto("/settings/deleted");
  await page.getByRole("button", { name: `Restore ${c.code}-1001` }).click();
  await expect(page.getByText("No deleted leads.")).toBeVisible();
});

test("an admin imports from Excel and exports what is on screen", async ({ page }) => {
  const c = await createCollege();
  await enter(page, c, "Asha");
  await page.goto("/leads/import");
  const [template] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download template" }).click()]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(await template.path());
  const sheet = book.getWorksheet("Leads")!, titles = (sheet.getRow(1).values as string[]).map((t) => t?.replace(" *", ""));
  const put = (row: number, v: Record<string, string>) => Object.entries(v).forEach(([k, x]) => { sheet.getRow(row).getCell(titles.indexOf(k)).value = x; });
  put(2, { "Student Name": "Anu", "Parent Name": "Mohan", "Parent Phone": "9000044444", Group: "MPC", Counselor: "Bala Counselor" });
  put(3, { "Student Name": "Bad Phone", "Parent Name": "Mohan", "Parent Phone": "12", Group: "MPC" });
  await page.getByLabel("Excel file").setInputFiles({ name: "leads.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: Buffer.from(await book.xlsx.writeBuffer()) });
  await expect(page.getByText("1 lead is ready to import.")).toBeVisible();
  await expect(page.getByText(/parent phone "12" is not valid/)).toBeVisible();
  await page.getByRole("button", { name: "Import 1 lead" }).click();
  await expect(page.getByText("1 lead imported, 1 row skipped")).toBeVisible();
  await page.goto("/leads?scope=team");
  const [out] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export" }).click()]);
  const exported = new ExcelJS.Workbook();
  await exported.xlsx.readFile(await out.path());
  expect(JSON.stringify(exported.worksheets[0].getRow(2).values)).toContain("Anu");
  expect((await service.from("data_transfers").select("direction").eq("college_id", c.id).order("created_at")).data).toEqual([{ direction: "import" }, { direction: "export" }]);
});

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
/** Puts a brochure and a fee structure in place, as the settings page does. */
async function addPdfs(c: College) {
  const paths = { brochure_path: `${c.id}/brochure-test.pdf`, fee_structure_path: `${c.id}/fees-test.pdf` };
  for (const path of Object.values(paths)) { const { error } = await service.storage.from("college-files").upload(path, PDF, { contentType: "application/pdf" }); if (error) throw error; }
  await service.from("branding_properties").update(paths).eq("college_id", c.id);
}

test("the PDFs go with the message as files, on a phone and on a computer", async ({ page, browser }) => {
  const c = await createCollege();
  await addPdfs(c);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: process.env.BASE_URL ?? "http://localhost:3000" });
  await context.route(/wa\.me|whatsapp\.com/, (r) => r.fulfill({ body: "WhatsApp" }));
  // Stands in for the phone's share sheet, which a test browser doesn't have. The first tap comes too late, as after a slow download.
  await context.addInitScript(() => {
    const seen: { name: string; type: string; size: number }[][] = [];
    Object.assign(window, { seen });
    Object.defineProperty(navigator, "canShare", { value: () => true });
    let first = true;
    Object.defineProperty(navigator, "share", { value: async ({ files }: { files: File[] }) => { if (first) { first = false; throw new DOMException("late", "NotAllowedError"); } seen.push(files.map((f) => ({ name: f.name, type: f.type, size: f.size }))); } });
  });
  const phone = await context.newPage();
  await enter(phone, c, "Bala");
  await enrollOnPage(phone, "Ravi Teja", "90000 12346");
  const link = phone.getByRole("link", { name: "Send message" });
  expect(new URL((await link.getAttribute("href"))!).searchParams.get("text")).not.toMatch(/http|Brochure:|[{}]/);
  await shot(phone, "send-pdfs-phone");
  const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
  await popup.close();
  await phone.getByRole("button", { name: "Send PDFs" }).click();
  await expect(phone.getByText("Tap Send PDFs again")).toBeVisible();
  await phone.getByRole("button", { name: "Send PDFs" }).click();
  await expect.poll(() => phone.evaluate(() => (window as unknown as { seen: unknown }).seen)).toEqual([[{ name: `${c.name} Brochure.pdf`, type: "application/pdf", size: PDF.length }, { name: `${c.name} Fee structure.pdf`, type: "application/pdf", size: PDF.length }]]);

  // The same message on a computer, where the PDFs are downloaded
  await enter(page, c, "Bala");
  await page.goto(phone.url());
  await shot(page, "send-pdfs-computer");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Brochure PDF" }).click()]);
  expect(file.suggestedFilename()).toBe(`${c.name} Brochure.pdf`);

  await phone.getByRole("button", { name: "Yes, sent" }).click();
  await expect.poll(async () => (await service.from("messages").select("status, body").eq("college_id", c.id)).data).toEqual([{ status: "sent", body: expect.stringContaining("PDFs: Brochure, Fee structure") }]);
  await context.close();
});

test("an admin manages staff, PINs and the college password", async ({ page, browser }) => {
  const c = await createCollege();
  await enter(page, c, "Bala");
  await enrollOnPage(page, "Ravi Teja", "9000055555");
  await page.getByRole("button", { name: /Profile menu/ }).click();
  await expect(page.getByRole("link", { name: "Change PIN" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add or Manage Staff" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await switchTo(page, c, "Asha");
  await page.getByRole("button", { name: /Profile menu/ }).click();
  await shot(page, "profile-menu");
  await page.getByRole("link", { name: "Add or Manage Staff" }).click();
  await page.waitForURL("**/settings/staff");
  const row = (name: string) => page.locator(`[data-staff="${name}"]`);
  await page.getByRole("button", { name: "Add Staff Member" }).click();
  await dialog(page).getByRole("button", { name: "Add and get PIN" }).click();
  await expect(dialog(page).getByText("Enter the full name").first()).toBeVisible();
  await dialog(page).getByLabel("Full Name").fill("Esha New");
  await dialog(page).getByLabel("Phone (WhatsApp)").fill("9000066666");
  await dialog(page).getByRole("button", { name: "Add and get PIN" }).click();
  const pin = await page.getByTestId("temporary-pin").innerText();
  expect(pin).toMatch(/^\d{4}$/);
  await dialog(page).getByRole("button", { name: "Done" }).click();
  await expect(row("Esha New")).toContainText("0 open leads");

  // The new person starts on another device
  const device = await browser.newPage({ baseURL: new URL(page.url()).origin });
  await collegeSignIn(device, c.loginId, c.password);
  await firstPin(device, "Esha New", pin, "8642");

  // Switching someone off moves their leads and suggests a password change
  await row("Bala Counselor").getByRole("button", { name: "Switch off" }).click();
  await expect(dialog(page).getByRole("button", { name: "Switch off" })).toBeDisabled();
  await dialog(page).getByLabel(/Who takes over/).selectOption("Esha New");
  await dialog(page).getByRole("button", { name: "Switch off" }).click();
  await expect(row("Esha New")).toContainText("1 open lead");
  await dialog(page).getByRole("link", { name: "Change password" }).click();
  await page.getByLabel("New password", { exact: true }).fill("a-brand-new-pass-2");
  await page.getByLabel("Confirm new password").fill("a-brand-new-pass-2");
  await page.getByRole("button", { name: "Save and Continue" }).click();
  await expect(page.getByText("The college password is changed.")).toBeVisible();
  await device.goto("/dashboard");
  await expect(device).toHaveURL(/login/);
  await device.close();

  await page.goto("/settings/pin");
  const set = async (old: string, next: string) => { await page.getByLabel("Current PIN").fill(old); await page.getByLabel("New PIN", { exact: true }).fill(next); await page.getByLabel("New PIN again").fill(next); await page.getByRole("button", { name: "Change PIN" }).click(); };
  await set("000001", "864213");
  await expect(page.getByText(/current PIN is wrong/)).toBeVisible();
  await set(c.people.Asha.pin, "864213");
  await expect(page.getByText("Your PIN is changed.")).toBeVisible();
});

test("an admin changes statuses, courses, branding, messages and college details", async ({ page }) => {
  const c = await createCollege();
  await enter(page, c, "Asha");
  await page.goto("/settings/statuses");
  await page.getByLabel("New status").fill("Hostel Visit");
  await page.getByRole("button", { name: "Add status" }).click();
  await expect(page.getByText("Added.")).toBeVisible();
  await page.getByRole("button", { name: "Move Hostel Visit up" }).click();
  await expect(page.getByText("Moved.")).toBeVisible();
  await page.getByRole("button", { name: "Hide Lost" }).click();
  await expect(page.getByText("Keep at least one open, one admitted and one lost status.")).toBeVisible();
  await page.getByRole("button", { name: "Rename Visited" }).click();
  await page.getByLabel("Status name").fill("Campus Visited");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Campus Visited")).toBeVisible();
  expect((await service.from("admission_statuses").select("name").eq("college_id", c.id).order("sort_order")).data!.map((s) => s.name)).toEqual(["New", "Contacted", "Campus Visit Scheduled", "Campus Visited", "Hostel Visit", "Fee Discussed", "Admitted", "Lost"]);

  await page.goto("/settings/courses");
  await page.getByLabel("Add a course").fill("HEC");
  await page.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "HEC" })).toBeVisible();
  await page.getByLabel("Add a batch to HEC").fill("Evening");
  await page.getByLabel("Add a batch to HEC").press("Enter");
  await expect(page.getByRole("button", { name: "Evening batch in HEC" })).toBeVisible();
  await page.getByRole("button", { name: "Spark batch in MPC" }).click();
  await expect(page.getByRole("button", { name: "Spark batch in MPC" })).toHaveAttribute("aria-pressed", "false");

  await page.goto("/settings/branding");
  await page.getByRole("radio", { name: /Red/ }).click();
  await page.getByLabel("Name shown at the top").fill("Sri Test College");
  await page.getByLabel("College brochure").setInputFiles({ name: "b.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await expect(page.getByText("b.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Save branding" }).click();
  await expect(page.getByText("Your new branding is on every page.")).toBeVisible();
  await expect(page.locator('[data-theme="red"] header')).toContainText("Sri Test College");
  const { data } = await service.from("branding_properties").select("link_code").eq("college_id", c.id).single();
  const pdf = await page.request.get(`/c/${data!.link_code}/brochure`);
  expect(pdf.headers()["content-type"]).toContain("pdf");
  expect((await page.request.get(`/c/${data!.link_code}/fees`)).ok()).toBe(false);

  await page.goto("/settings/messages");
  await page.getByRole("button", { name: "Add a message", exact: true }).click();
  await dialog(page).getByLabel("Name").fill("Results wishes");
  await dialog(page).getByLabel("Message", { exact: true }).fill("Hello {parnt}");
  await dialog(page).getByRole("button", { name: "Save message" }).click();
  await expect(dialog(page).getByText(/\{parnt\} isn't a blank/)).toBeVisible();
  await dialog(page).getByLabel("Message", { exact: true }).fill("Best wishes ");
  await dialog(page).getByRole("button", { name: "Student's name" }).click();
  await expect(dialog(page).getByLabel("Preview")).toHaveText("Best wishes Student name");
  await dialog(page).getByRole("button", { name: "Save message" }).click();
  await expect(page.getByRole("heading", { name: "Results wishes" })).toBeVisible();
  await page.getByRole("button", { name: "Add a day" }).click();
  await page.getByLabel("Day for message 4").fill("7");
  await page.getByLabel("Message 4", { exact: true }).selectOption("Results wishes");
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByText("Each day can have one message.")).toBeVisible();
  await page.getByLabel("Day for message 4").fill("10");
  await page.getByRole("button", { name: "Remove message 1" }).click();
  await page.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByText("Schedule saved.")).toBeVisible();
  expect((await service.from("message_schedule_steps").select("day_offset").eq("college_id", c.id).eq("is_active", true).order("day_offset")).data!.map((s) => s.day_offset)).toEqual([7, 10, 15]);

  await page.goto("/settings/college");
  await page.getByLabel("Days between follow-ups").fill("5");
  await page.getByRole("button", { name: "Add a contact" }).click();
  await page.getByRole("group", { name: "Contact 2" }).getByLabel("Name").fill("Second Person");
  await page.getByRole("group", { name: "Contact 2" }).getByLabel("Gets the 7 PM report").check();
  await page.getByRole("button", { name: "Save college details" }).click();
  await expect(page.getByText("The 7 PM report goes by email, so add an email address")).toBeVisible();
  await page.getByRole("group", { name: "Contact 2" }).getByLabel("Email").fill("second@college.example");
  await page.getByRole("button", { name: "Save college details" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto("/reports/daily");
  await expect(page.getByText(/second@college.example/)).toBeVisible();
  await expect(page.frameLocator("iframe").getByText("Sri Test College")).toBeVisible();
  await page.goto("/leads/new");
  await expect(page.getByLabel("Interested Group")).toContainText("HEC");
});
