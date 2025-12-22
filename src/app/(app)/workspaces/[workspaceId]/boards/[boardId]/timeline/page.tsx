import { notFound } from "next/navigation";
import { getBoardWithDetails } from "@/lib/db/boards";
import { getBoardItems } from "@/lib/db/items";
import { getWorkspaceMembers } from "@/lib/db/items";
import { Header } from "@/components/layout/header";
import { TimelineView } from "@/components/timeline/timeline-view";
import { canEditItems } from "@/lib/utils/permissions";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";

interface TimelinePageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function TimelinePage({ params }: TimelinePageProps) {
  const { workspaceId, boardId } = await params;

  const [workspace, board, items, members] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithDetails(boardId),
    getBoardItems(boardId),
    getWorkspaceMembers(workspaceId),
  ]);

  if (!workspace || !board) {
    notFound();
  }

  const canEdit = canEditItems(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: board.name, href: `/workspaces/${workspaceId}/boards/${boardId}` },
          { label: "Timeline" },
        ]}
      />

      <div className="flex-1 overflow-hidden">
        <TimelineView
          board={board}
          items={items}
          members={members}
          canEdit={canEdit}
        />
      </div>
    </div>
  );
}

