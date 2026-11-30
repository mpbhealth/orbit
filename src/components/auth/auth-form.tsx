"use client";

import { useState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Mail, Lock, User, ArrowRight, Sparkles, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { login, signup, type AuthResult } from "@/lib/actions/auth";
import { accountsLoginUrl } from "@/lib/accounts/config";
import { loginErrorMessage } from "@/lib/auth/login-errors";

interface AuthFormProps {
  mode: "login" | "signup";
}

/**
 * Premium Submit Button with loading state and hover effects
 */
function SubmitButton({ mode }: { mode: "login" | "signup" }) {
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
        hover:shadow-xl hover:shadow-[#FF7A00]/30
        hover:-translate-y-0.5
        transition-all duration-300
        disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none
        group
      "
    >
      {/* Shimmer effect */}
      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
      
      {pending ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{mode === "login" ? "Signing in..." : "Creating account..."}</span>
        </span>
      ) : (
        <span className="flex items-center justify-center gap-2">
          <span>{mode === "login" ? "Sign in to ARYX Orbit" : "Create your account"}</span>
          <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" />
        </span>
      )}
    </Button>
  );
}

/**
 * Premium Input Field with floating label effect
 */
function PremiumInput({
  id,
  name,
  type,
  placeholder,
  icon: Icon,
  required = true,
  minLength,
  autoComplete,
}: {
  id: string;
  name: string;
  type: string;
  placeholder: string;
  icon: React.ElementType;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [hasValue, setHasValue] = useState(false);

  return (
    <div className="relative group">
      {/* Icon */}
      <div className={`
        absolute left-4 top-1/2 -translate-y-1/2 z-10
        transition-colors duration-300
        ${focused ? 'text-cyan-400' : 'text-slate-500'}
      `}>
        <Icon className="h-4 w-4" />
      </div>
      
      {/* Input */}
      <Input
        id={id}
        name={name}
        type={type}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false);
          setHasValue(e.target.value.length > 0);
        }}
        onChange={(e) => setHasValue(e.target.value.length > 0)}
        className={`
          h-12 pl-11 pr-4
          bg-white/[0.03] backdrop-blur-sm
          border-white/10 hover:border-white/20
          text-white placeholder:text-slate-500
          rounded-xl
          transition-all duration-300
          focus:bg-white/[0.05] focus:border-cyan-500/50
          focus:ring-2 focus:ring-cyan-500/20 focus:ring-offset-0
          ${hasValue ? 'border-white/20' : ''}
        `}
      />
      
      {/* Glow effect on focus */}
      <div className={`
        absolute inset-0 rounded-xl pointer-events-none
        transition-opacity duration-300
        ${focused ? 'opacity-100' : 'opacity-0'}
      `}
        style={{
          boxShadow: '0 0 20px rgba(34, 211, 238, 0.1)',
        }}
      />
    </div>
  );
}

/**
 * Password Input with visibility toggle
 */
function PasswordInput({
  id,
  name,
  placeholder,
  required = true,
  minLength,
  autoComplete,
}: {
  id: string;
  name: string;
  placeholder: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
}) {
  const [focused, setFocused] = useState(false);
  const [hasValue, setHasValue] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative group">
      {/* Lock Icon */}
      <div className={`
        absolute left-4 top-1/2 -translate-y-1/2 z-10
        transition-colors duration-300
        ${focused ? 'text-cyan-400' : 'text-slate-500'}
      `}>
        <Lock className="h-4 w-4" />
      </div>
      
      {/* Input */}
      <Input
        id={id}
        name={name}
        type={showPassword ? "text" : "password"}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false);
          setHasValue(e.target.value.length > 0);
        }}
        onChange={(e) => setHasValue(e.target.value.length > 0)}
        className={`
          h-12 pl-11 pr-12
          bg-white/[0.03] backdrop-blur-sm
          border-white/10 hover:border-white/20
          text-white placeholder:text-slate-500
          rounded-xl
          transition-all duration-300
          focus:bg-white/[0.05] focus:border-cyan-500/50
          focus:ring-2 focus:ring-cyan-500/20 focus:ring-offset-0
          ${hasValue ? 'border-white/20' : ''}
        `}
      />
      
      {/* Eye toggle button */}
      <button
        type="button"
        onClick={() => setShowPassword(!showPassword)}
        className={`
          absolute right-4 top-1/2 -translate-y-1/2 z-10
          p-1 rounded-lg
          transition-all duration-200
          hover:bg-white/10
          ${focused ? 'text-cyan-400' : 'text-slate-500'}
          hover:text-cyan-300
        `}
        aria-label={showPassword ? "Hide password" : "Show password"}
      >
        {showPassword ? (
          <EyeOff className="h-4 w-4" />
        ) : (
          <Eye className="h-4 w-4" />
        )}
      </button>
      
      {/* Glow effect on focus */}
      <div className={`
        absolute inset-0 rounded-xl pointer-events-none
        transition-opacity duration-300
        ${focused ? 'opacity-100' : 'opacity-0'}
      `}
        style={{
          boxShadow: '0 0 20px rgba(34, 211, 238, 0.1)',
        }}
      />
    </div>
  );
}

/**
 * Championship AuthForm Component
 * Premium glassmorphic design with sophisticated animations
 */
export function AuthForm({ mode }: AuthFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [accountsHref, setAccountsHref] = useState("https://app.aryx.pro/login?app=orbit&next=%2Fopen%2Forbit");
  const [redirectTo, setRedirectTo] = useState("/home");

  useEffect(() => {
    setMounted(true);
    setAccountsHref(accountsLoginUrl());
    const params = new URLSearchParams(window.location.search);
    setRedirectTo(params.get("redirect") || params.get("next") || "/home");
    const signInError = loginErrorMessage(params.get("error"));
    if (signInError) setError(signInError);
  }, []);

  const handleSubmit = async (formData: FormData) => {
    setError(null);
    
    const result: AuthResult = mode === "login" 
      ? await login(formData)
      : await signup(formData);

    if (result.success && result.redirectTo) {
      window.location.replace(result.redirectTo);
      return;
    }

    if (result.error) {
      setError(result.error);
    }
  };

  return (
    <div className="relative">
      {/* Card with glassmorphic effect */}
      <div 
        className={`
          relative rounded-2xl overflow-hidden
          bg-white/[0.03] backdrop-blur-xl
          border border-white/10
          shadow-2xl shadow-black/20
          transition-all duration-700
          ${mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}
        `}
      >
        {/* Gradient border overlay */}
        <div className="absolute inset-0 rounded-2xl opacity-50 pointer-events-none"
          style={{
            background: 'linear-gradient(135deg, rgba(34, 211, 238, 0.1) 0%, transparent 50%, rgba(139, 92, 246, 0.1) 100%)',
          }}
        />

        {/* Content */}
        <div className="relative p-8">
          {/* Header */}
          <div 
            className={`
              mb-8 text-center transition-all duration-500 delay-100
              ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'}
            `}
          >
            {/* Decorative icon */}
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FF5A1F]/20 to-[#FFC300]/20 border border-white/10 mb-5">
              <Sparkles className="w-7 h-7 text-[#FF7A00]" />
            </div>
            
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {mode === "login" ? "Welcome back" : "Start with Orbit"}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {mode === "login"
                ? "Continue with ARYX Accounts, or use your Orbit password"
                : "Create your ARYX Accounts login, then come back to Orbit"}
            </p>
          </div>

          <a
            href={accountsHref}
            className="
              mb-5 flex h-12 items-center justify-center rounded-md border border-white/15
              bg-white/5 text-sm font-medium text-white hover:bg-white/10
            "
          >
            Continue with ARYX Accounts
          </a>

          {/* Form */}
          <form action={handleSubmit} className="space-y-5">
            <input type="hidden" name="redirect" value={redirectTo} />
            {/* Form fields with staggered animation */}
            <div 
              className={`
                space-y-4 transition-all duration-500 delay-200
                ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}
              `}
            >
              {mode === "signup" && (
                <div className="space-y-2">
                  <Label htmlFor="fullName" className="text-sm font-medium text-slate-300 pl-1">
                    Full Name
                  </Label>
                  <PremiumInput
                    id="fullName"
                    name="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    icon={User}
                    autoComplete="name"
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium text-slate-300 pl-1">
                  Email Address
                </Label>
                <PremiumInput
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@aryx.pro"
                  icon={Mail}
                  autoComplete="email"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between pl-1 pr-1">
                  <Label htmlFor="password" className="text-sm font-medium text-slate-300">
                    Password
                  </Label>
                  {mode === "login" && (
                    <Link 
                      href="/forgot-password" 
                      className="text-xs text-[#FF7A00] hover:text-[#FFC300] transition-colors duration-200"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <PasswordInput
                  id="password"
                  name="password"
                  placeholder={mode === "login" ? "••••••••" : "Min 8 characters"}
                  minLength={mode === "login" ? 6 : 8}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
              </div>

              {/* Remember me checkbox - login only */}
              {mode === "login" && (
                <div className="flex items-center space-x-3 pt-1">
                  <Checkbox 
                    id="rememberMe" 
                    name="rememberMe"
                    className="
                      h-4 w-4 rounded border-white/20
                      data-[state=checked]:bg-[#FF7A00] data-[state=checked]:border-[#FF7A00]
                      focus-visible:ring-[#FF7A00]/20
                    "
                  />
                  <Label 
                    htmlFor="rememberMe" 
                    className="text-sm text-slate-400 cursor-pointer hover:text-slate-300 transition-colors"
                  >
                    Remember me for 30 days
                  </Label>
                </div>
              )}
            </div>

            {/* Error message */}
            {error && (
              <div 
                className="
                  rounded-xl px-4 py-3 
                  bg-rose-500/10 border border-rose-500/20
                  text-sm text-rose-400
                  animate-in slide-in-from-top-2 duration-300
                "
              >
                {error}
              </div>
            )}

            {/* Submit button */}
            <div 
              className={`
                pt-2 transition-all duration-500 delay-300
                ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}
              `}
            >
              <SubmitButton mode={mode} />
            </div>
          </form>

          {/* Divider */}
          <div 
            className={`
              relative my-8 transition-all duration-500 delay-400
              ${mounted ? 'opacity-100' : 'opacity-0'}
            `}
          >
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center">
              <span className="px-4 text-xs uppercase tracking-wider text-slate-500 bg-[#111827]">
                {mode === "login" ? "New to ARYX Orbit?" : "Already have an account?"}
              </span>
            </div>
          </div>

          {/* Switch mode button */}
          <div 
            className={`
              transition-all duration-500 delay-500
              ${mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}
            `}
          >
            <Link href={mode === "login" ? "/signup" : "/login"} className="block">
              <Button 
                variant="outline" 
                className="
                  w-full h-12 
                  bg-transparent border-white/10 hover:border-white/20
                  text-slate-300 hover:text-white
                  rounded-xl
                  transition-all duration-300
                  hover:bg-white/[0.03]
                "
              >
                {mode === "login" ? "Create new account" : "Sign in to existing account"}
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Security badge */}
      <div 
        className={`
          mt-6 flex items-center justify-center gap-2 text-xs text-slate-500
          transition-all duration-500 delay-700
          ${mounted ? 'opacity-100' : 'opacity-0'}
        `}
      >
        <svg className="w-4 h-4 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
        <span>Secured with enterprise-grade encryption</span>
      </div>
    </div>
  );
}
