import { expect, type Page, test } from "@playwright/test";
import { seedDemo } from "../../scripts/seed-demo";
import type { College } from "../support";
import { enter, shot } from "./helpers";

const pages = [["dashboard", "/dashboard"], ["follow-ups", "/dashboard/follow-ups?scope=team"], ["messages", "/dashboard/messages?scope=team"], ["leads", "/leads?scope=team"], ["enroll", "/leads/new"], ["import", "/leads/import"], ["reports", "/reports"], ["report-7pm", "/reports/daily"],
  ["settings-staff", "/settings/staff"], ["settings-statuses", "/settings/statuses"], ["settings-courses", "/settings/courses"], ["settings-branding", "/settings/branding"], ["settings-messages", "/settings/messages"], ["settings-college", "/settings/college"], ["settings-deleted", "/settings/deleted"], ["settings-pin", "/settings/pin"]];

/** Opens every page and checks that it works and never scrolls sideways. */
async function visit(page: Page, c: College, prefix: string) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // The 7 PM report preview may not run scripts. The report has none (see helpers.test.ts), but some
  // versions of Playwright try to add their own, and the browser reports that it blocked them.
  const blockedInPreview = /^Blocked script execution in 'about:srcdoc'/;
  page.on("console", (m) => { if (m.type() === "error" && !blockedInPreview.test(m.text())) problems.push(m.text()); });
  await enter(page, c, "Anil");
  const look = async (name: string) => {
    await expect(page.locator("main h1, main h2").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${name} scrolls sideways`).toBeLessThanOrEqual(0);
    await shot(page, `${prefix}-${name}`);
  };
  for (const [name, path] of pages) { await page.goto(path); await look(name); }
  await page.goto("/leads?scope=team");
  await page.locator('main a[href^="/leads/"]:visible').filter({ hasText: /-1\d{3}|Open/ }).first().click();
  await page.waitForURL(/leads\/[0-9a-f-]{36}/); await look("lead");
  await page.goto("/dashboard/follow-ups?scope=team");
  await page.locator('main a[href^="/follow-ups/"]:visible').first().click();
  await page.waitForURL("**/follow-ups/**"); await look("follow-up");
  expect(problems).toEqual([]);
}

test("every page on a computer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await visit(page, await seedDemo({ theme: "purple" }), "computer");
});
test("every page on a phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, baseURL: process.env.BASE_URL ?? "http://localhost:3000" });
  await visit(await context.newPage(), await seedDemo({ theme: "blue" }), "phone");
  await context.close();
});
