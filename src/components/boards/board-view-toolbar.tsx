"use client";

import { FilterBuilder } from "@/components/views/filter-builder";
import { SortBuilder } from "@/components/views/sort-builder";
import { ColumnVisibility } from "@/components/views/column-visibility";
import { ViewSelector } from "@/components/views/view-selector";
import { useBoardView } from "./board-view-context";
import { BoardCsvMenu } from "./board-csv-dialog";

export function BoardViewToolbar({ showColumns = true }: { showColumns?: boolean }) {
  const {
    boardId,
    columns,
    members,
    views,
    currentView,
    config,
    setConfig,
    setCurrentView,
    refreshViews,
  } = useBoardView();

  return (
    <div className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2 sm:px-4">
      <ViewSelector
        views={views}
        currentView={currentView}
        currentConfig={config}
        onViewChange={setCurrentView}
        onViewSaved={refreshViews}
        boardId={boardId}
      />
      <FilterBuilder
        columns={columns}
        members={members}
        filters={config.filters}
        onChange={(filters) => setConfig({ ...config, filters })}
      />
      <SortBuilder
        columns={columns}
        sorts={config.sorts}
        onChange={(sorts) => setConfig({ ...config, sorts })}
      />
      {showColumns && (
        <ColumnVisibility
          columns={columns}
          hiddenColumns={config.hiddenColumns}
          columnOrder={config.columnOrder}
          onHiddenChange={(hiddenColumns) => setConfig({ ...config, hiddenColumns })}
          onOrderChange={(columnOrder) => setConfig({ ...config, columnOrder })}
        />
      )}
      <div className="ml-auto">
        <BoardCsvMenu />
      </div>
    </div>
  );
}
