import { test, expect } from "@playwright/test";
import { ensureLearnE2EWorkspace } from "./helpers/ensure-learn-user";
import { gotoStable } from "./helpers/navigation";

test("changes a Command Dock icon from settings", async ({ page }) => {
  const { email, password, workspaceId } = await ensureLearnE2EWorkspace();

  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });
  await gotoStable(page, `/workspaces/${workspaceId}/station`);

  const search = page.locator('[data-dock-action="search"]');
  await expect(search).toBeVisible({ timeout: 15000 });

  await page.getByRole("button", { name: "Command Dock settings" }).click();
  await expect(page.getByRole("heading", { name: "Command Dock" })).toBeVisible();

  await page.getByRole("button", { name: "Reset icons" }).click();
  await expect(page.getByText("Dock icons reset", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(search).toHaveAttribute("data-dock-icon", "search", { timeout: 15000 });

  await page.getByRole("button", { name: "Change icon for Search" }).click();
  await page.getByRole("button", { name: "star", exact: true }).click();
  await expect(page.getByRole("button", { name: "star", exact: true })).toBeHidden({
    timeout: 15000,
  });
  await expect(search).toHaveAttribute("data-dock-icon", "star");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-dock-action="search"]')).toHaveAttribute(
    "data-dock-icon",
    "star",
    { timeout: 15000 }
  );

  await page.goto(`/workspaces/${workspaceId}/settings?tab=dock`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByRole("heading", { name: "Command Dock" })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByRole("button", { name: "Change icon for Station" })).toBeVisible();
  await page.getByRole("button", { name: "Change icon for Search" }).click();
  await expect(page.getByRole("button", { name: "star", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
});
