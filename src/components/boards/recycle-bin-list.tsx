"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { permanentlyDeleteBoard, restoreBoardAction } from "@/lib/actions/boards";
import { useToast } from "@/lib/hooks/use-toast";
import { formatRelativeTime } from "@/lib/utils/dates";
import type { Board } from "@/types/database.types";

interface RecycleBinListProps {
  boards: Board[];
  canPurge: boolean;
}

export function RecycleBinList({ boards, canPurge }: RecycleBinListProps) {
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

  return (
    <div className="space-y-2 max-w-3xl">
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
