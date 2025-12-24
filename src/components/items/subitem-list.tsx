"use client";

import { useState, useEffect } from "react";
import { Plus, ChevronDown, ChevronRight, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells } from "@/types/app.types";
import type { Profile, BoardColumn } from "@/types/database.types";

interface SubitemListProps {
  parentId: string;
  boardId: string;
  members: Profile[];
  statusColumn?: BoardColumn;
  canEdit: boolean;
  onSubitemClick?: (subitem: ItemWithCells) => void;
}

export function SubitemList({
  parentId,
  boardId,
  members,
  statusColumn,
  canEdit,
  onSubitemClick,
}: SubitemListProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [subitems, setSubitems] = useState<ItemWithCells[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [newItemName, setNewItemName] = useState("");

  // Fetch subitems
  useEffect(() => {
    const fetchSubitems = async () => {
      setIsLoading(true);

      const { data: items } = await supabase
        .from("board_items")
        .select("*")
        .eq("parent_id", parentId)
        .is("deleted_at", null)
        .order("position");

      if (items && items.length > 0) {
        const itemIds = items.map((i) => i.id);

        // Fetch cells
        const { data: cells } = await supabase
          .from("item_cells")
          .select("*")
          .in("item_id", itemIds);

        // Group cells by item
        const cellsByItem: Record<string, Record<string, any>> = {};
        (cells || []).forEach((cell) => {
          if (!cellsByItem[cell.item_id]) {
            cellsByItem[cell.item_id] = {};
          }
          cellsByItem[cell.item_id][cell.column_id] = cell;
        });

        setSubitems(
          items.map((item) => ({
            ...item,
            cells: cellsByItem[item.id] || {},
          }))
        );
      } else {
        setSubitems([]);
      }

      setIsLoading(false);
    };

    fetchSubitems();
  }, [parentId, supabase]);

  // Calculate completion stats
  const completedCount = subitems.filter((item) => {
    if (!statusColumn) return false;
    const cell = item.cells[statusColumn.id];
    const optionId = (cell?.value as { optionId?: string })?.optionId;
    return optionId === "done";
  }).length;

  const progress = subitems.length > 0 ? (completedCount / subitems.length) * 100 : 0;

  const handleAddSubitem = async () => {
    if (!newItemName.trim() || !user) return;

    setIsAdding(true);

    // Get parent to inherit group_id
    const { data: parent } = await supabase
      .from("board_items")
      .select("group_id")
      .eq("id", parentId)
      .single();

    if (!parent) {
      setIsAdding(false);
      return;
    }

    const position = subitems.length;

    const { data: newItem, error } = await supabase
      .from("board_items")
      .insert({
        board_id: boardId,
        group_id: parent.group_id,
        parent_id: parentId,
        name: newItemName.trim(),
        position,
        created_by: user.id,
      })
      .select()
      .single();

    if (!error && newItem) {
      setSubitems((prev) => [...prev, { ...newItem, cells: {} }]);
      setNewItemName("");
    }

    setIsAdding(false);
  };

  const toggleSubitemStatus = async (subitem: ItemWithCells) => {
    if (!statusColumn || !user) return;

    const currentCell = subitem.cells[statusColumn.id];
    const currentOptionId = (currentCell?.value as { optionId?: string })?.optionId;
    const newOptionId = currentOptionId === "done" ? "todo" : "done";

    // Optimistic update
    setSubitems((prev) =>
      prev.map((item) => {
        if (item.id === subitem.id) {
          return {
            ...item,
            cells: {
              ...item.cells,
              [statusColumn.id]: {
                ...item.cells[statusColumn.id],
                value: { optionId: newOptionId },
              },
            },
          };
        }
        return item;
      })
    );

    // Update in database
    await supabase.from("item_cells").upsert({
      item_id: subitem.id,
      column_id: statusColumn.id,
      value: { optionId: newOptionId },
      updated_by: user.id,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header with expand/collapse */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-sm font-medium hover:text-primary transition-colors"
        >
          {isExpanded ? (
            <ChevronDown className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          )}
          Subitems ({completedCount}/{subitems.length})
        </button>

        {subitems.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{Math.round(progress)}%</span>
            <Progress value={progress} className="w-20 h-1.5" />
          </div>
        )}
      </div>

      {isExpanded && (
        <>
          {/* Subitems list */}
          {subitems.length > 0 && (
            <ScrollArea className="max-h-[300px]">
              <div className="space-y-1">
                {subitems.map((subitem) => {
                  const statusCell = statusColumn
                    ? subitem.cells[statusColumn.id]
                    : null;
                  const isDone =
                    (statusCell?.value as { optionId?: string })?.optionId ===
                    "done";
                  const assignee = members.find(
                    (m) => m.id === subitem.assignee_id
                  );

                  return (
                    <div
                      key={subitem.id}
                      className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 group"
                    >
                      {statusColumn && canEdit && (
                        <Checkbox
                          checked={isDone}
                          onCheckedChange={() => toggleSubitemStatus(subitem)}
                          className="shrink-0"
                        />
                      )}

                      <button
                        onClick={() => onSubitemClick?.(subitem)}
                        className={cn(
                          "flex-1 text-left text-sm truncate",
                          isDone && "line-through text-muted-foreground"
                        )}
                      >
                        {subitem.name}
                      </button>

                      {assignee && (
                        <Avatar className="h-5 w-5">
                          <AvatarImage src={assignee.avatar_url || undefined} />
                          <AvatarFallback className="text-[10px]">
                            {assignee.full_name?.charAt(0) || "?"}
                          </AvatarFallback>
                        </Avatar>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}

          {/* Add subitem form */}
          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddSubitem();
              }}
              className="flex items-center gap-2"
            >
              <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
              <Input
                placeholder="Add subitem..."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                disabled={isAdding}
                className="h-8 flex-1"
              />
              {newItemName.trim() && (
                <Button
                  type="submit"
                  size="sm"
                  disabled={isAdding}
                  className="h-8"
                >
                  {isAdding ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    "Add"
                  )}
                </Button>
              )}
            </form>
          )}

          {/* Empty state */}
          {subitems.length === 0 && !canEdit && (
            <p className="text-sm text-muted-foreground text-center py-2">
              No subitems
            </p>
          )}
        </>
      )}
    </div>
  );
}




