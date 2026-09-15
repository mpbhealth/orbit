import { test, expect } from "@playwright/test";
import { ensureLearnE2EUser } from "./helpers/ensure-learn-user";
import { gotoStable } from "./helpers/navigation";

test.describe("Board flexibility", () => {
  test("login defaults to dark theme", async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.removeItem("theme");
    });
    await page.goto("/login");
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("board toolbar, resize, group-by, and sticky name", async ({ page }) => {
    test.setTimeout(120_000);
    const { email, password } = await ensureLearnE2EUser();

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByText(/invalid login credentials/i)).toHaveCount(0, {
      timeout: 4000,
    });
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    await gotoStable(page, "/home");
    await expect(page.getByTestId("first-run-create-workspace")).toBeVisible({
      timeout: 15000,
    });
    await page.getByTestId("first-run-create-workspace").click();
    await page.getByLabel(/workspace name/i).fill(`Board polish ${Date.now()}`);
    await page.getByRole("button", { name: /create workspace/i }).click();
    await expect(page).toHaveURL(/\/onboarding/, { timeout: 20000 });
    await page.getByRole("button", { name: /leadership/i }).click();
    await page.getByRole("button", { name: /launch my station/i }).click();
    await expect(page).toHaveURL(/\/station/, { timeout: 20000 });
    const skip = page.getByRole("button", { name: /^skip$/i });
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    }

    await page.getByRole("link", { name: /^boards$/i }).first().click();
    await expect(page).toHaveURL(/\/boards(?:\/|$)/, { timeout: 15000 });

    const emptyBoards = page.getByText(/no boards yet/i);
    if (await emptyBoards.isVisible().catch(() => false)) {
      await page.getByRole("button", { name: /new board/i }).first().click();
      const createBoard = page.getByRole("dialog", { name: /create board/i });
      await expect(createBoard).toBeVisible();
      await createBoard.getByLabel(/board name/i).fill(`Polish board ${Date.now()}`);
      await createBoard.getByRole("button", { name: /create board/i }).click();
    } else {
      await page.locator('main a[href*="/boards/"]').first().click();
    }

    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]+/i, { timeout: 15000 });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(page.getByRole("button", { name: /new item/i })).toBeVisible();
    await expect(page.getByPlaceholder("Search")).toBeVisible();
    await expect(page.getByRole("button", { name: /person/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /^hide/i })).toBeVisible();
    await expect(page.getByRole("combobox").filter({ hasText: /group by/i })).toBeVisible();

    const resize = page.getByRole("separator", { name: /resize column/i }).first();
    await expect(resize).toBeVisible();
    const before = await resize.boundingBox();
    if (before) {
      await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
      await page.mouse.down();
      await page.mouse.move(before.x + 80, before.y + before.height / 2);
      await page.mouse.up();
    }

    await page.getByPlaceholder("Search").fill("polish");
    await page.reload();
    await expect(page.getByPlaceholder("Search")).toHaveValue("polish");

    await page.getByRole("button", { name: /new item/i }).click();
    const add = page.getByPlaceholder(/add new item/i).first();
    await expect(add).toBeFocused({ timeout: 5000 });

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText("Item", { exact: true }).first()).toBeVisible();
  });
});
