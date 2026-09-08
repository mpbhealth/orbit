"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, Wifi, RefreshCw, X } from "lucide-react";
import { unregisterOrbitServiceWorkers, useOnlineStatus } from "@/lib/hooks/use-service-worker";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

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
      // Just came back online
      setShowReconnected(true);
      const timer = setTimeout(() => {
        setShowReconnected(false);
        setWasOffline(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [isOnline, wasOffline]);

  const handleDismiss = () => {
    setDismissed(true);
  };

  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <AnimatePresence>
      {/* Offline Banner */}
      {!isOnline && !dismissed && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={cn(
            "fixed top-0 left-0 right-0 z-[100]",
            "flex items-center justify-center gap-3",
            "px-4 py-3",
            "bg-amber-500/95 backdrop-blur-sm",
            "text-amber-950 font-medium",
            "safe-area-top"
          )}
        >
          <WifiOff className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm">
            You&apos;re offline. Some features may be limited.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRetry}
              className="h-7 px-2 text-amber-950 hover:bg-amber-600/30"
            >
              <RefreshCw className="w-4 h-4 mr-1" />
              Retry
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDismiss}
              className="h-7 w-7 text-amber-950 hover:bg-amber-600/30"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </motion.div>
      )}

      {/* Reconnected Toast */}
      {showReconnected && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className={cn(
            "fixed top-0 left-0 right-0 z-[100]",
            "flex items-center justify-center gap-3",
            "px-4 py-3",
            "bg-emerald-500/95 backdrop-blur-sm",
            "text-emerald-950 font-medium",
            "safe-area-top"
          )}
        >
          <Wifi className="w-5 h-5" />
          <span className="text-sm">You&apos;re back online!</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Compact offline indicator for the dock/header
export function OfflineBadge() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      exit={{ scale: 0 }}
      className={cn(
        "flex items-center gap-1.5 px-2 py-1 rounded-full",
        "bg-amber-500/20 border border-amber-500/30",
        "text-amber-500 text-xs font-medium"
      )}
    >
      <WifiOff className="w-3 h-3" />
      <span>Offline</span>
    </motion.div>
  );
}




