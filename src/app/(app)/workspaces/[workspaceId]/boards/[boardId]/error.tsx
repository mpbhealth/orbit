"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter, useParams } from "next/navigation";

/**
 * Board-level error boundary
 * Catches errors when loading a specific board
 */
export default function BoardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const params = useParams();
  const workspaceId = params?.workspaceId as string;

  useEffect(() => {
    console.error("Board Error:", error);
  }, [error]);

  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-xl bg-destructive/10 border border-destructive/30 mb-6">
          <AlertTriangle className="h-8 w-8 text-destructive" />
        </div>

        <h2 className="text-xl font-semibold text-foreground mb-2">
          Failed to load board
        </h2>
        <p className="text-muted-foreground mb-6">
          This board couldn&apos;t be loaded. It may have been deleted or
          you may not have access to it.
        </p>

        <div className="flex items-center justify-center gap-3">
          <Button onClick={reset} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
          <Button 
            variant="outline" 
            onClick={() => router.push(`/workspaces/${workspaceId}/boards`)} 
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            All Boards
          </Button>
        </div>

        {error.digest && (
          <p className="mt-6 text-xs text-muted-foreground">
            Error ID: <code className="font-mono">{error.digest}</code>
          </p>
        )}
      </div>
    </div>
  );
}

