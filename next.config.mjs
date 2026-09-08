import path from "node:path";
import { fileURLToPath } from "node:url";
import withPWAInit from "@ducanh2912/next-pwa";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const withPWA = withPWAInit({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      {
        // API routes - Network first, fallback to cache
        urlPattern: /^https?.*\/api\/.*/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "orbit-api-cache",
          expiration: {
            maxEntries: 64,
            maxAgeSeconds: 24 * 60 * 60, // 24 hours
          },
          networkTimeoutSeconds: 10,
          cacheableResponse: {
            statuses: [0, 200],
          },
        },
      },
      {
        // Static assets - Stale while revalidate
        urlPattern: /^https?.*\.(js|css|woff2?|ttf|otf|eot)$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "orbit-static-cache",
          expiration: {
            maxEntries: 128,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
          },
        },
      },
      {
        // Images - Cache first
        urlPattern: /^https?.*\.(png|jpg|jpeg|gif|svg|webp|ico)$/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-image-cache",
          expiration: {
            maxEntries: 256,
            maxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
          },
        },
      },
      {
        // Google Fonts - Cache first
        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-google-fonts-cache",
          expiration: {
            maxEntries: 16,
            maxAgeSeconds: 365 * 24 * 60 * 60, // 1 year
          },
        },
      },
      {
        // Font files - Cache first
        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-gstatic-fonts-cache",
          expiration: {
            maxEntries: 16,
            maxAgeSeconds: 365 * 24 * 60 * 60, // 1 year
          },
        },
      },
      {
        // Supabase storage - Network first with cache fallback
        urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/.*/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "orbit-supabase-storage-cache",
          expiration: {
            maxEntries: 128,
            maxAgeSeconds: 24 * 60 * 60, // 24 hours
          },
          networkTimeoutSeconds: 10,
        },
      },
      {
        // Default - Network first for pages
        urlPattern: /^https?.*$/i,
        handler: "NetworkFirst",
        options: {
          cacheName: "orbit-pages-cache",
          expiration: {
            maxEntries: 64,
            maxAgeSeconds: 24 * 60 * 60, // 24 hours
          },
          networkTimeoutSeconds: 10,
        },
      },
    ],
  },
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: projectRoot,
  turbopack: {
    root: projectRoot,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  serverExternalPackages: ["exceljs", "jszip"],
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

// @ducanh2912/next-pwa injects a webpack plugin. Next.js 16 uses Turbopack by
// default and errors if a webpack config is present. Skip the wrapper under
// Turbopack; production PWA generation uses `next build --webpack`.
export default process.env.TURBOPACK ? nextConfig : withPWA(nextConfig);
