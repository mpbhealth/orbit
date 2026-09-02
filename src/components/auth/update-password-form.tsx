"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updatePassword, type AuthResult } from "@/lib/actions/auth";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      disabled={pending}
      className="
        w-full h-12
        bg-gradient-to-r from-[#FF5A1F] via-[#FF7A00] to-[#FFC300]
        text-white font-semibold text-sm tracking-wide
        rounded-xl border-0
        shadow-lg shadow-[#FF5A1F]/25
        disabled:opacity-70 disabled:cursor-not-allowed
      "
    >
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Updating password...
        </span>
      ) : (
        <span className="flex items-center justify-center gap-2">
          Save new password
          <ArrowRight className="h-4 w-4" />
        </span>
      )}
    </Button>
  );
}

export function UpdatePasswordForm() {
  const router = useRouter();
  const [result, setResult] = useState<AuthResult | null>(null);

  async function handleSubmit(formData: FormData) {
    const next = await updatePassword(formData);
    setResult(next);
    if (next.success) {
      router.push("/home");
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-white">
          Set a new password
        </h1>
        <p className="text-sm text-zinc-400">
          Choose a password with at least 8 characters.
        </p>
      </div>

      <form action={handleSubmit} className="space-y-6">
        {result?.error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {result.error}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="password" className="text-sm font-medium text-slate-300 pl-1">
            New password
          </Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Min 8 characters"
              className="h-12 rounded-xl border-zinc-800 bg-zinc-950/60 pl-10 text-white"
            />
          </div>
        </div>

        <SubmitButton />
      </form>
    </div>
  );
}
