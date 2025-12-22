import { Orbit } from "lucide-react";

/**
 * Auth layout - centered card layout for login/signup pages
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-background via-background to-muted/30 p-4">
      {/* Background pattern */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute right-0 bottom-0 translate-x-1/2 translate-y-1/2 h-[400px] w-[400px] rounded-full bg-orbit-500/5 blur-3xl" />
      </div>

      {/* Logo and branding */}
      <div className="mb-8 flex flex-col items-center">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg">
            <Orbit className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">MPB Orbit</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          Internal Project Command for MPB Health
        </p>
      </div>

      {/* Auth card container */}
      <div className="w-full max-w-md">
        {children}
      </div>

      {/* Footer */}
      <p className="mt-8 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} MPB Health. All rights reserved.
      </p>
    </div>
  );
}

