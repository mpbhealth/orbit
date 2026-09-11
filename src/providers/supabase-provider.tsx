"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { SupabaseClient } from "@supabase/supabase-js";

interface SupabaseContextType {
  supabase: SupabaseClient<Database>;
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  hydrateUser: (user: User) => void;
}

const SupabaseContext = createContext<SupabaseContextType | undefined>(undefined);

interface SupabaseProviderProps {
  children: React.ReactNode;
}

/**
 * Supabase context provider
 * Manages authentication state and provides Supabase client to children
 */
export function SupabaseProvider({ children }: SupabaseProviderProps) {
  const [supabase] = useState(() => createClient());
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const pathname = usePathname();

  const hydrateUser = useCallback((nextUser: User) => {
    setUser((current) => (current?.id === nextUser.id ? current : nextUser));
    setIsLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const syncSession = async () => {
      const {
        data: { user: nextUser },
      } = await supabase.auth.getUser();
      if (cancelled) return;
      if (nextUser) setUser(nextUser);
      const {
        data: { session: nextSession },
      } = await supabase.auth.getSession();
      if (cancelled) return;
      if (nextSession) setSession(nextSession);
      setIsLoading(false);
    };

    void syncSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "SIGNED_OUT") {
        setSession(null);
        setUser(null);
        setIsLoading(false);
        return;
      }
      if (nextSession?.user) {
        setSession(nextSession);
        setUser(nextSession.user);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [supabase, pathname]);

  return (
    <SupabaseContext.Provider
      value={{ supabase, user, session, isLoading, hydrateUser }}
    >
      {children}
    </SupabaseContext.Provider>
  );
}

/**
 * Hook to access Supabase context
 */
export function useSupabase() {
  const context = useContext(SupabaseContext);
  if (context === undefined) {
    throw new Error("useSupabase must be used within a SupabaseProvider");
  }
  return context;
}

/**
 * Hook to get the current user
 */
export function useUser() {
  const { user, isLoading } = useSupabase();
  return { user, isLoading };
}

/**
 * Hook to get the Supabase client
 */
export function useSupabaseClient() {
  const { supabase } = useSupabase();
  return supabase;
}

