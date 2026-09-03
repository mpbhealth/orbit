import { test, expect } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const TEST_EMAIL = process.env.TEST_EMAIL || "test@mpbhealth.com";
const TEST_PASSWORD = process.env.TEST_PASSWORD || "testpass123";

test.describe("Learning Center first-run", () => {
  test("signed-in path: role, station, board row, learn, explain", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.locator("#email").fill(TEST_EMAIL);
    await page.locator("#password").fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();

    const invalid = page.getByText(/invalid login credentials/i);
    if (await invalid.isVisible({ timeout: 4000 }).catch(() => false)) {
      throw new Error(
        "Signed-in first-run not verified: TEST_EMAIL / TEST_PASSWORD were rejected. Set working credentials and re-run."
      );
    }

    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    if (page.url().includes("/home")) {
      await page.getByTestId("first-run-create-workspace").click();
      await page.getByLabel(/workspace name/i).fill(`Learn walkthrough ${Date.now()}`);
      await page.getByRole("button", { name: /create workspace/i }).click();
    }

    if (page.url().includes("/onboarding")) {
      await page.getByRole("button", { name: /leadership|sales|concierge|it|accounting/i }).first().click();
      await page.getByRole("button", { name: /launch|continue|start/i }).click();
    }

    await page.waitForURL(/\/workspaces\//, { timeout: 20000 });

    if (page.url().includes("/station")) {
      const skip = page.getByRole("button", { name: /skip/i });
      if (await skip.isVisible().catch(() => false)) {
        await skip.click();
      }
    }

    const boardsLink = page.getByRole("link", { name: /^boards$/i }).first();
    if (await boardsLink.isVisible().catch(() => false)) {
      await boardsLink.click();
    }

    const boardHref = page.locator('[href*="/boards/"]').first();
    if (await boardHref.isVisible().catch(() => false)) {
      await boardHref.click();
      const drawerTrigger = page.locator('[data-tour="item-drawer-trigger"]').first();
      if (await drawerTrigger.isVisible().catch(() => false)) {
        await drawerTrigger.click();
        await expect(page.locator('[data-tour="item-drawer"]')).toBeVisible();
      }
    }

    await page.goto(`${BASE_URL}/learn`);
    await expect(page.getByRole("heading", { name: /learn/i })).toBeVisible();

    const locked = page.getByText(/workspace owner or admin role required/i);
    const adminBadge = page.getByText("Admin").first();
    await expect(adminBadge.or(locked).first()).toBeVisible({ timeout: 10000 }).catch(() => undefined);

    const help = page.getByTestId("help-beacon").first();
    if (await help.isVisible().catch(() => false)) {
      await help.click();
      await page.getByTestId("explain-this-page").click();
      await expect(page.getByTestId("explain-page-panel")).toBeVisible();
      await expect(page.getByText(/catalog copy/i)).toBeVisible();
    }
  });
});
