"use client";

import { useState, useEffect } from "react";
import {
  Plus,
  X,
  Link2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { cn } from "@/lib/utils/cn";
import type { DependencyWithItem } from "@/types/app.types";

interface DependencyPickerProps {
  itemId: string;
  boardId: string;
  canEdit: boolean;
}

type DependencyType = "blocks" | "blocked_by" | "relates_to";

export function DependencyPicker({
  itemId,
  boardId,
  canEdit,
}: DependencyPickerProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [isLoading, setIsLoading] = useState(true);
  const [dependencies, setDependencies] = useState<{
    blocking: DependencyWithItem[];
    blockedBy: DependencyWithItem[];
    relatesTo: DependencyWithItem[];
  }>({ blocking: [], blockedBy: [], relatesTo: [] });
  const [isBlocked, setIsBlocked] = useState(false);

  // Add dependency dialog state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [availableItems, setAvailableItems] = useState<
    { id: string; name: string }[]
  >([]);
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [selectedType, setSelectedType] = useState<DependencyType>("blocks");
  const [isAdding, setIsAdding] = useState(false);

  // Fetch dependencies
  useEffect(() => {
    const fetchDependencies = async () => {
      setIsLoading(true);

      // Get blocking dependencies (where this item is blocked)
      const { data: blockingDeps } = await supabase
        .from("item_dependencies")
        .select(
          `
          id,
          source_item_id,
          type,
          source_item:board_items!item_dependencies_source_item_id_fkey (
            id,
            name
          )
        `
        )
        .eq("target_item_id", itemId)
        .eq("type", "blocks");

      // Get blocked dependencies (where this item blocks others)
      const { data: blockedDeps } = await supabase
        .from("item_dependencies")
        .select(
          `
          id,
          target_item_id,
          type,
          target_item:board_items!item_dependencies_target_item_id_fkey (
            id,
            name
          )
        `
        )
        .eq("source_item_id", itemId)
        .eq("type", "blocks");

      // Get related dependencies
      const { data: relatesDeps } = await supabase
        .from("item_dependencies")
        .select(
          `
          id,
          source_item_id,
          target_item_id,
          type,
          source_item:board_items!item_dependencies_source_item_id_fkey (
            id,
            name
          ),
          target_item:board_items!item_dependencies_target_item_id_fkey (
            id,
            name
          )
        `
        )
        .or(`source_item_id.eq.${itemId},target_item_id.eq.${itemId}`)
        .eq("type", "relates_to");

      const blocking: DependencyWithItem[] = (blockingDeps || []).map(
        (d: any) => ({
          id: d.id,
          itemId: d.source_item_id,
          itemName: d.source_item?.name || "Unknown",
          type: "blocks" as const,
        })
      );

      const blockedBy: DependencyWithItem[] = (blockedDeps || []).map(
        (d: any) => ({
          id: d.id,
          itemId: d.target_item_id,
          itemName: d.target_item?.name || "Unknown",
          type: "blocked_by" as const,
        })
      );

      const relatesTo: DependencyWithItem[] = (relatesDeps || []).map(
        (d: any) => {
          const isSource = d.source_item_id === itemId;
          return {
            id: d.id,
            itemId: isSource ? d.target_item_id : d.source_item_id,
            itemName: isSource
              ? d.target_item?.name
              : d.source_item?.name || "Unknown",
            type: "relates_to" as const,
          };
        }
      );

      setDependencies({ blocking, blockedBy, relatesTo });
      setIsBlocked(blocking.length > 0);
      setIsLoading(false);
    };

    fetchDependencies();
  }, [itemId, supabase]);

  // Fetch available items when dialog opens
  useEffect(() => {
    if (!isDialogOpen) return;

    const fetchAvailableItems = async () => {
      // Get all existing dependency item IDs
      const existingIds = new Set([
        itemId,
        ...dependencies.blocking.map((d) => d.itemId),
        ...dependencies.blockedBy.map((d) => d.itemId),
        ...dependencies.relatesTo.map((d) => d.itemId),
      ]);

      const { data: items } = await supabase
        .from("board_items")
        .select("id, name")
        .eq("board_id", boardId)
        .is("deleted_at", null)
        .is("parent_id", null)
        .order("name");

      setAvailableItems(
        (items || []).filter((i) => !existingIds.has(i.id))
      );
    };

    fetchAvailableItems();
  }, [isDialogOpen, boardId, itemId, dependencies, supabase]);

  const handleAddDependency = async () => {
    if (!selectedItemId || !user) return;

    setIsAdding(true);

    let sourceId = itemId;
    let targetId = selectedItemId;

    // For "blocks" type, this item blocks the selected item
    // For "blocked_by" type, the selected item blocks this item
    if (selectedType === "blocked_by") {
      sourceId = selectedItemId;
      targetId = itemId;
    }

    const { data, error } = await supabase
      .from("item_dependencies")
      .insert({
        source_item_id: sourceId,
        target_item_id: targetId,
        type: selectedType === "blocked_by" ? "blocks" : selectedType,
        created_by: user.id,
      })
      .select()
      .single();

    if (!error && data) {
      const selectedItem = availableItems.find(
        (i) => i.id === selectedItemId
      );
      const newDep: DependencyWithItem = {
        id: data.id,
        itemId: selectedItemId,
        itemName: selectedItem?.name || "Unknown",
        type: selectedType,
      };

      setDependencies((prev) => {
        if (selectedType === "blocks") {
          return { ...prev, blockedBy: [...prev.blockedBy, newDep] };
        } else if (selectedType === "blocked_by") {
          return { ...prev, blocking: [...prev.blocking, newDep] };
        } else {
          return { ...prev, relatesTo: [...prev.relatesTo, newDep] };
        }
      });

      if (selectedType === "blocked_by") {
        setIsBlocked(true);
      }
    }

    setIsAdding(false);
    setIsDialogOpen(false);
    setSelectedItemId("");
    setSelectedType("blocks");
  };

  const handleRemoveDependency = async (dep: DependencyWithItem) => {
    const { error } = await supabase
      .from("item_dependencies")
      .delete()
      .eq("id", dep.id);

    if (!error) {
      setDependencies((prev) => {
        if (dep.type === "blocks") {
          const newBlocking = prev.blocking.filter((d) => d.id !== dep.id);
          setIsBlocked(newBlocking.length > 0);
          return { ...prev, blocking: newBlocking };
        } else if (dep.type === "blocked_by") {
          return {
            ...prev,
            blockedBy: prev.blockedBy.filter((d) => d.id !== dep.id),
          };
        } else {
          return {
            ...prev,
            relatesTo: prev.relatesTo.filter((d) => d.id !== dep.id),
          };
        }
      });
    }
  };

  const totalDeps =
    dependencies.blocking.length +
    dependencies.blockedBy.length +
    dependencies.relatesTo.length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Blocked warning */}
      {isBlocked && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="text-sm">
            This item is blocked by {dependencies.blocking.length} item
            {dependencies.blocking.length > 1 ? "s" : ""}
          </span>
        </div>
      )}

      {/* Blocking items (items that block this one) */}
      {dependencies.blocking.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <ArrowLeft className="h-4 w-4 text-amber-500" />
            Blocked by
          </h4>
          <div className="flex flex-wrap gap-2">
            {dependencies.blocking.map((dep) => (
              <Badge
                key={dep.id}
                variant="outline"
                className="bg-amber-500/10 border-amber-500/30 pr-1"
              >
                {dep.itemName}
                {canEdit && (
                  <button
                    onClick={() => handleRemoveDependency(dep)}
                    className="ml-1 p-0.5 hover:bg-amber-500/20 rounded"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Blocked items (items this one blocks) */}
      {dependencies.blockedBy.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <ArrowRight className="h-4 w-4 text-red-500" />
            Blocking
          </h4>
          <div className="flex flex-wrap gap-2">
            {dependencies.blockedBy.map((dep) => (
              <Badge
                key={dep.id}
                variant="outline"
                className="bg-red-500/10 border-red-500/30 pr-1"
              >
                {dep.itemName}
                {canEdit && (
                  <button
                    onClick={() => handleRemoveDependency(dep)}
                    className="ml-1 p-0.5 hover:bg-red-500/20 rounded"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Related items */}
      {dependencies.relatesTo.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            <Link2 className="h-4 w-4 text-blue-500" />
            Related to
          </h4>
          <div className="flex flex-wrap gap-2">
            {dependencies.relatesTo.map((dep) => (
              <Badge
                key={dep.id}
                variant="outline"
                className="bg-blue-500/10 border-blue-500/30 pr-1"
              >
                {dep.itemName}
                {canEdit && (
                  <button
                    onClick={() => handleRemoveDependency(dep)}
                    className="ml-1 p-0.5 hover:bg-blue-500/20 rounded"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {totalDeps === 0 && (
        <p className="text-sm text-muted-foreground text-center py-2">
          No dependencies
        </p>
      )}

      {/* Add dependency button */}
      {canEdit && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="w-full">
              <Plus className="h-4 w-4 mr-2" />
              Add Dependency
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Dependency</DialogTitle>
              <DialogDescription>
                Link this item to another task to define relationships.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Relationship</label>
                <Select
                  value={selectedType}
                  onValueChange={(v) => setSelectedType(v as DependencyType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="blocks">
                      This item blocks...
                    </SelectItem>
                    <SelectItem value="blocked_by">
                      This item is blocked by...
                    </SelectItem>
                    <SelectItem value="relates_to">
                      This item relates to...
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Select Item</label>
                <Select
                  value={selectedItemId}
                  onValueChange={setSelectedItemId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an item..." />
                  </SelectTrigger>
                  <SelectContent>
                    <ScrollArea className="max-h-[200px]">
                      {availableItems.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                      {availableItems.length === 0 && (
                        <div className="p-2 text-sm text-muted-foreground text-center">
                          No items available
                        </div>
                      )}
                    </ScrollArea>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleAddDependency}
                  disabled={!selectedItemId || isAdding}
                >
                  {isAdding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Add"
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}




