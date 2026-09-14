"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolvePostAuthPath } from "@/lib/auth/post-auth-path";
import { sendOrbitAuthEmail } from "@/lib/mail/orbit-auth-email";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const signupSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().min(2, "Name must be at least 2 characters"),
});

// ============================================================================
// AUTH ACTIONS
// ============================================================================

export interface AuthResult {
  success: boolean;
  error?: string;
  redirectTo?: string;
}

/**
 * Sign in with email and password
 */
export async function login(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();

  // Validate input
  const result = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!result.success) {
    return {
      success: false,
      error: result.error.errors[0].message,
    };
  }

  const { email, password } = result.data;

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    redirectTo: await resolvePostAuthPath(formData.get("redirect")),
  };
}

/**
 * Sign up with email, password, and name
 */
export async function signup(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();

  // Validate input
  const result = signupSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
  });

  if (!result.success) {
    return {
      success: false,
      error: result.error.errors[0].message,
    };
  }

  const { email, password, fullName } = result.data;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (data.session) {
    await sendOrbitAuthEmail({
      kind: "welcome",
      to: email,
      recipientName: fullName,
      actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://orbit.aryx.pro"}/home`,
    }).catch(() => undefined);
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    redirectTo: await resolvePostAuthPath(formData.get("redirect")),
  };
}

/**
 * Sign out the current user
 */
export async function logout(): Promise<AuthResult> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  return { success: true, redirectTo: "/login" };
}

/**
 * Get the current user's profile
 */
export async function getCurrentProfile() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile;
}

/**
 * Update the current user's profile
 */
export async function requestPasswordReset(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();
  const email = String(formData.get("email") || "");
  const parsed = z.string().email().safeParse(email);

  if (!parsed.success) {
    return { success: false, error: "Please enter a valid email address" };
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://orbit.aryx.pro";

  const admin = await createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery",
    email: parsed.data,
    options: {
      redirectTo: `${origin}/auth/callback?next=/auth/update-password`,
    },
  });

  if (!error && data.properties?.action_link) {
    await sendOrbitAuthEmail({
      kind: "recovery",
      to: parsed.data,
      actionUrl: data.properties.action_link,
    }).catch(() => undefined);
  }

  return { success: true };
}

export async function updatePassword(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();
  const password = String(formData.get("password") || "");

  if (password.length < 8) {
    return { success: false, error: "Password must be at least 8 characters" };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { success: false, error: error.message };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user?.email) {
    const name =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : undefined;
    await sendOrbitAuthEmail({
      kind: "password_updated",
      to: user.email,
      recipientName: name,
      actionUrl: `${process.env.NEXT_PUBLIC_APP_URL || "https://orbit.aryx.pro"}/login`,
    }).catch(() => undefined);
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function updateProfile(formData: FormData): Promise<AuthResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Not authenticated",
    };
  }

  const parsed = z
    .object({
      fullName: z.string().min(2, "Name must be at least 2 characters").max(120),
      avatarUrl: z
        .string()
        .url("Enter a valid image URL")
        .optional()
        .or(z.literal("")),
    })
    .safeParse({
      fullName: formData.get("fullName"),
      avatarUrl: formData.get("avatarUrl") ?? "",
    });

  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const fullName = parsed.data.fullName.trim();
  const avatarUrl = parsed.data.avatarUrl?.trim() || null;

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      avatar_url: avatarUrl,
    })
    .eq("id", user.id);

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  const { error: metaError } = await supabase.auth.updateUser({
    data: {
      full_name: fullName,
      avatar_url: avatarUrl,
    },
  });

  if (metaError) {
    return {
      success: false,
      error: metaError.message,
    };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

