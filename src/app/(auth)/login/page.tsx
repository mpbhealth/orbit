import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In - MPB Orbit",
  description: "Sign in to your MPB Orbit account",
};

export default function LoginPage() {
  return <AuthForm mode="login" />;
}

