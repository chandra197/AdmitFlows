import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { addDays } from "@/lib/format";
import { as, createCollege, enroll, service, today } from "../support";
import { createPlatformAdmin, enter, shot } from "./helpers";

// The website has to be started with SARVAM_API_URL and ANTHROPIC_BASE_URL on port 4011 for these tests.
test.skip(!process.env.SARVAM_API_URL?.startsWith("http://127.0.0.1:4011"), "No stand-in speech service is set");
test.describe.configure({ mode: "serial" });
test.use({ launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] } });

const HEARD = "Ananya వాళ్ళ నాన్నతో మాట్లాడాను. BiPC కావాలి, hostel కూడా. Fees గురించి ఆలోచిస్తున్నారు. Saturday call చేయాలి.";
let server: Server, heard = HEARD, speechStatus = 200, answer: Record<string, unknown> | null = null;
let uploads: string[] = [], prompts: { model: string; messages: { content: string }[] }[] = [];
test.beforeAll(async () => {
  server = createServer((req, res) => {
    const data: Buffer[] = [];
    req.on("data", (x) => data.push(x)).on("end", () => {
      const body = Buffer.concat(data), json = (status: number, v: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(v));
      if (req.url === "/speech-to-text") { uploads.push(body.toString("latin1")); return json(speechStatus, { transcript: heard, language_code: "te-IN" }); }
      prompts.push(JSON.parse(body.toString()));
      if (!answer) return json(400, { type: "error", error: { type: "invalid_request_error", message: "no" } });
      json(200, { id: "msg_1", type: "message", role: "assistant", model: "x", stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: "text", text: JSON.stringify(answer) }] });
    });
  });
  await new Promise<void>((done) => server.listen(4011, "127.0.0.1", done));
});
test.beforeEach(() => { heard = HEARD; speechStatus = 200; answer = null; uploads = []; prompts = []; });
test.afterAll(() => { server.closeAllConnections(); server.close(); });

async function setUp(page: Page) {
  const c = await createCollege(), db = await as(c, "Bala");
  const lead = await enroll(db, c, { full_name: "Ananya Reddy", parent_name: "Suresh Reddy" });
  await enter(page, c, "Bala");
  return { c, lead };
}
const saved = async (lead: string) => (await service.from("leads").select("status_id, course_id, is_high_priority, follow_ups!follow_ups_college_id_lead_id_fkey(status, notes, due_on)").eq("id", lead).single()).data!;
const full = (more: object) => ({ note: "Spoke to Ananya's father. He wants BiPC with hostel. Fees are a concern.", channel: "call", status: "Contacted", lost_reason: null, next_follow_up: null, group: "BiPC", batch: null, high_priority: null, school_name: null, city: null, ...more });
async function speak(page: Page) {
  await page.getByRole("button", { name: "Speak your note" }).click();
  await expect(page.getByText("Listening...")).toBeVisible();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Done" }).click();
}
const phone = (context: BrowserContext) => context.newPage();

test("a spoken note fills in the follow-up, and nothing is saved before the check", async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 850 });
  const { c, lead } = await setUp(page), saturday = addDays(await today(), 6);
  answer = full({ next_follow_up: saturday });
  await page.goto(`/leads/${lead.id}`);
  await shot(page, "voice-1-lead-computer");
  await page.getByLabel("New follow up").fill("Rang twice.");
  await speak(page);
  const note = page.getByLabel("New follow up");
  await expect(note).toHaveValue(/^Rang twice\.\nSpoke to Ananya's father/);
  const check = page.getByRole("group", { name: "Also update the lead" });
  await expect(check.getByLabel("Status")).toHaveValue(c.statuses.Contacted);
  await expect(check.getByText("Was: New")).toBeVisible();
  await expect(check.getByLabel("Next follow-up")).toHaveValue(saturday);
  await expect(check.getByLabel("Interested group")).toHaveValue(c.courses.BiPC);
  await page.getByText("What was heard").click();
  await expect(page.getByText(HEARD)).toBeVisible();
  await shot(page, "voice-2-check-computer");
  expect(await saved(lead.id)).toMatchObject({ status_id: c.statuses.New, course_id: c.courses.MPC });

  expect(uploads).toHaveLength(1);
  expect(uploads[0]).toContain("Ananya Reddy");
  expect(prompts[0].messages[0].content).toContain(HEARD);
  expect(JSON.stringify(prompts[0])).not.toMatch(/\+91|90\d{8}/);

  await check.getByLabel("Next follow-up").fill(addDays(saturday, 1));
  await page.getByRole("button", { name: "Add Follow Up" }).click();
  await expect(page.getByText(/saved\. The next follow-up is on/)).toBeVisible();
  const after = await saved(lead.id);
  expect(after).toMatchObject({ status_id: c.statuses.Contacted, course_id: c.courses.BiPC });
  expect(after.follow_ups.find((f) => f.status === "pending")?.due_on).toBe(addDays(saturday, 1));
  await expect(page.getByLabel("Status")).toHaveValue(c.statuses.Contacted);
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
  const { c, lead } = await setUp(page);
  await page.goto("/leads");
  const asked = page.getByRole("dialog", { name: "How did the call go?" });
  await go("hidden"); await go("visible");
  await expect(asked).toHaveCount(0);
  await page.getByRole("link", { name: "Call", exact: true }).click();
  await go("hidden"); await go("visible");
  await expect(asked).toBeVisible();
  await expect(asked.getByText("Ananya Reddy")).toBeVisible();
  await shot(page, "voice-3-after-call-phone");
  answer = full({ status: "Lost", group: null, lost_reason: "Joined another college", note: "Father said she joined another college." });
  await asked.getByRole("button", { name: "Speak your note" }).click();
  await expect(asked.getByText("Listening...")).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, "voice-4-listening-phone");
  await asked.getByRole("button", { name: "Done" }).click();
  await expect(asked.getByLabel("Lost reason")).toHaveValue("Joined another college");
  await expect(asked.getByLabel("Next follow-up")).toHaveCount(0);
  await shot(page, "voice-5-check-phone");
  await asked.getByRole("button", { name: "Save", exact: true }).click();
  await expect(asked).toHaveCount(0);
  expect(await saved(lead.id)).toMatchObject({ status_id: c.statuses.Lost });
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
  // The words are used as they are when they can't be read further
  heard = "Call back on Monday";
  await speak(page);
  await expect(note).toHaveValue("Call back on Monday");
  await expect(page.getByText(/word for word/)).toBeVisible();
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(note).toHaveValue("");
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

test("the owner compares two models on made-up notes", async ({ page }) => {
  const owner = await createPlatformAdmin();
  answer = full({ status: null, group: null, next_follow_up: "2027-04-17" });
  await page.goto("/admin/compare");
  await expect(page).toHaveURL(/admin\/login/);
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("link", { name: "Compare AI models for spoken notes" }).click();
  await page.getByRole("button", { name: "Run the comparison" }).click();
  await expect(page.getByRole("region", { name: "Result" }).getByText("2 of 12 notes fully right")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Smaller model, note 2" })).toContainText("BiPC");
  await shot(page, "compare");
  expect(new Set(prompts.map((p) => p.model))).toEqual(new Set(["claude-opus-5-6", "claude-haiku-5-5"]));
  answer = null;
  await page.getByRole("button", { name: "Run again" }).click();
  await expect(page.getByText(/Neither model answered \(400/)).toBeVisible();
});
