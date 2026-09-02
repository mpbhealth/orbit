import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign in - ARYX Orbit",
  description: "Access your ARYX Orbit project management workspace",
};

/**
 * Login Page - Championship design quality authentication experience
 * Features: Animated orbital background, glassmorphic card, premium micro-interactions
 */
export default function LoginPage() {
  return <AuthForm mode="login" />;
}

