import type { Page } from "@playwright/test";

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
