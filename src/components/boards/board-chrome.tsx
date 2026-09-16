"use client";

import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";
import { BoardViewProvider } from "./board-view-context";
import { BoardViewToolbar } from "./board-view-toolbar";
import { BoardTitleBar } from "./board-title-bar";
import { BoardViewTabs } from "./board-view-tabs";
import type { BoardDisplay } from "@/lib/views/config";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, BoardGroup, BoardView, Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardChromeProps {
  workspaceId: string;
  boardId: string;
  workspaceName: string;
  boardName: string;
  boardColor?: string | null;
  boardIcon?: string | null;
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
  boardColor,
  boardIcon,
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
      <Header breadcrumbs={breadcrumbs} className="hidden lg:flex" />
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
        <BoardTitleBar
          workspaceId={workspaceId}
          boardId={boardId}
          boardName={boardName}
          boardColor={boardColor}
          boardIcon={boardIcon}
        />
        <BoardViewTabs />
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
            className="hidden lg:flex"
          />
          <div className="flex-1" />
        </div>
      }
    >
      <BoardChromeInner {...props} />
    </Suspense>
  );
}
