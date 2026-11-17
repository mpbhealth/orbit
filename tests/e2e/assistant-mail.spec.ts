import { expect, test } from "@playwright/test";
import { ensureLearnE2EWorkspace } from "./helpers/ensure-learn-user";
import { enterWorkspace, gotoStable } from "./helpers/navigation";

test.describe("Assistant and Mail", () => {
  test("bubble, messages composer, and mail page load", async ({ page }) => {
    test.setTimeout(120_000);
    const { email, password, workspaceId } = await ensureLearnE2EWorkspace();
    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    // Assert the app chrome on a page that stays put, not mid redirect chain.
    await enterWorkspace(page, workspaceId);
    await gotoStable(page, `/workspaces/${workspaceId}/messages`);
    await expect(page.getByText(/Message #|No channel selected|Messages/i).first()).toBeVisible({
      timeout: 20000,
    });

    const assistant = page.getByRole("button", { name: "Open ARYX Navigator" });
    const help = page.getByTestId("help-beacon");
    await expect(assistant).toBeVisible({ timeout: 15000 });
    await expect(help).toBeVisible({ timeout: 15000 });
    const assistantBox = await assistant.boundingBox();
    const helpBox = await help.boundingBox();
    expect(assistantBox && helpBox).toBeTruthy();
    expect(
      assistantBox!.x < helpBox!.x + helpBox!.width &&
        assistantBox!.x + assistantBox!.width > helpBox!.x &&
        assistantBox!.y < helpBox!.y + helpBox!.height &&
        assistantBox!.y + assistantBox!.height > helpBox!.y
    ).toBe(false);

    await assistant.click();
    await expect(page.getByText("I read the boards. I don't guess.")).toBeVisible();

    await gotoStable(page, `/workspaces/${workspaceId}/mail`);
    await expect(page.getByRole("heading", { name: "Mail" })).toBeVisible();
    await expect(page.getByText("Share, invite, or assign")).toBeVisible();
    await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Invite" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Assign" })).toBeVisible();
    const inboxSettings = page.getByRole("link", { name: "Inbox settings", exact: true });
    await expect(inboxSettings).toBeVisible();
    await inboxSettings.click();
    await expect(page.getByRole("heading", { name: "Workspace Settings" })).toBeVisible();
    await expect(page.getByText("Your mailbox")).toBeVisible();
  });
});
