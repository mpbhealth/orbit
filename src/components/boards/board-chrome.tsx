"use client";

import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";
import { BoardViewProvider } from "./board-view-context";
import { BoardViewToolbar } from "./board-view-toolbar";
import type { BoardDisplay } from "@/lib/views/config";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, BoardGroup, BoardView, Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardChromeProps {
  workspaceId: string;
  boardId: string;
  workspaceName: string;
  boardName: string;
  display: BoardDisplay;
  columns: BoardColumn[];
  items: ItemWithCells[];
  views: BoardView[];
  groups?: BoardGroup[];
  members?: Profile[];
  workspaceRole?: WorkspaceMembership["role"] | null;
  showColumns?: boolean;
  extraCrumb?: string;
  children: React.ReactNode;
}

function BoardChromeInner({
  workspaceId,
  boardId,
  workspaceName,
  boardName,
  display,
  columns,
  items,
  views,
  groups,
  members,
  workspaceRole,
  showColumns = true,
  extraCrumb,
  children,
}: BoardChromeProps) {
  const breadcrumbs = [
    { label: workspaceName, href: `/workspaces/${workspaceId}/boards` },
    { label: "Boards", href: `/workspaces/${workspaceId}/boards` },
    {
      label: boardName,
      href: extraCrumb ? `/workspaces/${workspaceId}/boards/${boardId}` : undefined,
    },
    ...(extraCrumb ? [{ label: extraCrumb }] : []),
  ];

  return (
    <div className="flex flex-col h-full">
      <ChecklistOnVisit itemId="board" />
      <Header
        breadcrumbs={breadcrumbs}
        boardId={boardId}
        workspaceId={workspaceId}
      />
      <BoardViewProvider
        boardId={boardId}
        workspaceId={workspaceId}
        boardName={boardName}
        display={display}
        columns={columns}
        groups={groups}
        items={items}
        views={views}
        members={members}
        workspaceRole={workspaceRole}
      >
        <BoardViewToolbar showColumns={showColumns} />
        <div className="flex-1 overflow-hidden">{children}</div>
      </BoardViewProvider>
    </div>
  );
}

export function BoardChrome(props: BoardChromeProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col h-full">
          <Header
            breadcrumbs={[
              { label: props.workspaceName, href: `/workspaces/${props.workspaceId}/boards` },
              { label: props.boardName },
            ]}
            boardId={props.boardId}
            workspaceId={props.workspaceId}
          />
          <div className="flex-1" />
        </div>
      }
    >
      <BoardChromeInner {...props} />
    </Suspense>
  );
}
