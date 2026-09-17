"use client";

import { useState } from "react";
import { ChevronDown, Layers, Plus, Search, Ticket, User } from "lucide-react";
import { FilterBuilder } from "@/components/views/filter-builder";
import { SortBuilder } from "@/components/views/sort-builder";
import { ColumnVisibility } from "@/components/views/column-visibility";
import { ColorRules } from "@/components/views/color-rules";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/providers/supabase-provider";
import { canGroupByColumn } from "@/lib/views/group-by";
import { cn } from "@/lib/utils/cn";
import { createGroup } from "@/lib/actions/boards";
import { createItem } from "@/lib/actions/items";
import { canEditItems } from "@/lib/utils/permissions";
import { toast } from "@/lib/hooks/use-toast";
import { useRouter } from "next/navigation";

export function BoardViewToolbar({ showColumns = true }: { showColumns?: boolean }) {
  const {
    boardId,
    columns,
    groups,
    members,
    config,
    setConfig,
    requestAddItem,
    workspaceRole,
    opensSupportTicket,
  } = useBoardView();
  const { user } = useUser();
  const router = useRouter();
  const groupable = columns.filter(canGroupByColumn);
  const [addingItem, setAddingItem] = useState(false);
  const canEdit = canEditItems(workspaceRole);

  const addItem = async () => {
    if (!canEdit) {
      toast({ title: "You don't have permission to add items" });
      return;
    }
    setAddingItem(true);
    try {
      let groupId = groups[0]?.id;
      if (!groupId) {
        const groupResult = await createGroup(boardId, "New Group", groups.length);
        if (!groupResult.success || !groupResult.data?.id) {
          toast({
            title: groupResult.error || "Could not add a group",
            variant: "destructive",
          });
          return;
        }
        groupId = groupResult.data.id;
      }

      const formData = new FormData();
      formData.set("boardId", boardId);
      formData.set("groupId", groupId);
      formData.set("name", opensSupportTicket ? "New ticket" : "New item");
      const result = await createItem(formData);
      if (!result.success) {
        toast({
          title: result.error || "Could not add item",
          variant: "destructive",
        });
        return;
      }
      if (opensSupportTicket) {
        toast({
          title: "Ticket draft added",
          description: "Fill the request fields, then assign a person to open the ARYX Support ticket.",
        });
      }
      requestAddItem();
      router.refresh();
    } finally {
      setAddingItem(false);
    }
  };

  const addGroup = async () => {
    const result = await createGroup(boardId, "New Group", groups.length);
    if (!result.success) {
      toast({ title: result.error || "Could not add group", variant: "destructive" });
      return;
    }
    router.refresh();
  };

  return (
    <div className="flex items-center gap-1.5 border-b bg-card px-3 py-1.5 sm:px-4">
      <div className="inline-flex shrink-0 overflow-hidden rounded-md">
        <Button
          type="button"
          size="sm"
          className="h-8 gap-1.5 rounded-r-none"
          onClick={() => void addItem()}
          disabled={addingItem}
          title={
            opensSupportTicket
              ? "Add a software request. Assign a person to open the ARYX Support ticket."
              : undefined
          }
        >
          {opensSupportTicket ? <Ticket className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {opensSupportTicket ? "New ticket" : "New item"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              className="h-8 w-8 rounded-l-none border-l border-primary-foreground/20 px-0"
              aria-label="More new actions"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => void addItem()}>
              {opensSupportTicket ? "New ticket" : "New item"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void addGroup()}>New group</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {opensSupportTicket && (
        <p className="hidden min-w-0 truncate text-xs text-muted-foreground lg:block">
          Assign Person to open the ARYX Support ticket
        </p>
      )}

      <div className="relative min-w-0 max-w-[10rem] flex-1 sm:max-w-none sm:flex-none">
        <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={config.search ?? ""}
          onChange={(event) => setConfig({ ...config, search: event.target.value })}
          placeholder="Search"
          className="h-8 w-full sm:w-40 rounded-[var(--work-radius)] border-0 bg-muted/40 pl-7 text-sm focus-visible:ring-0"
        />
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-hide">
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

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8">
            More
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <div className="px-1 py-1">
            <ColorRules
              columns={columns}
              rules={config.colorRules ?? []}
              onChange={(colorRules) => setConfig({ ...config, colorRules })}
            />
          </div>
          <div className="px-1 py-1">
            <BoardCsvMenu />
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
    </div>
  );
}
