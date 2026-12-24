import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { as, createCollege, enroll, service } from "../support";
import { enter, shot } from "./helpers";

// The website has to be started with SARVAM_API_URL on port 4011 for these tests.
test.skip(!process.env.SARVAM_API_URL?.startsWith("http://127.0.0.1:4011"), "No stand-in speech service is set");
test.describe.configure({ mode: "serial" });
test.use({ launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

const HEARD = "Spoke to Ananya's father. They want BiPC and also hostel. Call on Saturday.";
let server: Server, heard = HEARD, speechStatus = 200;
let uploads: string[] = [];
test.beforeAll(async () => {
  server = createServer((req, res) => {
    const data: Buffer[] = [];
    req.on("data", (x) => data.push(x)).on("end", () => {
      uploads.push(Buffer.concat(data).toString("latin1"));
      res.writeHead(speechStatus, { "Content-Type": "application/json" }).end(JSON.stringify({ transcript: heard, language_code: "te-IN" }));
    });
  });
  await new Promise<void>((done) => server.listen(4011, "127.0.0.1", done));
});
test.beforeEach(() => { heard = HEARD; speechStatus = 200; uploads = []; });
test.afterAll(() => { server.closeAllConnections(); server.close(); });

async function setUp(page: Page) {
  const c = await createCollege(), db = await as(c, "Bala");
  const lead = await enroll(db, c, { full_name: "Ananya Reddy", parent_name: "Suresh Reddy" });
  await enter(page, c, "Bala");
  return { c, lead };
}
const saved = async (lead: string) => (await service.from("leads").select("status_id, course_id, is_high_priority, follow_ups!follow_ups_college_id_lead_id_fkey(status, notes, due_on)").eq("id", lead).single()).data!;
async function speak(page: Page) {
  await page.getByRole("button", { name: "Speak your note" }).click();
  await expect(page.getByText("Listening...")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Done" }).click();
}
const phone = (context: BrowserContext) => context.newPage();

test("a spoken note is written into the box, and the lead is not touched", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 850 });
  const { c, lead } = await setUp(page);
  await page.goto(`/leads/${lead.id}`);
  const note = page.getByLabel("New follow up");
  await note.fill("Rang twice.");
  await speak(page);
  await expect(note).toHaveValue(`Rang twice.\n${HEARD}`);
  await shot(page, "mic-1-lead-computer");
  expect(uploads).toHaveLength(1);
  expect(uploads[0]).toContain("Ananya Reddy");
  expect(uploads[0]).toMatch(/name="mode"\r\n\r\ntranslate/);
  expect((await saved(lead.id)).follow_ups.some((f) => f.notes)).toBe(false);
  await note.fill(`Rang twice. ${HEARD}`);
  await page.getByRole("button", { name: "Add Follow Up" }).click();
  await expect(page.getByText(/ saved\./)).toBeVisible();
  const after = await saved(lead.id);
  expect(after).toMatchObject({ status_id: c.statuses.New, course_id: c.courses.MPC });
  expect(after.follow_ups.some((f) => f.notes === `Rang twice. ${HEARD}`)).toBe(true);
});

test("the first note of a new lead can be spoken", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setUp(page);
  await page.goto("/leads/new");
  await page.getByLabel(/^Student Name/).fill("Kavya Rao");
  await speak(page);
  await expect(page.getByLabel("First Note")).toHaveValue(HEARD);
  expect(uploads[0]).toContain("Kavya Rao");
  await expect(page.getByLabel(/^Student Name/)).toHaveValue("Kavya Rao");
  await shot(page, "mic-2-enroll-phone");
});

test("after a call on a phone it asks how the call went", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["microphone"], baseURL: process.env.BASE_URL ?? "http://localhost:3000" });
  const page = await phone(context);
  // A test browser has no dialer. This leaves the page and comes back, as a phone does.
  await page.addInitScript(() => {
    let state = "visible";
    Object.defineProperty(document, "visibilityState", { get: () => state });
    Object.assign(window, { go: (s: string) => { state = s; document.dispatchEvent(new Event("visibilitychange")); } });
    document.addEventListener("click", (e) => { if ((e.target as Element).closest("a[href^='tel:']")) e.preventDefault(); });
  });
  const go = (s: string) => page.evaluate((x) => (window as unknown as { go: (s: string) => void }).go(x), s);
  const { lead } = await setUp(page);
  await page.goto("/leads");
  const asked = page.getByRole("dialog", { name: "How did the call go?" });
  await go("hidden"); await go("visible");
  await expect(asked).toHaveCount(0);
  await page.getByRole("link", { name: "Call", exact: true }).click();
  await go("hidden"); await go("visible");
  await expect(asked).toBeVisible();
  await expect(asked.getByText("Ananya Reddy")).toBeVisible();
  await shot(page, "voice-3-after-call-phone");
  await asked.getByRole("button", { name: "Speak your note" }).click();
  await expect(asked.getByText("Listening...")).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, "voice-4-listening-phone");
  await asked.getByRole("button", { name: "Done" }).click();
  await expect(asked.getByLabel("New follow up")).toHaveValue(HEARD);
  await shot(page, "mic-3-after-call-phone");
  await asked.getByRole("button", { name: "Save", exact: true }).click();
  await expect(asked).toHaveCount(0);
  expect((await saved(lead.id)).follow_ups.some((f) => f.notes === HEARD)).toBe(true);
  await go("hidden"); await go("visible");
  await expect(asked).toHaveCount(0);
  await context.close();
});

test("a problem never blocks the counselor from typing", async ({ page }) => {
  const { lead } = await setUp(page);
  await page.goto(`/leads/${lead.id}`);
  const note = page.getByLabel("New follow up");
  speechStatus = 500;
  await speak(page);
  await expect(page.getByText(/could not be turned into text/)).toBeVisible();
  speechStatus = 200; heard = "";
  await speak(page);
  await expect(page.getByText(/No words were heard/)).toBeVisible();
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
  await page.getByRole("button", { name: "Speak your note" }).click();
  await expect(page.getByText(/microphone is blocked/)).toBeVisible();
  await note.fill("Typed instead");
  await page.getByRole("button", { name: "Add Follow Up" }).click();
  await expect(page.getByText(/saved\./)).toBeVisible();
});

test("a long note is sent in parts", async ({ page }) => {
  await page.clock.install();
  const { lead } = await setUp(page);
  await page.goto(`/leads/${lead.id}`);
  await page.getByRole("button", { name: "Speak your note" }).click();
  await expect(page.getByText("Listening...")).toBeVisible();
  await page.clock.fastForward(26_000);
  await page.waitForTimeout(500);
  await page.clock.fastForward(1000);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByLabel("New follow up")).toHaveValue(`${HEARD} ${HEARD}`);
  expect(uploads).toHaveLength(2);
});
