"use client";

import { LayoutGrid } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { CreateBoardDialog } from "./create-board-dialog";
import type { BoardFolder } from "@/types/database.types";

interface BoardsEmptyStateProps {
  canCreate: boolean;
  workspaceId: string;
  folders?: BoardFolder[];
}

/**
 * Client-side empty state for boards page
 * Handles the icon rendering and dialog trigger on the client
 */
export function BoardsEmptyState({ canCreate, workspaceId, folders = [] }: BoardsEmptyStateProps) {
  return (
    <div className="flex flex-col items-center">
      <EmptyState
        icon={<LayoutGrid />}
        title="No boards yet"
        description="Create your first board to start organizing your projects and tasks."
        learnHref="/learn/boards.table"
      />
      {canCreate && (
        <div className="mt-6">
          <CreateBoardDialog workspaceId={workspaceId} folders={folders} />
        </div>
      )}
    </div>
  );
}




