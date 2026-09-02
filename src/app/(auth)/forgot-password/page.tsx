import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Reset password - ARYX Orbit",
  description: "Reset your ARYX Orbit password",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
