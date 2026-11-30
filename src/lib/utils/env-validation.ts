/**
 * Environment Variable Validation
 * Validates required environment variables on application startup
 * Fails fast if critical variables are missing
 */

import { isPublishableAccountsKey } from "@/lib/accounts/config";

type EnvVarConfig = {
  name: string;
  required: boolean;
  description: string;
  /** Optional validator function */
  validate?: (value: string) => boolean;
  /** Optional default value for non-required vars */
  default?: string;
};

const ENV_VARS: EnvVarConfig[] = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    required: true,
    description: "Supabase project URL (e.g., https://xxx.supabase.co)",
    validate: (v) => v.startsWith("https://") && v.includes("supabase"),
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    required: true,
    description: "Supabase anon or publishable key",
    validate: (v) =>
      (v.startsWith("eyJ") && v.length > 50) || v.startsWith("sb_publishable_"),
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    required: false,
    description: "Supabase service role or secret key (server-only)",
    validate: (v) =>
      (v.startsWith("eyJ") && v.length > 50) || v.startsWith("sb_secret_"),
  },
  {
    name: "NEXT_PUBLIC_APP_URL",
    required: false,
    description: "Application base URL (e.g., https://orbit.example.com)",
    default: "http://localhost:3000",
    validate: (v) => v.startsWith("http"),
  },
  {
    name: "GOOGLE_GEMINI_API_KEY",
    required: false,
    description: "Google Gemini API key for AI Copilot features",
  },
  {
    name: "OPENAI_API_KEY",
    required: false,
    description: "OpenAI API key (primary assistant model)",
  },
  {
    name: "RESEND_API_KEY",
    required: false,
    description: "Resend API key for Orbit transactional email",
  },
  {
    name: "MAIL_TOKEN_KEY",
    required: false,
    description: "Server-only key used to encrypt mailbox refresh tokens",
  },
  {
    name: "SUPPORT_INTAKE_URL",
    required: false,
    description: "ARYX Support external-ticket-intake URL",
    validate: (v) => v.startsWith("http"),
  },
  {
    name: "SUPPORT_INTAKE_SOURCE_ID",
    required: false,
    description: "Inbound source UUID for Orbit in ARYX Support",
  },
  {
    name: "SUPPORT_INTAKE_SECRET",
    required: false,
    description: "Inbound webhook secret for the Orbit Support source",
  },
  {
    name: "NEXT_PUBLIC_ACCOUNTS_URL",
    required: false,
    description: "Public ARYX Accounts URL",
    validate: (v) => v.startsWith("https://") || v.includes("localhost"),
  },
  {
    name: "ACCOUNTS_SUPABASE_URL",
    required: false,
    description: "ARYX Accounts Supabase URL (server-only)",
    validate: (v) => v.startsWith("https://") && v.includes("supabase"),
  },
  {
    name: "ACCOUNTS_ANON_KEY",
    required: false,
    description:
      "ARYX Accounts publishable (anon) key for SSO ticket redemption. Never the service-role key.",
    validate: (v) => isPublishableAccountsKey(v),
  },
];

/**
 * Retired variables. Orbit no longer reads them; their presence means a
 * privileged credential is still deployed and should be deleted.
 */
const RETIRED_ENV_VARS: { name: string; reason: string }[] = [
  {
    name: "ACCOUNTS_SERVICE_ROLE_KEY",
    reason:
      "Orbit no longer uses the ARYX Accounts service-role key. Delete it from every environment.",
  },
];

function isSecretEnvName(name: string): boolean {
  return /KEY|SECRET|TOKEN|PASSWORD/i.test(name);
}

export type ValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  loaded: Record<string, boolean>;
};

/**
 * Validate all required environment variables
 * @returns ValidationResult with errors and warnings
 */
export function validateEnvironment(): ValidationResult {
  const result: ValidationResult = {
    valid: true,
    errors: [],
    warnings: [],
    loaded: {},
  };

  for (const envVar of ENV_VARS) {
    const value = process.env[envVar.name];

    if (!value || value.trim() === "") {
      if (envVar.required) {
        result.valid = false;
        result.errors.push(`❌ Missing required: ${envVar.name}\n   ${envVar.description}`);
      } else if (envVar.default) {
        result.warnings.push(`⚠️  ${envVar.name} not set, using default: ${envVar.default}`);
        result.loaded[envVar.name] = false;
      } else {
        result.warnings.push(`ℹ️  Optional: ${envVar.name} not configured`);
        result.loaded[envVar.name] = false;
      }
      continue;
    }

    // Run validator if provided
    if (envVar.validate && !envVar.validate(value)) {
      result.valid = false;
      result.errors.push(
        `❌ Invalid format: ${envVar.name}\n   ${envVar.description}\n   Got: ${
          isSecretEnvName(envVar.name) ? "[redacted]" : `${value.substring(0, 30)}...`
        }`
      );
      continue;
    }

    result.loaded[envVar.name] = true;
  }

  for (const retired of RETIRED_ENV_VARS) {
    // Presence only; the value is never read.
    if (Object.prototype.hasOwnProperty.call(process.env, retired.name)) {
      result.warnings.push(`⚠️  ${retired.name} is set but retired. ${retired.reason}`);
    }
  }

  return result;
}

/**
 * Print environment validation results to console
 */
export function logValidationResults(result: ValidationResult): void {
  console.log("\n╔════════════════════════════════════════════════════════════╗");
  console.log("║           MPB ORBIT - Environment Validation               ║");
  console.log("╚════════════════════════════════════════════════════════════╝\n");

  if (result.errors.length > 0) {
    console.error("🚨 ERRORS:");
    result.errors.forEach((e) => console.error(`   ${e}`));
    console.log("");
  }

  if (result.warnings.length > 0) {
    console.warn("⚠️  WARNINGS:");
    result.warnings.forEach((w) => console.warn(`   ${w}`));
    console.log("");
  }

  const loadedCount = Object.values(result.loaded).filter(Boolean).length;
  const totalCount = ENV_VARS.length;

  console.log(`📊 Loaded: ${loadedCount}/${totalCount} environment variables`);

  if (result.valid) {
    console.log("✅ Environment validation PASSED\n");
  } else {
    console.error("❌ Environment validation FAILED\n");
    console.error("   Please set the missing environment variables and restart.\n");
  }
}

/**
 * Validate environment and throw if critical variables are missing
 * Call this on application startup
 */
export function validateEnvironmentOrThrow(): void {
  const result = validateEnvironment();
  logValidationResults(result);

  if (!result.valid) {
    throw new Error(
      "Environment validation failed. Check console for details."
    );
  }
}

/**
 * Get a safe summary of loaded env vars (no secrets)
 */
export function getEnvSummary(): Record<string, string> {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "not set",
    appUrl: process.env.NEXT_PUBLIC_APP_URL || "not set",
    hasAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? "yes" : "no",
    hasServiceKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY ? "yes" : "no",
    hasAccountsAnonKey: !!process.env.ACCOUNTS_ANON_KEY ? "yes" : "no",
    hasGeminiKey: !!process.env.GOOGLE_GEMINI_API_KEY ? "yes" : "no",
    hasOpenAIKey: !!process.env.OPENAI_API_KEY ? "yes" : "no",
    nodeEnv: process.env.NODE_ENV || "development",
  };
}

