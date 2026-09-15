"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRouter } from "next/navigation";
import { createGroup, deleteGroup, updateGroup } from "@/lib/actions/boards";
import { toast } from "@/lib/hooks/use-toast";
import { themedTint } from "@/lib/utils/contrast";

const GROUP_COLORS = ["#6b7280", "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#ef4444"];

export function GroupHeader({
  groupId,
  name: initialName,
  color,
  itemCount,
  canEdit,
  boardId,
  nextPosition,
  isVirtual = false,
  onMove,
}: {
  groupId: string;
  name: string;
  color: string | null;
  itemCount: number;
  canEdit: boolean;
  boardId: string;
  nextPosition: number;
  isVirtual?: boolean;
  onMove?: (direction: "up" | "down") => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [editing, setEditing] = useState(false);
  const editable = canEdit && !isVirtual;

  const saveName = async () => {
    const next = name.trim();
    setEditing(false);
    if (!next || next === initialName) {
      setName(initialName);
      return;
    }
    const result = await updateGroup(groupId, { name: next });
    if (!result.success) {
      toast({ title: result.error || "Could not rename group", variant: "destructive" });
      setName(initialName);
      return;
    }
    router.refresh();
  };

  const saveColor = async (nextColor: string) => {
    const result = await updateGroup(groupId, { color: nextColor });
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

  const removeGroup = async () => {
    if (!confirm(`Delete group “${initialName}”? Items in this group will be deleted.`)) return;
    const result = await deleteGroup(groupId);
    if (!result.success) {
      toast({ title: result.error || "Could not delete group", variant: "destructive" });
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex items-center gap-2 flex-1 min-w-0">
      {editable ? (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="h-3 w-3 rounded-full shrink-0"
              style={{ backgroundColor: color || "#6b7280" }}
              aria-label="Change group color"
              onClick={(event) => event.stopPropagation()}
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-2" align="start">
            <div className="flex gap-1">
              {GROUP_COLORS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="h-5 w-5 rounded-full border"
                  style={{ backgroundColor: preset }}
                  onClick={() => saveColor(preset)}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        <div
          className="h-3 w-3 rounded-full shrink-0"
          style={{ backgroundColor: color || "#6b7280" }}
        />
      )}

      {editing && editable ? (
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={saveName}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Enter") void saveName();
            if (event.key === "Escape") {
              setName(initialName);
              setEditing(false);
            }
          }}
          className="h-7 w-48 text-sm"
          autoFocus
        />
      ) : (
        <button
          type="button"
          className="font-medium text-sm truncate text-left text-foreground"
          style={color ? { color: themedTint(color) } : undefined}
          onClick={(event) => {
            if (!editable) return;
            event.stopPropagation();
            setEditing(true);
          }}
        >
          {initialName}
        </button>
      )}

      <span className="text-xs text-muted-foreground">{itemCount}</span>

      {editable && (
        <div className="ml-auto flex items-center gap-1">
          {onMove && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Move group up"
                onClick={(event) => {
                  event.stopPropagation();
                  onMove("up");
                }}
              >
                <ChevronUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Move group down"
                onClick={(event) => {
                  event.stopPropagation();
                  onMove("down");
                }}
              >
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7"
            onClick={(event) => {
              event.stopPropagation();
              void addGroup();
            }}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Group
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive"
            aria-label="Delete group"
            onClick={(event) => {
              event.stopPropagation();
              void removeGroup();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
