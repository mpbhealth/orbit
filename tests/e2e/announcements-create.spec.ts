import { test, expect } from "@playwright/test";
import { ensureLearnE2EWorkspace } from "./helpers/ensure-learn-user";
import { enterWorkspace, gotoStable } from "./helpers/navigation";

test("owner can publish an announcement from the announcements page", async ({ page }) => {
  const { email, password, workspaceId } = await ensureLearnE2EWorkspace();
  const title = `E2E announcement ${Date.now()}`;

  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

  await enterWorkspace(page, workspaceId);

  // Go straight to the page; this spec is about publishing, and the two-tier nav
  // keeps Announcements behind a disclosure.
  await gotoStable(page, `/workspaces/${workspaceId}/announcements`);
  await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/announcements`));
  // The button renders before hydration attaches its handler, so a first click can
  // land on inert markup. Retry until the dialog actually opens.
  await expect(async () => {
    await page.getByRole("button", { name: "New announcement" }).first().click();
    await expect(page.getByRole("heading", { name: "Create Broadcast" })).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 20000 });

  await page.getByLabel("Title").fill(title);
  const editor = page.locator("[contenteditable='true']").last();
  await editor.click();
  await editor.fill("Please read this notice.");
  await page.getByRole("button", { name: "Publish Now" }).click();

  await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 15000 });
});
