import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const E2E_EMAIL = "orbit-learn-e2e@mpbhealth.com";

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

export async function ensureLearnE2EUser(): Promise<{
  email: string;
  password: string;
  userId?: string;
}> {
  const fromEnvEmail = process.env.TEST_EMAIL;
  const fromEnvPassword = process.env.TEST_PASSWORD;
  const url = envValue("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRole = envValue("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !serviceRole) {
    if (fromEnvEmail && fromEnvPassword) {
      return { email: fromEnvEmail, password: fromEnvPassword };
    }
    throw new Error(
      "Signed-in first-run needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, or TEST_EMAIL / TEST_PASSWORD."
    );
  }

  const admin = createClient(url, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const password =
    fromEnvPassword && fromEnvEmail === E2E_EMAIL
      ? fromEnvPassword
      : `LearnE2E-${randomBytes(9).toString("base64url")}`;

  const { data: listed } = await admin.auth.admin.listUsers({ perPage: 1000 });
  let user = listed?.users.find((entry) => entry.email === E2E_EMAIL);

  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: E2E_EMAIL,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Learn E2E" },
    });
    if (error || !data.user) {
      throw new Error(`Could not create learn e2e user: ${error?.message ?? "unknown error"}`);
    }
    user = data.user;
  } else {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
    });
    if (error) {
      throw new Error(`Could not reset learn e2e user: ${error.message}`);
    }
  }

  await admin.from("profiles").upsert({
    id: user.id,
    full_name: "Learn E2E",
  });

  // This account is dedicated to e2e, so drop everything it owns. Leaving prior
  // runs' workspaces behind makes a later spec land on the wrong one.
  const { data: owned } = await admin
    .from("workspaces")
    .select("id")
    .eq("created_by", user.id);

  if (owned?.length) {
    await admin
      .from("workspaces")
      .delete()
      .in(
        "id",
        owned.map((row) => row.id)
      );
  }

  await admin.from("workspace_memberships").delete().eq("user_id", user.id);
  await admin.from("user_help_state").delete().eq("user_id", user.id);
  await admin.from("user_dock_prefs").delete().eq("user_id", user.id);

  return { email: E2E_EMAIL, password, userId: user.id };
}

export async function ensureLearnE2EWorkspace(
  name = "Default Orbit"
): Promise<{ email: string; password: string; workspaceId: string }> {
  const creds = await ensureLearnE2EUser();
  const url = envValue("NEXT_PUBLIC_SUPABASE_URL");
  const serviceRole = envValue("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceRole || !creds.userId) {
    throw new Error("Default-workspace login needs Supabase admin credentials.");
  }

  const admin = createClient(url, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: workspace, error } = await admin
    .from("workspaces")
    .insert({ name, created_by: creds.userId })
    .select("id")
    .single();
  if (error || !workspace) {
    throw new Error(`Could not create default workspace: ${error?.message ?? "unknown error"}`);
  }

  const { error: memberError } = await admin.from("workspace_memberships").upsert(
    {
      workspace_id: workspace.id,
      user_id: creds.userId,
      role: "owner",
      status: "active",
    },
    { onConflict: "workspace_id,user_id" }
  );
  if (memberError) {
    throw new Error(`Could not attach default workspace: ${memberError.message}`);
  }

  return { email: creds.email, password: creds.password, workspaceId: workspace.id };
}
