import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mission Control Login - MPB Orbit",
  description: "Access your MPB Orbit mission control dashboard",
};

/**
 * Login Page - Championship design quality authentication experience
 * Features: Animated orbital background, glassmorphic card, premium micro-interactions
 */
export default function LoginPage() {
  return <AuthForm mode="login" />;
}

