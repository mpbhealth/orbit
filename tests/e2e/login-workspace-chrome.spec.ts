import { test, expect } from "@playwright/test";
import {
  ensureLearnE2EUser,
  ensureLearnE2EWorkspace,
} from "./helpers/ensure-learn-user";

test.describe("login workspace chrome", () => {
  test.describe.configure({ mode: "serial" });
  test("lands in the app with account chrome and no extra refresh", async ({
    page,
  }) => {
    const { email, password } = await ensureLearnE2EUser();

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });
    await expect(page).toHaveURL(/\/(home|workspaces\/)/, { timeout: 20000 });

    // This user has no workspace yet, and workspace-scoped nav is gated until one
    // exists, so assert the account chrome that should always render. The nav for a
    // member who does have a workspace is covered by the next test.
    const sidebar = page.locator("aside.desktop-sidebar");
    await expect(sidebar.getByRole("combobox", { name: /select workspace/i })).toBeVisible({
      timeout: 15000,
    });
    await expect(sidebar.getByRole("link", { name: "Learn" })).toBeVisible();
    await expect(sidebar.getByRole("button", { name: /learn e2e/i })).toBeVisible();
    await expect(sidebar.getByText("?")).toHaveCount(0);
  });

  test("member with a workspace opens that Station without a refresh", async ({
    page,
  }) => {
    const { email, password, workspaceId } = await ensureLearnE2EWorkspace();

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(
      new RegExp(`/workspaces/${workspaceId}/(station|onboarding)`),
      { timeout: 20000 }
    );

    const sidebar = page.locator("aside.desktop-sidebar");
    await expect(sidebar.getByText("Default Orbit")).toBeVisible({ timeout: 15000 });
    await expect(sidebar.getByRole("link", { name: "Boards" }).first()).toBeVisible();
    await expect(sidebar.getByText(/select a workspace/i)).toHaveCount(0);
    await expect(sidebar.getByText("?")).toHaveCount(0);
  });
});
