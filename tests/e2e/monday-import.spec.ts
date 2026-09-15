import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { ensureLearnE2EUser } from "./helpers/ensure-learn-user";
import { completeOnboarding, gotoStable } from "./helpers/navigation";

function envValue(name: string): string | undefined {
  const fromProcess = process.env[name];
  if (fromProcess) return fromProcess;
  for (const file of [".env.local", ".env"]) {
    const path = resolve(process.cwd(), file);
    if (!existsSync(path)) continue;
    const match = readFileSync(path, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"));
    if (!match) continue;
    return match[1].replace(/^["']|["']$/g, "").trim();
  }
  return undefined;
}

async function signInAs(page: import("@playwright/test").Page, email: string, password: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.locator("#email").waitFor({ timeout: 15000 });
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });
}

test.describe("Monday dump import", () => {
  test("imports a fixture into live receivers and keeps tenant boundaries", async ({ page }) => {
    test.setTimeout(240_000);
    const { email, password } = await ensureLearnE2EUser();
    const fixture = resolve(process.cwd(), "tests/fixtures/monday-board.csv");

    await page.goto("/login");
    await page.locator("#email").fill(email);
    await page.locator("#password").fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 20000 });

    await gotoStable(page, "/home");
    await page.getByTestId("first-run-create-workspace").click();
    await page.getByLabel(/workspace name/i).fill(`Monday import ${Date.now()}`);
    await page.getByRole("button", { name: /create workspace/i }).click();
    await expect(page).toHaveURL(/\/onboarding/, { timeout: 20000 });
    await completeOnboarding(page);
    await expect(page).toHaveURL(/\/station/, { timeout: 20000 });
    const skip = page.getByRole("button", { name: /^skip$/i });
    if (await skip.isVisible().catch(() => false)) {
      await skip.click();
    }

    const workspaceUrl = page.url();
    const workspaceId = workspaceUrl.match(/\/workspaces\/([^/]+)/)?.[1];
    expect(workspaceId).toBeTruthy();

    await page.goto(`/workspaces/${workspaceId}/import`);
    await expect(page.getByTestId("monday-import-page")).toBeVisible();
    await page.getByTestId("monday-import-file").setInputFiles(fixture);
    await page.getByRole("button", { name: /preview receivers/i }).click();
    await expect(page.getByText(/Status cell/i)).toBeVisible({ timeout: 20000 });
    await page.getByTestId("monday-import-commit").click();
    await expect(page.getByTestId("monday-import-report")).toBeVisible({ timeout: 30000 });
    await page.getByRole("link", { name: /open board/i }).click();

    await expect(page).toHaveURL(/\/boards\/[0-9a-f-]+/i, { timeout: 20000 });
    await expect(page.getByText("Kickoff")).toBeVisible();
    await expect(page.getByText("Working on it")).toBeVisible();
    await expect(page.getByText("brief.pdf")).toBeVisible();

    await page.getByTestId("open-item").first().click();
    const drawer = page.locator('[data-tour="item-drawer"]');
    await expect(drawer).toBeVisible();
    // The drawer opens on Updates; imported cells live under Details.
    await drawer.getByRole("tab", { name: /details/i }).click();
    await expect(drawer.getByRole("heading", { name: "Columns" })).toBeVisible({
      timeout: 15000,
    });
    await drawer.getByRole("tab", { name: /^time$/i }).click();
    await expect(drawer.getByTestId("time-logged")).toBeVisible({ timeout: 15000 });
    await drawer.getByRole("tab", { name: /updates/i }).click();
    await expect(drawer.getByText(/ready for review/i)).toBeVisible({ timeout: 15000 });
    await drawer.getByRole("tab", { name: /files/i }).click();
    await expect(drawer.getByText(/brief.pdf/i)).toBeVisible({ timeout: 15000 });

    await page.reload();
    await expect(page.getByText("Kickoff")).toBeVisible();

    await page.goto("/my-work");
    await expect(page.getByText("Kickoff")).toBeVisible({ timeout: 15000 });

    const url = envValue("NEXT_PUBLIC_SUPABASE_URL");
    const serviceRole = envValue("SUPABASE_SERVICE_ROLE_KEY");
    if (url && serviceRole && workspaceId) {
      const admin = createClient(url, serviceRole, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const viewerEmail = `orbit-import-viewer-${Date.now()}@mpbhealth.com`;
      const { data: viewer } = await admin.auth.admin.createUser({
        email: viewerEmail,
        password: "ViewerPass123!",
        email_confirm: true,
        user_metadata: { full_name: "Import Viewer" },
      });
      if (viewer.user) {
        await admin.from("profiles").upsert({ id: viewer.user.id, full_name: "Import Viewer" });
        await admin.from("workspace_memberships").insert({
          workspace_id: workspaceId,
          user_id: viewer.user.id,
          role: "viewer",
          status: "active",
        });
        await signInAs(page, viewerEmail, "ViewerPass123!");
        await page.goto(`/workspaces/${workspaceId}/import`);
        await expect(page.getByTestId("monday-import-commit")).toHaveCount(0);
        await expect(page.getByText(/only workspace owners and admins/i)).toBeVisible();
      }

      const otherEmail = `orbit-import-other-${Date.now()}@mpbhealth.com`;
      const { data: other } = await admin.auth.admin.createUser({
        email: otherEmail,
        password: "OtherPass123!",
        email_confirm: true,
        user_metadata: { full_name: "Other Tenant" },
      });
      if (other.user) {
        await admin.from("profiles").upsert({ id: other.user.id, full_name: "Other Tenant" });
        await signInAs(page, otherEmail, "OtherPass123!");
        await page.goto(`/workspaces/${workspaceId}/import`);
        await expect(page.getByTestId("monday-import-page")).toHaveCount(0);
      }
    }
  });
});
