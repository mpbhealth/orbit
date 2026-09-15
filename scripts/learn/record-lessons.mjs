#!/usr/bin/env node
/**
 * Record real product clips into public/media/learn/{lessonId}.webm
 *
 * Usage (dev server on :3000, learn e2e user available):
 *   pnpm learn:record
 *
 * Optional:
 *   PLAYWRIGHT_BASE_URL=http://localhost:3000 LEARN_RECORD_LIMIT=4 pnpm learn:record
 */

import { existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = join(root, "public/media/learn");
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const limit = Number(process.env.LEARN_RECORD_LIMIT || 0);

const CLIPS = [
  { id: "start.welcome", path: "/learn/start.welcome" },
  { id: "start.workspace", path: "/home" },
  { id: "station.overview", path: "station" },
  { id: "os.dock", path: "station" },
  { id: "os.quickadd", path: "station" },
  { id: "boards.table", path: "boards" },
  { id: "boards.item", path: "boards" },
  { id: "boards.kanban", path: "boards" },
  { id: "mywork.inbox", path: "/my-work" },
  { id: "notifications.inbox", path: "/notifications" },
  { id: "announce.read", path: "announcements" },
  { id: "messages.channels", path: "messages" },
  { id: "mail.inbox", path: "mail" },
  { id: "docs.workspace", path: "docs" },
  { id: "migrate.import", path: "import" },
  { id: "migrate.monday", path: "/learn/migrate.monday" },
  { id: "automations.builder", path: "automations" },
  { id: "templates.gallery", path: "templates" },
  { id: "dashboard.kpis", path: "dashboard" },
  { id: "calendar.workspace", path: "calendar" },
  { id: "quicklinks.galaxy", path: "quicklinks" },
  { id: "boards.recycle", path: "recycle-bin" },
  { id: "admin.settings", path: "settings" },
  { id: "profile.account", path: "/profile" },
];

function envValue(name) {
  if (process.env[name]) return process.env[name];
  for (const file of [".env.local", ".env"]) {
    const path = join(root, file);
    if (!existsSync(path)) continue;
    const match = readFileSync(path, "utf8").match(new RegExp(`^${name}=(.*)$`, "m"));
    if (match) return match[1].replace(/^["']|["']$/g, "").trim();
  }
  return undefined;
}

function destName(id) {
  return `${id.replace(/\./g, "-")}.webm`;
}

async function ensureUser() {
  const url = envValue("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRole = envValue("SUPABASE_SERVICE_ROLE_KEY");
  const email = process.env.TEST_EMAIL || "orbit-learn-e2e@mpbhealth.com";
  const password = process.env.TEST_PASSWORD || `LearnE2E-${randomBytes(9).toString("base64url")}`;
  if (!url || !serviceRole) {
    return { email: process.env.TEST_EMAIL, password: process.env.TEST_PASSWORD };
  }
  const admin = createClient(url, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: listed } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let user = listed?.users.find((entry) => entry.email === email);
  if (!user) {
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Learn E2E" },
    });
    user = created.data.user;
  } else {
    await admin.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  }
  return { email, password };
}

async function login(page, email, password) {
  await page.goto(`${baseURL}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 20000 });
}

async function workspaceId(page) {
  const match = page.url().match(/\/workspaces\/([^/]+)/);
  if (match) return match[1];
  await page.goto(`${baseURL}/home`);
  await page.waitForTimeout(800);
  const again = page.url().match(/\/workspaces\/([^/]+)/);
  return again?.[1] ?? null;
}

async function hrefFor(page, clip, ws) {
  if (clip.path.startsWith("/")) return `${baseURL}${clip.path}`;
  if (!ws) return null;
  return `${baseURL}/workspaces/${ws}/${clip.path}`;
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const creds = await ensureUser();
  if (!creds?.email || !creds?.password) {
    console.error("Need TEST_EMAIL/TEST_PASSWORD or Supabase service role to record.");
    process.exit(1);
  }

  const browser = await chromium.launch({ headless: true });
  const clips = limit > 0 ? CLIPS.slice(0, limit) : CLIPS;
  let ws = null;

  for (const clip of clips) {
    const context = await browser.newContext({
      recordVideo: { dir: join(outDir, "_tmp"), size: { width: 1280, height: 720 } },
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();
    try {
      await login(page, creds.email, creds.password);
      if (!ws) ws = await workspaceId(page);
      const href = await hrefFor(page, clip, ws);
      if (!href) {
        console.warn(`skip ${clip.id}: no workspace`);
        await context.close();
        continue;
      }
      await page.goto(href, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(2500);
      await page.mouse.move(200, 160);
      await page.waitForTimeout(800);
    } catch (error) {
      console.warn(`skip ${clip.id}:`, error instanceof Error ? error.message : error);
    }
    await context.close();
    const tmpDir = join(outDir, "_tmp");
    const video = existsSync(tmpDir)
      ? readdirSync(tmpDir).find((name) => name.endsWith(".webm"))
      : null;
    if (video) {
      const dest = join(outDir, destName(clip.id));
      renameSync(join(tmpDir, video), dest);
      console.log(`wrote ${destName(clip.id)}`);
    }
  }

  await browser.close();
  console.log("Done. Add new filenames to HOSTED_LESSON_VIDEOS in src/lib/learn/video-manifest.ts");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
