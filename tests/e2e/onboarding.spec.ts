import { expect, test } from "@playwright/test";
import { collegeSignIn, createPlatformAdmin, enterPin, firstPin, newCode, shot } from "./helpers";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

test("onboard a college, then sign in as that college for the first time", async ({ page }) => {
  await page.setViewportSize({ width: 1344, height: 820 });
  const owner = await createPlatformAdmin();
  const code = process.env.DEMO_CODE ?? newCode();
  const college = process.env.DEMO_CODE ? "Sample Junior College" : `Vidya Bharathi ${code}`;
  await page.goto("/admin");
  await expect(page).toHaveURL(/admin\/login/);
  await page.getByLabel("Email").fill(owner.email);
  await page.getByLabel("Password", { exact: true }).fill(owner.password);
  await page.getByRole("button", { name: "Sign In" }).click();
  await page.getByRole("link", { name: "+ Onboard College" }).click();

  // Step 1: required fields, then draft and return
  await page.getByRole("button", { name: "Save & Continue" }).click();
  await expect(page.getByText("Enter the college name")).toBeVisible();
  await page.getByLabel("College Name").fill(college);
  await page.getByRole("button", { name: "Save Draft & Exit" }).click();
  await page.waitForURL("**/admin");
  await page.getByRole("link", { name: new RegExp(college) }).first().click();
  await page.getByLabel("College Code / Prefix").fill(code);
  await page.getByLabel("Official Phone Number").fill("98765 43210");
  await page.getByLabel("Official Email ID").fill(`${code}@college.example`);
  await page.getByLabel(/Full Address/).fill("Plot 24, Sample Colony, Hyderabad, Telangana - 500072");
  await page.getByLabel("Contact Name").fill("Dr. Raghava Rao");
  await page.getByLabel("Phone (WhatsApp)").fill("90000 11111");
  await page.getByRole("button", { name: "Save & Continue" }).click();
  await expect(page.getByText("The 7 PM report goes by email")).toBeVisible();
  await page.getByLabel("Email ID", { exact: true }).fill("raghava@college.example");
  await shot(page, "onboarding-1-basic");
  await page.getByRole("button", { name: "Save & Continue" }).click();

  // Step 2: courses with their own batches
  await page.waitForURL("**/2");
  await page.getByLabel("Expected Leads this Season").fill("2,500");
  await page.getByLabel("Current College Strength").fill("850");
  await page.getByRole("button", { name: "MPC", exact: true }).click();
  await page.getByRole("button", { name: "BiPC", exact: true }).click();
  await page.getByRole("button", { name: "Topper batch in BiPC" }).click();
  await page.getByLabel("Total Staff Members").fill("6");
  await page.getByLabel("Target Admissions this Season").fill("300");
  await page.getByRole("switch", { name: /Hostel/ }).click();
  await shot(page, "onboarding-2-business");
  await page.getByRole("button", { name: "Save & Continue" }).click();

  // Step 3: files are checked by content, not by name
  await page.waitForURL("**/3");
  await page.getByLabel("Upload Brochure PDF").setInputFiles({ name: "brochure.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await expect(page.getByText("This file type isn't supported")).toBeVisible();
  await page.getByLabel("Upload Brochure PDF").setInputFiles({ name: "brochure.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByText("brochure.pdf")).toBeVisible();
  await page.getByLabel("Logo file").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("button", { name: "Change Logo" })).toBeVisible();
  await page.getByLabel("About the College").fill("A junior college focused on IIT-JEE and NEET, with hostel facilities.");
  await page.getByRole("radio", { name: /Purple/ }).click();
  await shot(page, "onboarding-3-promotion");
  await page.getByRole("button", { name: "Save & Continue" }).click();

  // Step 4
  await page.waitForURL("**/4");
  await page.getByLabel("Full Name").nth(0).fill("Anil Varma");
  await page.getByLabel("Full Name").nth(1).fill("Kavitha Rao");
  await page.getByLabel("Phone Number").nth(1).fill("9000022222");
  await shot(page, "onboarding-4-staff");
  await page.getByRole("button", { name: "Save & Continue" }).click();

  // Step 5
  await page.waitForURL("**/5");
  await page.getByRole("button", { name: "Auto-Generate" }).click();
  await shot(page, "onboarding-5-review");
  await page.getByRole("button", { name: /Activate College/ }).click();
  await expect(page.getByRole("heading", { name: /is active/ })).toBeVisible();
  await shot(page, "onboarding-6-done");
  const password = await page.getByTestId("new-password").innerText();
  const pins = { admin: await page.locator('[data-pin="Anil Varma"]').innerText(), counselor: await page.locator('[data-pin="Kavitha Rao"]').innerText() };
  expect(pins.admin).toMatch(/^\d{6}$/);
  expect(pins.counselor).toMatch(/^\d{4}$/);
  // The primary contact was not typed in as staff, and still gets a profile
  await expect(page.locator('[data-pin="Dr. Raghava Rao"]')).toHaveText(/^\d{6}$/);

  // The college signs in for the first time and has to replace the password
  await page.goto("/login");
  await shot(page, "signin-1-login");
  await collegeSignIn(page, `${code}@college.example`, "wrong-password");
  await expect(page.getByText("The Login ID or password is wrong.")).toBeVisible();
  await collegeSignIn(page, `${code}@college.example`, password);
  await page.waitForURL("**/new-password");
  await page.goto("/select-profile");
  await page.waitForURL("**/new-password");
  await page.getByLabel("New password", { exact: true }).fill("our-own-password-1");
  await page.getByLabel("Confirm new password").fill("our-own-password-1");
  await shot(page, "signin-2-new-password");
  await page.getByRole("button", { name: "Save and Continue" }).click();
  await page.waitForURL("**/select-profile");
  await shot(page, "signin-3-profiles");
  await page.getByRole("button", { name: /Kavitha/ }).click();
  await enterPin(page, /Enter your 4-digit PIN/, pins.counselor === "0000" ? "0001" : "0000");
  await expect(page.getByText("4 tries left")).toBeVisible();
  await shot(page, "signin-4-wrong-pin");
  await page.getByRole("button", { name: "Choose another profile" }).click();
  await firstPin(page, "Kavitha", pins.counselor, "2580");
  await expect(page.getByRole("heading", { name: "Follow-Up Tracker" })).toBeVisible();
});
