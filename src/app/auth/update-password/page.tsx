import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export const metadata: Metadata = {
  title: "Set a new password - ARYX Orbit",
  description: "Choose a new ARYX Orbit password",
};

export default function UpdatePasswordPage() {
  return <UpdatePasswordForm />;
}
