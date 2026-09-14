"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/lib/hooks/use-toast";
import {
  DOCK_ACTION_DEFS,
  DOCK_ICONS,
  notifyDockPrefsUpdated,
  overlayDockIcons,
  resolveDockIcon,
  type DockActionDef,
  type DockIconName,
} from "@/lib/dock";
import { getDockPrefs, resetDockToDefault, saveDockActionIcon } from "@/lib/actions/dock";
import { cn } from "@/lib/utils/cn";

export function CommandDockSettings({ workspaceId }: { workspaceId: string }) {
  const { toast } = useToast();
  const [actions, setActions] = useState<DockActionDef[]>(DOCK_ACTION_DEFS);
  const [openId, setOpenId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getDockPrefs(workspaceId).then((layout) => {
      if (cancelled) return;
      setActions(overlayDockIcons(DOCK_ACTION_DEFS, layout));
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const pickIcon = async (actionId: string, icon: DockIconName) => {
    const previous = actions;
    setActions((current) =>
      current.map((action) => (action.id === actionId ? { ...action, icon } : action))
    );
    setSavingId(actionId);
    const result = await saveDockActionIcon(workspaceId, actionId, icon);
    setSavingId(null);
    setOpenId(null);
    if (!result.success) {
      setActions(previous);
      toast({
        title: "Could not save icon",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    notifyDockPrefsUpdated();
  };

  const resetIcons = async () => {
    setResetting(true);
    const result = await resetDockToDefault(workspaceId);
    setResetting(false);
    if (!result.success) {
      toast({
        title: "Could not reset dock",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    setActions(DOCK_ACTION_DEFS);
    notifyDockPrefsUpdated();
    toast({ title: "Dock icons reset" });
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
          return (
            <div key={action.id} className="flex items-center gap-3 px-3 py-2.5">
              <Popover
                open={openId === action.id}
                onOpenChange={(open) => setOpenId(open ? action.id : null)}
              >
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    disabled={savingId === action.id}
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border",
                      "hover:bg-muted transition-colors",
                      savingId === action.id && "opacity-60"
                    )}
                    aria-label={`Change icon for ${action.label}`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-72 p-3">
                  <Label className="text-xs text-muted-foreground">Icon</Label>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DOCK_ICONS.map((name) => {
                      const Choice = resolveDockIcon(name);
                      const selected = action.icon === name;
                      return (
                        <button
                          key={name}
                          type="button"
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
                </PopoverContent>
              </Popover>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{action.label}</p>
                {action.shortcut ? (
                  <p className="text-xs text-muted-foreground">{action.shortcut}</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
