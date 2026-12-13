import { test, expect } from "@playwright/test";

test.describe("Which Desk main pages (no LLM calls)", () => {
  test("home lookup uses snapshot data", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveText("Which Desk");
    await page.fill("#problem-text", "water pooling on bathroom floor");
    await page.locator("#lookup-form button[type=submit]").click();
    await expect(page.locator("#lookup-results")).toContainText("Plumbing", { timeout: 30_000 });
    await expect(page.locator("#lookup-results")).toContainText("matched descriptor", { timeout: 30_000 });
  });

  test("save note control persists in localStorage", async ({ page }) => {
    await page.goto("/");
    await page.fill("#note-complaint-type", "Plumbing");
    await page.fill("#note-agency", "HPD");
    await page.fill("#note-text", "Call 311 if no response.");
    await page.locator("#save-note-form button[type=submit]").click();
    await expect(page.locator("#save-note-status")).toContainText("Saved");
    await expect(page.locator("#saved-notes-list")).toContainText("HPD");
  });

  test("split and checks pages load", async ({ page }) => {
    await page.goto("/split.html");
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await page.goto("/checks.html");
    await expect(page.locator("body")).toContainText("Failure cases");
  });
});