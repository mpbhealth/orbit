import { test, expect } from "@playwright/test";
import { ensureLearnE2EWorkspace } from "./helpers/ensure-learn-user";
import { enterWorkspace } from "./helpers/navigation";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

async function assertNoPageOverflow(page: import("@playwright/test").Page) {
  const box = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(box.scroll).toBeLessThanOrEqual(box.client + 2);
}

test.describe("mobile navigation and boards", () => {
  test("drawer, dock, and board chrome fit a phone", async ({ page }) => {
    test.setTimeout(180_000);
    const { email, password, workspaceId } = await ensureLearnE2EWorkspace();

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20_000 });

    await enterWorkspace(page, workspaceId);

    await expect(page.getByTestId("mobile-app-bar")).toBeVisible();
    await expect(page.locator("aside.desktop-sidebar")).toBeHidden();
    await expect(page.locator("aside.workspace-rail")).toBeHidden();
    await expect(page.locator('[data-tour="command-dock"]')).toBeVisible();
    await assertNoPageOverflow(page);

    await page.getByRole("button", { name: /open workspace menu/i }).click();
    const drawer = page.locator("#mobile-sidebar");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("combobox").first()).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Boards" }).first()).toBeVisible();
    await expect(drawer.getByRole("link", { name: "Home", exact: true })).toBeVisible();

    await drawer.getByRole("link", { name: "Boards" }).first().click();
    await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/boards`));
    await expect(drawer).toBeHidden();
    await expect(page.getByRole("heading", { name: "Boards", exact: true })).toBeVisible();
    await assertNoPageOverflow(page);

    await page.getByRole("button", { name: /new board/i }).first().click();
    await page.locator("#name").fill("Phone Board");
    await page.getByRole("button", { name: /create board/i }).click();
    await expect(page).toHaveURL(/\/boards\/[^/]+/, { timeout: 20_000 });

    await expect(page.getByTestId("mobile-app-bar")).toBeVisible();
    await expect(page.getByRole("button", { name: /phone board/i })).toBeVisible();
    await expect(page.getByTestId("board-view-tabs")).toBeVisible();
    await expect(page.getByRole("button", { name: /new item/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Table" })).toBeVisible();
    await assertNoPageOverflow(page);

    await page.locator('[data-tour="command-dock"]').getByText("My Work", { exact: true }).click();
    await expect(page).toHaveURL(/\/my-work/);
    await expect(page.getByRole("heading", { name: "My Work" })).toBeVisible();
    await assertNoPageOverflow(page);
  });
});
