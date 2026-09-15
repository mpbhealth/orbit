import { test, expect } from "@playwright/test";
import { ensureLearnE2EUser } from "./helpers/ensure-learn-user";
import { completeOnboarding, gotoStable } from "./helpers/navigation";

test.describe("Learning Center first-run", () => {
  test("signed-in path: role, station, board row, learn video, explain", async ({
    page,
  }) => {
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
    await page.getByLabel(/workspace name/i).fill(`Learn walkthrough ${Date.now()}`);
    await page.getByRole("button", { name: /create workspace/i }).click();
    await expect(page.getByText(/row-level security|failed to create/i)).toHaveCount(0);

    await expect(page).toHaveURL(/\/onboarding/, { timeout: 20000 });
    await completeOnboarding(page);

    await expect(page).toHaveURL(/\/station/, { timeout: 20000 });
    const skip = page.getByRole("button", { name: /^skip$/i });
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    }

    await page.getByRole("link", { name: /^boards$/i }).first().click();
    await expect(page).toHaveURL(/\/boards(?:\/|$)/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: /^boards$/i })).toBeVisible();

    // Match the heading, not any text: the sidebar board tree has its own
    // "No boards yet" copy.
    const emptyBoards = page.getByRole("heading", { name: /no boards yet/i });
    const existingBoard = page.locator('main a[href*="/boards/"]').first();
    await expect(emptyBoards.or(existingBoard)).toBeVisible({ timeout: 15000 });

    if (await emptyBoards.isVisible()) {
      await page.getByRole("button", { name: /new board/i }).first().click();
      const createBoard = page.getByRole("dialog", { name: /create board/i });
      await expect(createBoard).toBeVisible();
      await createBoard.getByLabel(/board name/i).fill(`First board ${Date.now()}`);
      await createBoard.getByRole("button", { name: /create board/i }).click();
      await expect(createBoard.getByText(/row-level security|failed to create/i)).toHaveCount(0);
    } else {
      await existingBoard.click();
    }

    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]+/i, { timeout: 15000 });

    const openItem = page.getByTestId("open-item").first();
    if (!(await openItem.isVisible().catch(() => false))) {
      const add = page.getByPlaceholder(/add new item/i).first();
      await expect(add).toBeVisible({ timeout: 10000 });
      await add.fill("First-run item");
      await page.getByRole("button", { name: /^add$/i }).first().click();
      await expect(openItem).toBeVisible({ timeout: 10000 });
    }

    await openItem.click();
    await expect(page.locator('[data-tour="item-drawer"]')).toBeVisible();

    await page.goto("/learn/start.welcome");
    await expect(page.getByRole("heading", { name: /welcome to orbit/i })).toBeVisible();
    const video = page.getByTestId("lesson-video").locator("video");
    await expect(video).toBeVisible();
    await expect(video).toHaveAttribute("src", "/media/learn/start-welcome.webm");

    await page.goto("/learn");
    await expect(page.getByRole("heading", { name: /learning center/i })).toBeVisible();
    await expect(page.getByText("Admin").first()).toBeVisible();

    await page.getByTestId("help-beacon").first().click();
    await page.getByTestId("explain-this-page").click();
    await expect(page.getByTestId("explain-page-panel")).toBeVisible();
    await expect(page.getByText(/catalog copy/i)).toBeVisible();
    await expect(page.getByText(/welcome to orbit/i).first()).toBeVisible();
  });
});
