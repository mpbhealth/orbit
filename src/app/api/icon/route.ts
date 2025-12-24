import { NextRequest, NextResponse } from "next/server";

// Cache for favicon URLs (in-memory for demo; use Redis in production)
const faviconCache = new Map<string, { url: string; timestamp: number }>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

// Blocked hostnames (SSRF protection)
const BLOCKED_HOSTS = [
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "10.",
  "172.16.",
  "172.17.",
  "172.18.",
  "172.19.",
  "172.20.",
  "172.21.",
  "172.22.",
  "172.23.",
  "172.24.",
  "172.25.",
  "172.26.",
  "172.27.",
  "172.28.",
  "172.29.",
  "172.30.",
  "172.31.",
  "192.168.",
  "169.254.",
];

/**
 * Safe favicon fetch API
 * GET /api/icon?url=https://example.com
 * 
 * Returns the favicon URL for the given website.
 * Implements SSRF protections to prevent abuse.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json(
      { error: "Missing url parameter" },
      { status: 400 }
    );
  }

  // Validate URL
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    return NextResponse.json(
      { error: "Invalid URL" },
      { status: 400 }
    );
  }

  // Only allow http/https
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    return NextResponse.json(
      { error: "Only http and https URLs are allowed" },
      { status: 400 }
    );
  }

  // SSRF protection - block private network ranges
  const hostname = parsedUrl.hostname.toLowerCase();
  if (BLOCKED_HOSTS.some((blocked) => hostname.startsWith(blocked) || hostname === blocked)) {
    return NextResponse.json(
      { error: "Private network URLs are not allowed" },
      { status: 400 }
    );
  }

  // Check cache
  const cacheKey = parsedUrl.origin;
  const cached = faviconCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return NextResponse.json({ favicon_url: cached.url });
  }

  try {
    // Try multiple favicon sources
    const faviconUrl = await findFavicon(parsedUrl);
    
    if (faviconUrl) {
      // Cache the result
      faviconCache.set(cacheKey, {
        url: faviconUrl,
        timestamp: Date.now(),
      });
      
      return NextResponse.json({ favicon_url: faviconUrl });
    }

    // Fallback to Google's favicon service
    const googleFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsedUrl.hostname)}&sz=64`;
    
    faviconCache.set(cacheKey, {
      url: googleFavicon,
      timestamp: Date.now(),
    });

    return NextResponse.json({ favicon_url: googleFavicon });
  } catch (error) {
    console.error("Error fetching favicon:", error);
    
    // Fallback to Google's favicon service on error
    const fallback = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsedUrl.hostname)}&sz=64`;
    return NextResponse.json({ favicon_url: fallback });
  }
}

async function findFavicon(url: URL): Promise<string | null> {
  // Common favicon locations to try
  const faviconPaths = [
    "/favicon.ico",
    "/favicon.png",
    "/apple-touch-icon.png",
    "/apple-touch-icon-precomposed.png",
  ];

  // Try direct favicon paths
  for (const path of faviconPaths) {
    try {
      const faviconUrl = `${url.origin}${path}`;
      const response = await fetch(faviconUrl, {
        method: "HEAD",
        signal: AbortSignal.timeout(3000),
      });
      
      if (response.ok) {
        const contentType = response.headers.get("content-type");
        if (contentType && (contentType.includes("image") || contentType.includes("icon"))) {
          return faviconUrl;
        }
      }
    } catch {
      // Continue to next path
    }
  }

  // Try parsing HTML for link tags
  try {
    const response = await fetch(url.origin, {
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; OrbitBot/1.0; +https://orbit.mpbhealth.com)",
      },
    });

    if (!response.ok) return null;

    const html = await response.text();
    
    // Look for link tags with rel="icon" or rel="shortcut icon"
    const iconMatch = html.match(/<link[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i)
      || html.match(/<link[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i);
    
    if (iconMatch && iconMatch[1]) {
      let iconHref = iconMatch[1];
      
      // Handle relative URLs
      if (iconHref.startsWith("//")) {
        iconHref = `${url.protocol}${iconHref}`;
      } else if (iconHref.startsWith("/")) {
        iconHref = `${url.origin}${iconHref}`;
      } else if (!iconHref.startsWith("http")) {
        iconHref = new URL(iconHref, url.origin).href;
      }
      
      return iconHref;
    }

    // Look for apple-touch-icon
    const appleIconMatch = html.match(/<link[^>]*rel=["']apple-touch-icon(?:-precomposed)?["'][^>]*href=["']([^"']+)["']/i);
    
    if (appleIconMatch && appleIconMatch[1]) {
      let iconHref = appleIconMatch[1];
      
      if (iconHref.startsWith("//")) {
        iconHref = `${url.protocol}${iconHref}`;
      } else if (iconHref.startsWith("/")) {
        iconHref = `${url.origin}${iconHref}`;
      } else if (!iconHref.startsWith("http")) {
        iconHref = new URL(iconHref, url.origin).href;
      }
      
      return iconHref;
    }
  } catch {
    // Ignore errors from HTML parsing
  }

  return null;
}




