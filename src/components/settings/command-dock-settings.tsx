"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/lib/hooks/use-toast";
import {
  DEFAULT_DOCK_LAYOUT,
  DOCK_ACTION_DEFS,
  DOCK_ICONS,
  notifyDockPrefsUpdated,
  overlayDockIcons,
  persistUserDockLayout,
  readStoredDockLayout,
  resolveDockIcon,
  type DockActionDef,
  type DockIconName,
} from "@/lib/dock";
import type { DockLayout } from "@/types/database.types";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { cn } from "@/lib/utils/cn";

function layoutFromActions(actions: DockActionDef[]): DockLayout {
  return {
    collapsed: false,
    actions: actions.map((action, position) => ({
      id: action.id,
      enabled: true,
      position,
      icon: action.icon,
      hotkey: action.shortcut,
    })),
  };
}

export function CommandDockSettings({ workspaceId }: { workspaceId: string }) {
  const { toast } = useToast();
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [actions, setActions] = useState<DockActionDef[]>(DOCK_ACTION_DEFS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void supabase
      .from("user_dock_prefs")
      .select("layout")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setActions(overlayDockIcons(DOCK_ACTION_DEFS, readStoredDockLayout(data?.layout, workspaceId)));
      });
    return () => {
      cancelled = true;
    };
  }, [supabase, user, workspaceId]);

  const applyActions = (next: DockActionDef[]) => {
    setActions(next);
    notifyDockPrefsUpdated(layoutFromActions(next));
  };

  const persist = async (layout: DockLayout) => {
    if (!user) {
      return { success: false as const, error: "Not authenticated" };
    }
    return persistUserDockLayout(supabase, user.id, workspaceId, layout);
  };

  const pickIcon = async (actionId: string, icon: DockIconName) => {
    const previous = actions;
    const next = previous.map((action) =>
      action.id === actionId ? { ...action, icon } : action
    );
    applyActions(next);
    setSavingId(actionId);
    try {
      const result = await persist(layoutFromActions(next));
      if (!result.success) {
        applyActions(previous);
        toast({
          title: "Could not save icon",
          description: result.error,
          variant: "destructive",
        });
        return;
      }
      setOpenId(null);
    } catch (error) {
      applyActions(previous);
      toast({
        title: "Could not save icon",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSavingId(null);
    }
  };

  const resetIcons = async () => {
    setResetting(true);
    try {
      const result = await persist(DEFAULT_DOCK_LAYOUT);
      if (!result.success) {
        toast({
          title: "Could not reset dock",
          description: result.error,
          variant: "destructive",
        });
        return;
      }
      applyActions(DOCK_ACTION_DEFS);
      setOpenId(null);
      toast({ title: "Dock icons reset" });
    } catch (error) {
      toast({
        title: "Could not reset dock",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Choose the icon for each Command Dock action. Saved for you in this workspace.
        </p>
        <Button variant="outline" size="sm" onClick={() => void resetIcons()} disabled={resetting}>
          {resetting ? "Resetting..." : "Reset icons"}
        </Button>
      </div>

      <div className="divide-y rounded-lg border">
        {actions.map((action) => {
          const Icon = resolveDockIcon(action.icon);
          const expanded = openId === action.id;
          return (
            <div key={action.id} className="px-3 py-2.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={savingId === action.id}
                  onClick={() => setOpenId(expanded ? null : action.id)}
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                    "hover:bg-muted transition-colors",
                    savingId === action.id && "opacity-60",
                    expanded && "border-primary bg-primary/10"
                  )}
                  aria-label={`Change icon for ${action.label}`}
                  aria-expanded={expanded}
                >
                  <Icon className="h-5 w-5" />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{action.label}</p>
                  {action.shortcut ? (
                    <p className="text-xs text-muted-foreground">{action.shortcut}</p>
                  ) : null}
                </div>
              </div>

              {expanded ? (
                <div className="mt-3">
                  <Label className="text-xs text-muted-foreground">Icon</Label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DOCK_ICONS.map((name) => {
                      const Choice = resolveDockIcon(name);
                      const selected = action.icon === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          disabled={savingId === action.id}
                          onClick={() => void pickIcon(action.id, name)}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-md border",
                            selected ? "border-primary bg-primary/10" : "border-muted hover:bg-muted"
                          )}
                          aria-label={name}
                          aria-pressed={selected}
                        >
                          <Choice className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
