"use client";

import { useEffect, useState, useCallback } from "react";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import type { RealtimeChannel, RealtimePresenceState } from "@supabase/supabase-js";

export interface PresenceUser {
  id: string;
  email?: string;
  fullName?: string;
  avatarUrl?: string;
  onlineAt: string;
  currentPath?: string;
}

export type PresenceState = Record<string, PresenceUser[]>;

/**
 * Hook for tracking user presence in a workspace
 * Uses Supabase Realtime Presence
 */
export function usePresence(workspaceId: string) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [presenceState, setPresenceState] = useState<PresenceState>({});
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);

  // Get list of currently online users (flattened)
  const onlineUsers = Object.values(presenceState).flat();

  // Track own presence
  useEffect(() => {
    if (!user || !workspaceId) return;

    const presenceChannel = supabase.channel(`presence:${workspaceId}`, {
      config: {
        presence: {
          key: user.id,
        },
      },
    });

    // Subscribe to presence changes
    presenceChannel
      .on("presence", { event: "sync" }, () => {
        const newState = presenceChannel.presenceState();
        setPresenceState(transformPresenceState(newState));
      })
      .on("presence", { event: "join" }, ({ key, newPresences }) => {
        console.log("[Presence] User joined:", key, newPresences);
      })
      .on("presence", { event: "leave" }, ({ key, leftPresences }) => {
        console.log("[Presence] User left:", key, leftPresences);
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          // Track our own presence
          await presenceChannel.track({
            id: user.id,
            email: user.email,
            fullName: user.user_metadata?.full_name,
            avatarUrl: user.user_metadata?.avatar_url,
            onlineAt: new Date().toISOString(),
            currentPath: typeof window !== "undefined" ? window.location.pathname : undefined,
          });
        }
      });

    setChannel(presenceChannel);

    return () => {
      supabase.removeChannel(presenceChannel);
    };
  }, [supabase, user, workspaceId]);

  // Update current path when navigation changes
  const updatePath = useCallback((path: string) => {
    if (!channel || !user) return;
    
    channel.track({
      id: user.id,
      email: user.email,
      fullName: user.user_metadata?.full_name,
      avatarUrl: user.user_metadata?.avatar_url,
      onlineAt: new Date().toISOString(),
      currentPath: path,
    });
  }, [channel, user]);

  // Check if a specific user is online
  const isUserOnline = useCallback((userId: string): boolean => {
    return onlineUsers.some((u) => u.id === userId);
  }, [onlineUsers]);

  return {
    onlineUsers,
    presenceState,
    updatePath,
    isUserOnline,
  };
}

/**
 * Transform Supabase presence state to our format
 */
function transformPresenceState(state: RealtimePresenceState): PresenceState {
  const result: PresenceState = {};
  
  for (const [key, presences] of Object.entries(state)) {
    result[key] = presences.map((p: Record<string, unknown>) => ({
      id: p.id as string,
      email: p.email as string | undefined,
      fullName: p.fullName as string | undefined,
      avatarUrl: p.avatarUrl as string | undefined,
      onlineAt: p.onlineAt as string,
      currentPath: p.currentPath as string | undefined,
    }));
  }
  
  return result;
}

