"use client";

import Link from "next/link";
import { Rocket, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * 404 Not Found page for the app
 * Displayed when a page doesn't exist
 */
export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-0 orbit-aurora opacity-30" />
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-md w-full text-center">
        {/* Floating astronaut / lost in space theme */}
        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 mb-8">
          <Rocket className="h-12 w-12 text-primary transform rotate-45" />
        </div>

        <h1 className="text-6xl font-bold text-foreground mb-4">404</h1>
        <h2 className="text-xl font-semibold text-foreground mb-2">
          Lost in Space
        </h2>
        <p className="text-muted-foreground mb-8">
          The page you&apos;re looking for doesn&apos;t exist or has been moved
          to a different orbit.
        </p>

        <div className="flex items-center justify-center gap-3">
          <Link href="/home">
            <Button className="gap-2">
              <Home className="h-4 w-4" />
              Go to Station
            </Button>
          </Link>
          <Button
            variant="outline"
            className="gap-2"
            type="button"
            onClick={() => history.back()}
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </Button>
        </div>
      </div>
    </div>
  );
}

