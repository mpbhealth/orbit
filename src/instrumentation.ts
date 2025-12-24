/**
 * Next.js Instrumentation File
 * Runs on application startup (both server and edge)
 * https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

export async function register() {
  // Only run on server startup (not edge or client)
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { validateEnvironmentOrThrow } = await import(
      "@/lib/utils/env-validation"
    );

    try {
      validateEnvironmentOrThrow();
    } catch (error) {
      // In production, we might want to log to an external service
      // For now, just log the error but don't crash the app
      // (Supabase client will fail gracefully with its own error messages)
      console.error("[Instrumentation] Environment validation failed:", error);
      
      // In development, throw to stop the server
      if (process.env.NODE_ENV === "development") {
        throw error;
      }
    }
  }
}

