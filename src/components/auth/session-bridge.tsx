"use client";

import { useLayoutEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { useSupabase } from "@/providers/supabase-provider";

/**
 * Seeds the root client auth store from the server session so UserMenu
 * and workspace chrome do not wait for a refresh after login.
 */
export function SessionBridge({ user }: { user: User }) {
  const { hydrateUser } = useSupabase();

  useLayoutEffect(() => {
    hydrateUser(user);
  }, [hydrateUser, user]);

  return null;
}
