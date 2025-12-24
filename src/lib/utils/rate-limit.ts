/**
 * Rate Limiting Utility
 * Simple in-memory rate limiter for API routes
 * Uses sliding window algorithm
 */

type RateLimitConfig = {
  /** Maximum number of requests allowed in the window */
  limit: number;
  /** Window size in milliseconds */
  windowMs: number;
};

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

// In-memory store for rate limits (per-process)
// In production, use Redis for distributed rate limiting
const rateLimitStore = new Map<string, RateLimitEntry>();

// Clean up old entries periodically
const CLEANUP_INTERVAL_MS = 60 * 1000; // 1 minute
let lastCleanup = Date.now();

function cleanup(): void {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  
  lastCleanup = now;
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt < now) {
      rateLimitStore.delete(key);
    }
  }
}

export type RateLimitResult = {
  success: boolean;
  remaining: number;
  reset: number;
  /** Retry-After header value in seconds (only if rate limited) */
  retryAfter?: number;
};

/**
 * Default rate limit configurations for different route types
 */
export const RATE_LIMIT_CONFIGS = {
  /** Standard API routes - 100 requests per minute */
  standard: { limit: 100, windowMs: 60 * 1000 },
  /** AI endpoints - 20 requests per minute (expensive) */
  ai: { limit: 20, windowMs: 60 * 1000 },
  /** Auth endpoints - 10 requests per minute (security) */
  auth: { limit: 10, windowMs: 60 * 1000 },
  /** Search endpoints - 30 requests per minute */
  search: { limit: 30, windowMs: 60 * 1000 },
  /** Webhooks - 200 requests per minute (external systems) */
  webhook: { limit: 200, windowMs: 60 * 1000 },
  /** Admin operations - 50 requests per minute */
  admin: { limit: 50, windowMs: 60 * 1000 },
} as const;

/**
 * Check and update rate limit for a given identifier
 * @param identifier - Unique identifier (e.g., user ID, IP address)
 * @param config - Rate limit configuration
 * @returns RateLimitResult
 */
export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig = RATE_LIMIT_CONFIGS.standard
): RateLimitResult {
  cleanup();

  const now = Date.now();
  const key = identifier;
  const entry = rateLimitStore.get(key);

  // No existing entry or window has expired
  if (!entry || entry.resetAt < now) {
    rateLimitStore.set(key, {
      count: 1,
      resetAt: now + config.windowMs,
    });

    return {
      success: true,
      remaining: config.limit - 1,
      reset: now + config.windowMs,
    };
  }

  // Within window, increment count
  entry.count += 1;

  if (entry.count > config.limit) {
    return {
      success: false,
      remaining: 0,
      reset: entry.resetAt,
      retryAfter: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  return {
    success: true,
    remaining: config.limit - entry.count,
    reset: entry.resetAt,
  };
}

/**
 * Create rate limit headers for Response
 */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Remaining": result.remaining.toString(),
    "X-RateLimit-Reset": result.reset.toString(),
  };

  if (!result.success && result.retryAfter) {
    headers["Retry-After"] = result.retryAfter.toString();
  }

  return headers;
}

/**
 * Get identifier from request (user ID if authenticated, IP otherwise)
 */
export function getRateLimitIdentifier(
  request: Request,
  userId?: string
): string {
  if (userId) {
    return `user:${userId}`;
  }

  // Fall back to IP address
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0] ?? "unknown";
  return `ip:${ip}`;
}

/**
 * Middleware-style rate limiter for API routes
 * Returns a Response if rate limited, null otherwise
 */
export function rateLimit(
  request: Request,
  config: RateLimitConfig = RATE_LIMIT_CONFIGS.standard,
  userId?: string
): Response | null {
  const identifier = getRateLimitIdentifier(request, userId);
  const result = checkRateLimit(identifier, config);

  if (!result.success) {
    return new Response(
      JSON.stringify({
        error: "Too Many Requests",
        message: "Rate limit exceeded. Please try again later.",
        retryAfter: result.retryAfter,
      }),
      {
        status: 429,
        headers: {
          "Content-Type": "application/json",
          ...rateLimitHeaders(result),
        },
      }
    );
  }

  return null;
}

