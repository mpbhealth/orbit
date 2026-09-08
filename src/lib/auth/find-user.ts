import { createAdminClient } from "@/lib/supabase/server";

export type AuthUserHit = {
  id: string;
  email: string | undefined;
};

export async function findAuthUserByEmail(
  email: string
): Promise<{ user: AuthUserHit | null; error?: string }> {
  const admin = await createAdminClient();
  const normalized = email.trim().toLowerCase();
  if (!normalized) return { user: null };

  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  if (error) {
    return { user: null, error: "Failed to find user" };
  }

  const user = data.users.find((entry) => entry.email?.toLowerCase() === normalized);
  if (!user) return { user: null };
  return { user: { id: user.id, email: user.email } };
}
