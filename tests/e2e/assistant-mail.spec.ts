import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { ensureLearnE2EUser } from "./helpers/ensure-learn-user";

function envValue(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  for (const file of [".env.local", ".env"]) {
    const path = resolve(process.cwd(), file);
    if (!existsSync(path)) continue;
    const match = readFileSync(path, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"));
    if (match) return match[1].replace(/^["']|["']$/g, "").trim();
  }
  return undefined;
}

test.describe("Assistant and Mail", () => {
  test("bubble, messages composer, and mail page load", async ({ page }) => {
    test.setTimeout(120_000);
    const { email, password } = await ensureLearnE2EUser();
    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    const assistant = page.getByRole("button", { name: "Open assistant" });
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
    await expect(page.getByText("Find work, explain this page")).toBeVisible();

    const workspaceId = envValue("E2E_WORKSPACE_ID") || "98cec9ac-6aaa-4412-a24f-d0eedc3dc9b1";
    await page.goto(`/workspaces/${workspaceId}/messages`);
    await expect(page.getByText(/Message #|No channel selected|Messages/i).first()).toBeVisible({
      timeout: 20000,
    });

    await page.goto(`/workspaces/${workspaceId}/mail`);
    await expect(page.getByRole("heading", { name: "Mail" })).toBeVisible();
    await expect(page.getByText("Share, invite, or assign")).toBeVisible();
    await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Invite" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Assign" })).toBeVisible();
    await expect(page.getByText("Inbox settings")).toBeVisible();
    await page.getByRole("link", { name: "Inbox settings" }).click();
    await expect(page.getByRole("heading", { name: "Workspace Settings" })).toBeVisible();
    await expect(page.getByText("Your mailbox")).toBeVisible();
  });
});
