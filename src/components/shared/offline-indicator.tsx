"use client";

import { useEffect, useState } from "react";
import { WifiOff, Wifi, RefreshCw, X } from "lucide-react";
import { unregisterOrbitServiceWorkers, useOnlineStatus } from "@/lib/hooks/use-service-worker";
import { cn } from "@/lib/utils/cn";

const bannerClassName = cn(
  "fixed top-0 left-0 right-0 z-[100]",
  "flex items-center justify-center gap-3",
  "px-4 py-3",
  "font-medium",
  "safe-area-top",
  "animate-slide-down"
);

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const [showReconnected, setShowReconnected] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    void unregisterOrbitServiceWorkers();
  }, []);

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
      setDismissed(false);
    } else if (wasOffline && isOnline) {
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  return (
    <>
      {!isOnline && !dismissed && (
        <div
          className={cn(bannerClassName, "bg-amber-500/95 backdrop-blur-sm text-amber-950")}
        >
          <WifiOff className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">
            You&apos;re offline. Some features may be limited.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-7 items-center rounded-md px-2 text-sm text-amber-950 hover:bg-amber-600/30"
            >
              <RefreshCw className="w-4 h-4 mr-1" />
              Retry
            </button>
            <button
              type="button"
              aria-label="Dismiss offline banner"
              onClick={() => setDismissed(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-amber-950 hover:bg-amber-600/30"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {showReconnected && (
        <div
          className={cn(bannerClassName, "bg-emerald-500/95 backdrop-blur-sm text-emerald-950")}
        >
          <Wifi className="w-5 h-5" />
          <span className="text-sm">You&apos;re back online!</span>
        </div>
      )}
    </>
  );
}

export function OfflineBadge() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 rounded-full",
        "bg-amber-500/20 border border-amber-500/30",
        "text-amber-500 text-xs font-medium",
        "animate-scale-in"
      )}
    >
      <WifiOff className="w-3 h-3" />
      <span>Offline</span>
    </div>
  );
}
