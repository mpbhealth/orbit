"use client";

import { Suspense } from "react";
import { Header } from "@/components/layout/header";
import { BoardViewProvider } from "./board-view-context";
import { BoardViewToolbar } from "./board-view-toolbar";
import type { BoardDisplay } from "@/lib/db/views";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, BoardView, Profile } from "@/types/database.types";

interface BoardChromeProps {
  workspaceId: string;
  boardId: string;
  workspaceName: string;
  boardName: string;
  display: BoardDisplay;
  columns: BoardColumn[];
  items: ItemWithCells[];
  views: BoardView[];
  members?: Profile[];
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
  members,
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
      <Header
        breadcrumbs={breadcrumbs}
        boardId={boardId}
        workspaceId={workspaceId}
      />
      <BoardViewProvider
        boardId={boardId}
        workspaceId={workspaceId}
        display={display}
        columns={columns}
        items={items}
        views={views}
        members={members}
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
