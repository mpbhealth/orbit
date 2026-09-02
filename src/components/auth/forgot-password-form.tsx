"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, type AuthResult } from "@/lib/actions/auth";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      className="
        w-full h-12 relative overflow-hidden
        bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300]
        hover:brightness-105
        text-white font-semibold text-sm tracking-wide
        rounded-xl border-0
        shadow-lg shadow-[#FF5A1F]/25
        disabled:opacity-70 disabled:cursor-not-allowed
      "
    >
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Sending reset link...
        </span>
      ) : (
        <span className="flex items-center justify-center gap-2">
          Send reset link
          <ArrowRight className="h-4 w-4" />
        </span>
      )}
    </Button>
  );
}

export function ForgotPasswordForm() {
  const [result, setResult] = useState<AuthResult | null>(null);

  async function handleSubmit(formData: FormData) {
    const next = await requestPasswordReset(formData);
    setResult(next);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Reset your password
        </h1>
        <p className="text-sm text-zinc-400">
          Enter the email on your account and we will send a reset link if it exists.
        </p>
      </div>

      {result?.success ? (
        <div className="rounded-xl border border-[#FF7A00]/30 bg-[#FF5A1F]/10 px-4 py-3 text-sm text-zinc-200">
          If an account exists for that email, a reset link is on the way.
        </div>
      ) : (
        <form action={handleSubmit} className="space-y-6">
          {result?.error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              {result.error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-medium text-slate-300 pl-1">
              Email Address
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <Input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@aryx.pro"
                className="h-12 rounded-xl border-zinc-800 bg-zinc-950/60 pl-10 text-white"
              />
            </div>
          </div>

          <SubmitButton />
        </form>
      )}

      <p className="text-sm text-zinc-500">
        Remembered it?{" "}
        <Link href="/login" className="text-[#FF7A00] hover:text-[#FFC300]">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
