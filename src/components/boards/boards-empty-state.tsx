"use client";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { CreateBoardDialog } from "./create-board-dialog";
import { workspacePath } from "@/lib/nav";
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
        description="Create your first board — the same job as a monday.com board — or import from Monday."
        learnHref="/learn/boards.table"
      />
      {canCreate && (
        <div className="mt-6 flex items-center gap-2">
          <CreateBoardDialog workspaceId={workspaceId} folders={folders} />
          <Button asChild variant="outline">
            <Link href={workspacePath(workspaceId, "import")}>Import from Monday</Link>
          </Button>
        </div>
      )}
    </div>
  );
}




