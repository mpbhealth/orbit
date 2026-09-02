import { AuthForm } from "@/components/auth/auth-form";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create Account - ARYX Orbit",
  description: "Create your ARYX Orbit project management account",
};

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}

