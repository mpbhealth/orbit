import { notFound } from "next/navigation";
import { getBoardWithGroups } from "@/lib/db/boards";
import { getBoardItems } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { CalendarView } from "@/components/calendar/calendar-view";

interface CalendarPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function CalendarPage({ params }: CalendarPageProps) {
  const { workspaceId, boardId } = await params;

  const [workspace, board, items] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithGroups(boardId),
    getBoardItems(boardId),
  ]);

  if (!workspace || !board) {
    notFound();
  }

  // Filter items with due dates
  const itemsWithDates = items.filter((item) => item.due_date);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Boards", href: `/workspaces/${workspaceId}/boards` },
          { label: board.name, href: `/workspaces/${workspaceId}/boards/${boardId}` },
          { label: "Calendar" },
        ]}
        boardId={boardId}
        workspaceId={workspaceId}
      />

      <div className="flex-1 overflow-hidden p-6">
        <CalendarView items={itemsWithDates} boardId={boardId} />
      </div>
    </div>
  );
}

