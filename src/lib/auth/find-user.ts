import { createAdminClient } from "@/lib/supabase/server";
import { normalizeEmail, sameEmail } from "@/lib/accounts/email";
import { adminListUsersPage, scanAuthUsers } from "@/lib/accounts/orbit-directory";

export type AuthUserHit = {
  id: string;
  email: string | undefined;
};

/**
 * The Orbit auth user with exactly this email (trim + lower-case), searching
 * every page of users rather than only the first 1000.
 */
export async function findAuthUserByEmail(
  email: string
): Promise<{ user: AuthUserHit | null; error?: string }> {
  const normalized = normalizeEmail(email);
  if (!normalized) return { user: null };

  const admin = await createAdminClient();
  const scanned = await scanAuthUsers(adminListUsersPage(admin), (user) =>
    sameEmail(user.email, normalized)
  );

  if ("error" in scanned) {
    return { user: null, error: "Failed to find user" };
  }

  const user = scanned.users[0];
  if (!user) return { user: null };
  return { user: { id: user.id, email: user.email ?? undefined } };
}
