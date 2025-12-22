import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account - MPB Orbit",
  description: "Create your MPB Orbit account",
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}

