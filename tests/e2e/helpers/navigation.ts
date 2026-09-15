import { expect, type Page } from "@playwright/test";

// Sign-in hands off through /home to the workspace and on to onboarding, and an
// in-flight leg of that chain aborts a concurrent goto. Retry until one sticks.
export async function gotoStable(page: Page, path: string, attempts = 5) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await page.goto(path);
      return;
    } catch (error) {
      const message = String(error);
      const superseded =
        message.includes("interrupted by another navigation") ||
        message.includes("net::ERR_ABORTED");
      if (!superseded || attempt >= attempts) throw error;
      await page.waitForTimeout(500);
    }
  }
}

/**
 * Pick a Station role and launch, from the onboarding screen.
 *
 * The role cards are framer-motion buttons inside AnimatePresence, so they rarely
 * hold still long enough for Playwright's stability check and can detach mid-click.
 * The launch button only enables once a role is selected, which makes a reliable
 * signal to retry against.
 */
export async function completeOnboarding(page: Page, role: RegExp = /leadership/i) {
  const launch = page.getByRole("button", { name: /launch my station/i });

  await expect(async () => {
    await page.getByRole("button", { name: role }).click({ timeout: 5_000 });
    await expect(launch).toBeEnabled({ timeout: 5_000 });
  }).toPass({ timeout: 45_000 });

  await launch.click();
}

/**
 * Land on a usable Station for a workspace, running first-run onboarding if needed.
 *
 * A freshly created workspace has no Station, so /station server-redirects to
 * /onboarding. Asserting on app chrome before that settles is the single most
 * common source of flake, and the redirect can fire more than once, hence the retry.
 */
export async function enterWorkspace(page: Page, workspaceId: string) {
  await expect(async () => {
    await gotoStable(page, `/workspaces/${workspaceId}/station`);
    await page.waitForURL(/\/(station|onboarding)/, { timeout: 20_000 });
    if (page.url().includes("/onboarding")) {
      await completeOnboarding(page);
      await page.waitForURL(/\/station/, { timeout: 20_000 });
    }
    await expect(page).toHaveURL(/\/station/, { timeout: 10_000 });
  }).toPass({ timeout: 120_000 });

  const skip = page.getByRole("button", { name: /^skip$/i });
  if (await skip.isVisible().catch(() => false)) {
    await skip.click();
  }
}
