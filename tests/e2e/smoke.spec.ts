import { test, expect } from "@playwright/test";

/**
 * ARYX Orbit - Smoke Tests
 * 
 * These tests verify the basic functionality of the application.
 * They should be run against a development environment with the seed data loaded.
 */

// Test configuration
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const TEST_EMAIL = process.env.TEST_EMAIL || "test@mpbhealth.com";
const TEST_PASSWORD = process.env.TEST_PASSWORD || "testpass123";

test.describe("Authentication", () => {
  test("should show public landing page at root", async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /project management/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /sign in/i })).toBeVisible();
  });

  test("should show login page for unauthenticated app routes", async ({ page }) => {
    await page.goto(`${BASE_URL}/home`);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /welcome back/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(page.getByLabel(/password/i)).toBeVisible();
  });

  test("should allow user to log in", async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);

    // Fill in credentials
    await page.getByLabel(/email/i).fill(TEST_EMAIL);
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    
    // Submit form
    await page.getByRole("button", { name: /sign in/i }).click();

    // Should redirect to app
    await expect(page).not.toHaveURL(/\/login/);
  });

  test("should show signup page", async ({ page }) => {
    await page.goto(`${BASE_URL}/signup`);
    
    await expect(page.getByRole("heading", { name: /create your account/i })).toBeVisible();
    await expect(page.getByLabel(/full name/i)).toBeVisible();
  });

  test("should show forgot password page", async ({ page }) => {
    await page.goto(`${BASE_URL}/forgot-password`);
    await expect(page.getByRole("heading", { name: /reset your password/i })).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });
});

test.describe("Boards", () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel(/email/i).fill(TEST_EMAIL);
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    
    // Wait for redirect
    await page.waitForURL(/\/workspaces\//);
  });

  test("should display workspace and boards", async ({ page }) => {
    // Should show boards page
    await expect(page.getByRole("heading", { name: /boards/i })).toBeVisible();
    
    // Should have workspace switcher
    await expect(page.getByRole("button", { name: /mpb health/i })).toBeVisible();
  });

  test("should open board and show table view", async ({ page }) => {
    // Click on a board card
    const boardCard = page.locator('[href*="/boards/"]').first();
    await boardCard.click();
    
    // Should show table view
    await expect(page.getByRole("button", { name: /table/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /kanban/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /calendar/i })).toBeVisible();
  });

  test("should create a new item", async ({ page }) => {
    // Navigate to a board
    const boardCard = page.locator('[href*="/boards/"]').first();
    await boardCard.click();
    
    // Find the add item input
    const addItemInput = page.getByPlaceholder(/add new item/i).first();
    await addItemInput.fill("Test Item from Playwright");
    
    // Press Enter or click Add
    await addItemInput.press("Enter");
    
    await expect(page.getByText("Test Item from Playwright")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Test Item from Playwright")).toBeVisible();
  });

  test("should switch to Kanban view", async ({ page }) => {
    // Navigate to a board
    const boardCard = page.locator('[href*="/boards/"]').first();
    await boardCard.click();
    
    // Click Kanban button
    await page.getByRole("button", { name: /kanban/i }).click();
    
    // Should show Kanban columns
    await expect(page).toHaveURL(/\/kanban/);
    await expect(page.getByText(/no status/i)).toBeVisible();
  });

  test("should switch to Calendar view", async ({ page }) => {
    // Navigate to a board
    const boardCard = page.locator('[href*="/boards/"]').first();
    await boardCard.click();
    
    // Click Calendar button
    await page.getByRole("button", { name: /calendar/i }).click();
    
    // Should show Calendar
    await expect(page).toHaveURL(/\/calendar/);
    await expect(page.getByRole("button", { name: /today/i })).toBeVisible();
  });
});

test.describe("Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/login`);
    await page.getByLabel(/email/i).fill(TEST_EMAIL);
    await page.getByLabel(/password/i).fill(TEST_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/workspaces\//);
  });

  test("should navigate to notifications", async ({ page }) => {
    // Click notifications link in sidebar
    await page.getByRole("link", { name: /notifications/i }).click();
    
    await expect(page).toHaveURL(/\/notifications/);
    await expect(page.getByRole("heading", { name: /notifications/i })).toBeVisible();
  });

  test("should show Coming Soon for Phase 2 features", async ({ page }) => {
    // Dashboard should show Coming Soon
    await page.goto(`${BASE_URL}/workspaces/test/dashboard`);
    await expect(page.getByText(/coming in phase 2/i)).toBeVisible();
  });
});

