import { expect, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { type College, letters, service } from "../support";

export { letters as newCode };

export const newPhone = () => `90000${String(randomInt(100000)).padStart(5, "0")}`;

export async function createPlatformAdmin() {
  const email = `owner-${randomUUID().slice(0, 8)}@example.com`, password = "Owner-pass-2468";
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  await service.from("platform_admins").insert({ user_id: data.user.id, name: "Test Owner" });
  return { email, password };
}

export async function enterPin(page: Page, label: string | RegExp, pin: string) {
  const box = page.getByLabel(label);
  await expect(box).toBeEnabled();
  await box.fill(pin);
}

export async function firstPin(page: Page, name: string, temporary: string, own: string) {
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await enterPin(page, /Enter your \d-digit PIN/, temporary);
  await enterPin(page, /New \d-digit PIN/, own);
  await enterPin(page, "Enter it again", own);
  await page.getByRole("button", { name: "Save PIN" }).click();
  await page.waitForURL("**/dashboard");
}

export async function openProfile(page: Page, name: string, pin: string) {
  await page.getByRole("button", { name: new RegExp(name) }).click();
  await enterPin(page, /Enter your \d-digit PIN/, pin);
  await page.waitForURL("**/dashboard");
}

/** Signs in to the college and opens this person's profile, on the page's own device. */
export async function enter(page: Page, college: College, person: string) {
  await collegeSignIn(page, college.loginId, college.password);
  await openProfile(page, college.people[person].name, college.people[person].pin);
}

export async function collegeSignIn(page: Page, loginId: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Login ID").fill(loginId);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign In" }).click();
}

/** Saves a picture of the whole page when SHOTS is set to a folder. */
export const shot = async (page: Page, name: string) => {
  if (!process.env.SHOTS) return;
  // A bar that sticks to the bottom of the window would cover fields in a full-page picture.
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true, animations: "disabled", style: ".sticky{position:static!important} nav.sticky{height:auto!important}" });
};
