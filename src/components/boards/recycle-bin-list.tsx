"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { permanentlyDeleteBoard, restoreBoardAction } from "@/lib/actions/boards";
import { permanentlyDeleteItem, restoreItem } from "@/lib/actions/items";
import { useToast } from "@/lib/hooks/use-toast";
import { formatRelativeTime } from "@/lib/utils/dates";
import type { Board } from "@/types/database.types";

export type DeletedItemRow = {
  id: string;
  name: string;
  deleted_at: string | null;
  board_id: string;
  board_name: string;
};

interface RecycleBinListProps {
  boards: Board[];
  items?: DeletedItemRow[];
  canPurge: boolean;
}

export function RecycleBinList({ boards, items = [], canPurge }: RecycleBinListProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const handleRestore = async (board: Board) => {
    setPendingId(board.id);
    const result = await restoreBoardAction(board.id);
    setPendingId(null);
    if (!result.success) {
      toast({ title: "Could not restore board", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Board restored" });
    router.refresh();
  };

  const handlePurge = async (board: Board) => {
    if (!confirm(`Permanently delete “${board.name}”? This cannot be undone.`)) return;
    setPendingId(board.id);
    const result = await permanentlyDeleteBoard(board.id);
    setPendingId(null);
    if (!result.success) {
      toast({ title: "Could not delete board", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Board permanently deleted" });
    router.refresh();
  };

  const handleRestoreItem = async (item: DeletedItemRow) => {
    setPendingId(item.id);
    const result = await restoreItem(item.id);
    setPendingId(null);
    if (!result.success) {
      toast({ title: "Could not restore item", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Item restored" });
    router.refresh();
  };

  const handlePurgeItem = async (item: DeletedItemRow) => {
    if (!confirm(`Permanently delete “${item.name}”? This cannot be undone.`)) return;
    setPendingId(item.id);
    const result = await permanentlyDeleteItem(item.id);
    setPendingId(null);
    if (!result.success) {
      toast({ title: "Could not delete item", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Item permanently deleted" });
    router.refresh();
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {items.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Items</h2>
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-md border bg-card px-4 py-2.5"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{item.name}</p>
                <p className="text-sm text-muted-foreground">
                  {item.board_name}
                  {item.deleted_at ? ` · ${formatRelativeTime(item.deleted_at)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pendingId === item.id}
                  onClick={() => handleRestoreItem(item)}
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Restore
                </Button>
                {canPurge && (
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={pendingId === item.id}
                    onClick={() => handlePurgeItem(item)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete forever
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {boards.length > 0 && <h2 className="text-sm font-medium text-muted-foreground">Boards</h2>}
      {boards.map((board) => (
        <div
          key={board.id}
          className="flex items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3"
        >
          <div className="min-w-0">
            <p className="font-medium truncate">{board.name}</p>
            <p className="text-sm text-muted-foreground">
              Deleted {board.deleted_at ? formatRelativeTime(board.deleted_at) : "recently"}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              disabled={pendingId === board.id}
              onClick={() => handleRestore(board)}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Restore
            </Button>
            {canPurge && (
              <Button
                size="sm"
                variant="destructive"
                disabled={pendingId === board.id}
                onClick={() => handlePurge(board)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete forever
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
