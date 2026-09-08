"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRouter } from "next/navigation";
import { createGroup, updateGroup } from "@/lib/actions/boards";
import { toast } from "@/lib/hooks/use-toast";
import type { BoardGroup } from "@/types/database.types";

const GROUP_COLORS = ["#6b7280", "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#ef4444"];

export function GroupHeader({
  group,
  itemCount,
  canEdit,
  boardId,
  nextPosition,
}: {
  group: BoardGroup;
  itemCount: number;
  canEdit: boolean;
  boardId: string;
  nextPosition: number;
}) {
  const router = useRouter();
  const [name, setName] = useState(group.name);
  const [editing, setEditing] = useState(false);

  const saveName = async () => {
    const next = name.trim();
    setEditing(false);
    if (!next || next === group.name) {
      setName(group.name);
      return;
    }
    const result = await updateGroup(group.id, { name: next });
    if (!result.success) {
      toast({ title: result.error || "Could not rename group", variant: "destructive" });
      setName(group.name);
      return;
    }
    router.refresh();
  };

  const saveColor = async (color: string) => {
    const result = await updateGroup(group.id, { color });
    if (!result.success) {
      toast({ title: result.error || "Could not recolor group", variant: "destructive" });
      return;
    }
    router.refresh();
  };

  const addGroup = async () => {
    const result = await createGroup(boardId, "New group", nextPosition);
    if (!result.success) {
      toast({ title: result.error || "Could not add group", variant: "destructive" });
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex items-center gap-2 flex-1 min-w-0">
      {canEdit ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="h-3 w-3 rounded-full shrink-0"
              style={{ backgroundColor: group.color || "#6b7280" }}
              aria-label="Change group color"
              onClick={(event) => event.stopPropagation()}
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2" align="start">
            <div className="flex gap-1">
              {GROUP_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="h-5 w-5 rounded-full border"
                  style={{ backgroundColor: color }}
                  onClick={() => saveColor(color)}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <div
          className="h-3 w-3 rounded-full shrink-0"
          style={{ backgroundColor: group.color || "#6b7280" }}
        />
      )}

      {editing && canEdit ? (
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") void saveName();
            if (event.key === "Escape") {
              setName(group.name);
              setEditing(false);
            }
          }}
          className="h-7 w-48 text-sm"
          autoFocus
        />
      ) : (
        <button
          type="button"
          className="font-medium text-sm truncate text-left"
          onClick={(event) => {
            if (!canEdit) return;
            event.stopPropagation();
            setEditing(true);
          }}
        >
          {group.name}
        </button>
      )}

      <span className="text-xs text-muted-foreground">({itemCount} items)</span>

      {canEdit && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 ml-auto"
          onClick={(event) => {
            event.stopPropagation();
            void addGroup();
          }}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Group
        </Button>
      )}
    </div>
  );
}
