import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { ThemeProvider } from "@/providers/theme-provider";
import { SupabaseProvider } from "@/providers/supabase-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { OfflineIndicator } from "@/components/shared/offline-indicator";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FF5A1F" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
  ],
};

export const metadata: Metadata = {
  title: "ARYX Orbit Project Management",
  description: "Project management for operators — boards, workflows, and realtime collaboration from ARYX.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/aryx-mark.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/aryx-logo.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/brand/aryx-logo.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ARYX Orbit",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <SupabaseProvider>
            <TooltipProvider delayDuration={300}>
              <OfflineIndicator />
              {children}
              <Toaster />
            </TooltipProvider>
          </SupabaseProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

