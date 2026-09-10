"use client";

import { Plus, Search, User, Layers } from "lucide-react";
import { FilterBuilder } from "@/components/views/filter-builder";
import { SortBuilder } from "@/components/views/sort-builder";
import { ColumnVisibility } from "@/components/views/column-visibility";
import { ColorRules } from "@/components/views/color-rules";
import { ViewSelector } from "@/components/views/view-selector";
import { useBoardView } from "./board-view-context";
import { BoardCsvMenu } from "./board-csv-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUser } from "@/providers/supabase-provider";
import { canGroupByColumn } from "@/lib/views/group-by";
import { cn } from "@/lib/utils/cn";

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
    requestAddItem,
  } = useBoardView();
  const { user } = useUser();
  const groupable = columns.filter(canGroupByColumn);

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b bg-card px-3 py-1.5 sm:px-4">
      <Button variant="ghost" size="sm" className="h-8 gap-1.5" onClick={requestAddItem}>
        <Plus className="h-4 w-4" />
        New item
      </Button>

      <div className="relative">
        <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={config.search ?? ""}
          onChange={(event) => setConfig({ ...config, search: event.target.value })}
          placeholder="Search"
          className="h-8 w-40 rounded-[var(--work-radius)] border-0 bg-muted/40 pl-7 text-sm focus-visible:ring-0"
        />
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-8 gap-1.5", config.personFilter && "text-foreground")}
          >
            <User className="h-4 w-4" />
            Person
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-2" align="start">
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
              !config.personFilter && "bg-muted"
            )}
            onClick={() => setConfig({ ...config, personFilter: null })}
          >
            Anyone
          </button>
          {user && (
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                config.personFilter === user.id && "bg-muted"
              )}
              onClick={() => setConfig({ ...config, personFilter: user.id })}
            >
              Me
            </button>
          )}
          {members.map((member) => (
            <button
              key={member.id}
              type="button"
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted",
                config.personFilter === member.id && "bg-muted"
              )}
              onClick={() => setConfig({ ...config, personFilter: member.id })}
            >
              <Avatar className="h-5 w-5">
                <AvatarImage src={member.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {member.full_name?.slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{member.full_name || "Unknown"}</span>
            </button>
          ))}
        </PopoverContent>
      </Popover>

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
      <ColorRules
        columns={columns}
        rules={config.colorRules ?? []}
        onChange={(colorRules) => setConfig({ ...config, colorRules })}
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

      <Select
        value={config.groupByColumnId || "groups"}
        onValueChange={(value) =>
          setConfig({ ...config, groupByColumnId: value === "groups" ? null : value })
        }
      >
        <SelectTrigger className="h-8 w-[140px] border-0 bg-transparent shadow-none">
          <Layers className="mr-1 h-4 w-4" />
          <SelectValue placeholder="Group by" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="groups">Group by</SelectItem>
          {groupable.map((column) => (
            <SelectItem key={column.id} value={column.id}>
              {column.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <div className="ml-auto">
        <BoardCsvMenu />
      </div>
    </div>
  );
}
