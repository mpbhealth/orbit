"use client";

import { useState } from "react";
import {
  MoreHorizontal,
  Trash2,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  ListTree,
  Clock,
  AlertCircle,
} from "lucide-react";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { InlineCell } from "./inline-cell";
import { updateItem, deleteItem } from "@/lib/actions/items";
import { useBoardView } from "@/components/boards/board-view-context";
import { rowColorForItem } from "@/lib/views/apply";
import { BOARD_ROW_HEIGHT, groupRailStyle } from "@/lib/views/board-density";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile } from "@/types/database.types";

interface TableRowProps {
  item: ItemWithCells;
  columns: BoardColumn[];
  members: Profile[];
  canEdit: boolean;
  onItemClick?: (itemId: string) => void;
  isSubitem?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onAddSubitem?: () => void;
  onConvertToItem?: () => void;
  hasSubitems?: boolean;
  isSelected?: boolean;
  onSelectionChange?: (itemId: string) => void;
  itemWidth?: number;
  columnWidths?: Record<string, number>;
  groupColor?: string | null;
  workspaceId?: string;
  pinOffsets?: Record<string, number>;
}

export function TableRow({
  item,
  columns,
  members,
  canEdit,
  onItemClick,
  isSubitem = false,
  isExpanded = false,
  onToggleExpand,
  onAddSubitem,
  onConvertToItem,
  hasSubitems = false,
  isSelected = false,
  onSelectionChange,
  itemWidth = 360,
  columnWidths,
  groupColor,
  workspaceId,
  pinOffsets,
}: TableRowProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [name, setName] = useState(item.name);
  const [isDeleting, setIsDeleting] = useState(false);
  const { config, canEditColumn } = useBoardView();
  const rowColor = rowColorForItem(item, columns, config.colorRules);

  const subitemCount = item.subitemCount || 0;
  const showExpandToggle = !isSubitem && Boolean(onToggleExpand);

  const handleNameSave = async () => {
    if (name.trim() !== item.name) {
      await updateItem(item.id, { name: name.trim() });
    }
    setIsEditingName(false);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    await deleteItem(item.id);
  };

  return (
    <div
      className={cn(
        "flex items-stretch group border-t transition-colors hover:bg-[hsl(var(--board-row-hover))]",
        isDeleting && "opacity-50 pointer-events-none",
        isSubitem && "bg-muted/10",
        isSelected && "bg-[hsl(var(--board-row-selected))]"
      )}
      style={{
        minHeight: BOARD_ROW_HEIGHT,
        ...groupRailStyle(groupColor),
        ...(rowColor ? { backgroundColor: `${rowColor}22` } : {}),
      }}
    >
      {/* Row actions / expand toggle / checkbox */}
      <div className="w-12 shrink-0 flex items-center justify-center gap-0.5 sticky left-0 z-10 bg-card">
        {showExpandToggle ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse subitems" : "Expand subitems"}
            onClick={onToggleExpand}
          >
            {isExpanded || hasSubitems || subitemCount > 0 ? (
              isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/50" />
            )}
          </Button>
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity",
                  isSubitem && "ml-1"
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => onItemClick?.(item.id)}>
                <ExternalLink className="mr-2 h-4 w-4" />
                Open
              </DropdownMenuItem>
              {canEdit && onConvertToItem && (
                <DropdownMenuItem onClick={onConvertToItem}>
                  <ListTree className="mr-2 h-4 w-4" />
                  Convert to item
                </DropdownMenuItem>
              )}
              {canEdit && (
                <DropdownMenuItem
                  onClick={handleDelete}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {onSelectionChange && !isSubitem && (
          <Checkbox
            checked={isSelected}
            onCheckedChange={() => onSelectionChange(item.id)}
            className={cn(
              "h-3.5 w-3.5",
              !isSelected && "opacity-0 group-hover:opacity-100"
            )}
            aria-label={`Select ${item.name}`}
          />
        )}
      </div>

      {/* Item name */}
      <div
        data-tour="item-drawer-trigger"
        data-testid="open-item"
        className={cn(
          "shrink-0 px-4 py-2 border-r cursor-pointer flex items-center gap-2 sticky left-12 z-10 bg-card",
          isSubitem && "pl-8"
        )}
        style={{ width: itemWidth }}
        onClick={() => onItemClick?.(item.id)}
        onDoubleClick={(event) => {
          if (!canEdit) return;
          event.stopPropagation();
          setIsEditingName(true);
        }}
      >
        <LearnSpot id="boards.open-item" className="flex min-w-0 flex-1 items-center gap-2">
        {isEditingName && canEdit ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleNameSave}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleNameSave();
              if (e.key === "Escape") {
                setName(item.name);
                setIsEditingName(false);
              }
            }}
            autoFocus
            className="h-7 px-2 flex-1"
          />
        ) : (
          <>
            <span
              className={cn(
                "text-sm flex-1 truncate",
                canEdit && "hover:text-primary cursor-text"
              )}
            >
              {item.name}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {!isSubitem && (
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    aria-label="Open item"
                    onClick={(event) => {
                      event.stopPropagation();
                      onItemClick?.(item.id);
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                  {showExpandToggle && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      aria-label={isExpanded ? "Collapse subitems" : "Expand subitems"}
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleExpand?.();
                      }}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </div>
              )}
              {!isSubitem && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 group-hover:opacity-100"
                      onClick={(event) => event.stopPropagation()}
                      aria-label="Item actions"
                    >
                      <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" onClick={(event) => event.stopPropagation()}>
                    <DropdownMenuItem onClick={() => onItemClick?.(item.id)}>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open
                    </DropdownMenuItem>
                    {canEdit && onAddSubitem && (
                      <DropdownMenuItem onClick={onAddSubitem}>
                        <ListTree className="mr-2 h-4 w-4" />
                        Add subitem
                      </DropdownMenuItem>
                    )}
                    {canEdit && (
                      <DropdownMenuItem onClick={handleDelete} className="text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {subitemCount > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11px] font-medium text-foreground">
                      {subitemCount}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {subitemCount} subitem{subitemCount > 1 ? "s" : ""}
                  </TooltipContent>
                </Tooltip>
              )}

              {/* Blocked indicator */}
              {item.isBlocked && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <AlertCircle className="h-3.5 w-3.5 text-amber-500" />
                  </TooltipTrigger>
                  <TooltipContent>Blocked by dependencies</TooltipContent>
                </Tooltip>
              )}

              {/* Time logged indicator */}
              {item.totalTimeMinutes && item.totalTimeMinutes > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-0.5 text-[10px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {item.totalTimeMinutes < 60
                        ? `${item.totalTimeMinutes}m`
                        : `${Math.floor(item.totalTimeMinutes / 60)}h`}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {item.totalTimeMinutes} minutes logged
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </>
        )}
        </LearnSpot>
      </div>

      {/* Cell values */}
      {columns.map((column) => (
        <InlineCell
          key={column.id}
          item={item}
          column={column}
          members={members}
          canEdit={canEdit && canEditColumn(column.id)}
          width={columnWidths?.[column.id]}
          workspaceId={workspaceId}
          stickyLeft={pinOffsets?.[column.id]}
          columns={columns}
        />
      ))}

      {/* Placeholder for add column button */}
      {canEdit && <div className="w-12 shrink-0 border-l" />}
    </div>
  );
}

