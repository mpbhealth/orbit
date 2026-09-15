"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronsUpDown, Plus, Building2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useWorkspace } from "@/providers/workspace-provider";
import { getRoleBadgeColor, getRoleDisplayName } from "@/lib/utils/permissions";
import { workspaceLandingPath } from "@/lib/workspaces/last-board";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { workspaces, currentWorkspace, setCurrentWorkspace, isLoading } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const handleSelect = (workspaceId: string) => {
    const workspace = workspaces.find((w) => w.id === workspaceId);
    if (workspace) {
      setCurrentWorkspace(workspace);
      router.push(workspaceLandingPath(workspace.id));
    }
    setOpen(false);
  };

  if (isLoading) {
    return (
      <Button variant="ghost" className={cn("w-full", compact ? "h-9 w-9 justify-center p-0" : "justify-between")} disabled>
        <span className="flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          {!compact && "Loading..."}
        </span>
      </Button>
    );
  }

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            role="combobox"
            aria-expanded={open}
            className={cn("w-full font-normal", compact ? "h-9 w-9 justify-center p-0" : "justify-between")}
            aria-label={currentWorkspace?.name ?? "Select workspace"}
          >
            <span className="flex items-center gap-2 truncate">
              <Building2 className="h-4 w-4 shrink-0" />
              {!compact && (
                <span className="truncate">
                  {currentWorkspace?.name ?? "Select workspace"}
                </span>
              )}
            </span>
            {!compact && <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-0" align="start">
          <div className="p-2">
            <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
              Workspaces
            </p>
            <div className="space-y-1">
              {workspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  onClick={() => handleSelect(workspace.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2 py-2 text-sm text-foreground hover:bg-accent hover:text-accent-foreground",
                    currentWorkspace?.id === workspace.id && "bg-primary/12 font-medium"
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">{workspace.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className={cn("text-xs", getRoleBadgeColor(workspace.role))}
                    >
                      {getRoleDisplayName(workspace.role)}
                    </Badge>
                    {currentWorkspace?.id === workspace.id && (
                      <Check className="h-4 w-4" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
          <Separator />
          <div className="p-2">
            <button
              onClick={() => {
                setOpen(false);
                setCreateOpen(true);
              }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm text-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <Plus className="h-4 w-4" />
              Create Workspace
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <CreateWorkspaceDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  );
}

