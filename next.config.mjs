import path from "node:path";
import { fileURLToPath } from "node:url";
import withPWAInit from "@ducanh2912/next-pwa";

const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const withPWA = withPWAInit({
  dest: "public",
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === "development",
  // Do not prefetch/cache App Router navigations. That produced unused
  // <link rel="preload"> warnings and Workbox no-response on /import.
  cacheOnFrontEndNav: false,
  aggressiveFrontEndNavCaching: false,
  cacheStartUrl: false,
  reloadOnOnline: true,
  workboxOptions: {
    disableDevLogs: true,
    navigationPreload: false,
    runtimeCaching: [
      {
        urlPattern: /\/_next\/|(\?|&)_rsc=|_rsc&|_rsc$/i,
        handler: "NetworkOnly",
      },
      {
        urlPattern: /^https?:\/\/[^/]+\/(api|workspaces|home|login|signup|my-work|notifications|learn|profile|auth)\b/i,
        handler: "NetworkOnly",
      },
      {
        urlPattern: /^https?.*\.(js|css|woff2?|ttf|otf|eot)$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "orbit-static-cache-v2",
          expiration: {
            maxEntries: 128,
            maxAgeSeconds: 7 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: /^https?.*\.(png|jpg|jpeg|gif|svg|webp|ico)$/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-image-cache-v2",
          expiration: {
            maxEntries: 256,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-google-fonts-cache",
          expiration: {
            maxEntries: 16,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          },
        },
      },
      {
        urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
        handler: "CacheFirst",
        options: {
          cacheName: "orbit-gstatic-fonts-cache",
          expiration: {
            maxEntries: 16,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          },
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
      bodySizeLimit: "52mb",
    },
  },
};

// @ducanh2912/next-pwa injects a webpack plugin. Next.js 16 uses Turbopack by
// default and errors if a webpack config is present. Skip the wrapper under
// Turbopack; production PWA generation uses `next build --webpack`.
export default process.env.TURBOPACK ? nextConfig : withPWA(nextConfig);
