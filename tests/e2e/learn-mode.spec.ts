import { test, expect } from "@playwright/test";
import { ensureLearnE2EWorkspace } from "./helpers/ensure-learn-user";
import { gotoStable } from "./helpers/navigation";

test.describe("Learn mode, monday catalog, import", () => {
  test("toggle hover, click through Boards, monday card, import lesson", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const { email, password, workspaceId } = await ensureLearnE2EWorkspace();

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    await gotoStable(page, "/learn");
    await expect(page.getByRole("heading", { name: /learning center/i })).toBeVisible({
      timeout: 15000,
    });
    const mondayCard = page.getByTestId("monday-migrate-card");
    await expect(mondayCard).toBeVisible();
    await expect(mondayCard.getByText(/coming from monday\.com/i)).toBeVisible();
    await expect(mondayCard.getByRole("link", { name: /monday → orbit map/i })).toBeVisible();

    await page.getByTestId("learn-mode-toggle").first().click();
    await expect(page.getByTestId("learn-mode-banner")).toBeVisible();

    await gotoStable(page, `/learn/migrate.import`);
    await expect(page.getByRole("heading", { name: /import from monday\.com/i })).toBeVisible();
    await expect(page.getByText(/from monday\.com:/i).first()).toBeVisible();
    await expect(page.getByTestId("lesson-live-fallback").or(page.getByTestId("lesson-video"))).toBeVisible();
    await expect(page.getByTestId("learn-mode-banner")).toBeVisible();

    await gotoStable(page, `/workspaces/${workspaceId}/station`);
    await page.waitForURL(/\/(station|onboarding)/, { timeout: 20000 });
    if (page.url().includes("/onboarding") || (await page.getByRole("button", { name: /launch my station/i }).isVisible().catch(() => false))) {
      await page.getByRole("button", { name: /leadership/i }).click();
      await page.getByRole("button", { name: /launch my station/i }).click();
    }
    await expect(page).toHaveURL(/\/station/, { timeout: 20000 });
    const skip = page.getByRole("button", { name: /^skip$/i });
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    }
    await expect(page.getByTestId("learn-mode-banner")).toBeVisible();

    const boardsSpot = page.locator('[data-learn-spot="nav.boards"]').first();
    await expect(boardsSpot).toBeVisible({ timeout: 10000 });
    await boardsSpot.hover();
    await expect(page.getByTestId("learn-spot-hover-nav.boards")).toBeVisible();
    await expect(page.getByText(/monday\.com boards/i).first()).toBeVisible();

    const boardsLink = boardsSpot.locator("a").first();
    await expect(boardsLink).toHaveAttribute(
      "href",
      new RegExp(`/workspaces/${workspaceId}/boards`)
    );
    await boardsLink.click();
    await page.waitForURL(/\/(boards|onboarding)/, { timeout: 15000 });
    if (page.url().includes("/onboarding")) {
      await page.getByRole("button", { name: /leadership/i }).click();
      await page.getByRole("button", { name: /launch my station/i }).click();
      await gotoStable(page, `/workspaces/${workspaceId}/boards`);
    }
    await expect(page).toHaveURL(new RegExp(`/workspaces/${workspaceId}/boards`), {
      timeout: 15000,
    });
    await expect(page.getByRole("heading", { name: /^boards$/i })).toBeVisible();

    await gotoStable(page, `/workspaces/${workspaceId}/import`);
    await expect(page.getByTestId("monday-import-page")).toBeVisible();
    await expect(page.getByRole("heading", { name: /import from monday/i })).toBeVisible();
  });
});
