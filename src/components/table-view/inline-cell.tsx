"use client";

import { useState, useCallback } from "react";
import { Check, Link as LinkIcon } from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { formulaDisplayForItem } from "@/lib/formulas/item";
import { updateCell } from "@/lib/actions/items";
import { toast } from "@/lib/hooks/use-toast";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells, StatusOption, CellValue } from "@/types/app.types";
import type { BoardColumn, Profile, Json } from "@/types/database.types";
import {
  ConnectCell,
  DocCell,
  EmailCell,
  FileCell,
  FormulaCell,
  HourCell,
  LocationCell,
  LongTextCell,
  MirrorCell,
  PhoneCell,
  RatingCell,
  TimelineCell,
  WeekCell,
} from "./platform-cells";

function contrastText(color?: string): string {
  if (!color || !color.startsWith("#") || color.length < 7) return "#111827";
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 150 ? "#111827" : "#f8fafc";
}

interface InlineCellProps {
  item: ItemWithCells;
  column: BoardColumn;
  members: Profile[];
  canEdit: boolean;
  variant?: "table" | "drawer";
  width?: number;
  workspaceId?: string;
  stickyLeft?: number;
  columns?: BoardColumn[];
}

export function InlineCell({
  item,
  column,
  members,
  canEdit,
  variant = "table",
  width,
  workspaceId,
  stickyLeft,
  columns = [],
}: InlineCellProps) {
  const cellData = item.cells[column.id];
  const value = cellData?.value as CellValue | undefined;
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState<string>("");

  const handleSave = useCallback(
    async (newValue: Json) => {
      const result = await updateCell(item.id, column.id, newValue);
      if (!result.success) {
        toast({
          title: result.error || "Could not save cell",
          variant: "destructive",
        });
        return;
      }
      setIsEditing(false);
    },
    [item.id, column.id]
  );

  const config = column.config as Record<string, unknown>;

  const renderCell = () => {
    switch (column.type) {
      case "text":
        return (
          <TextCell
            value={(value as { value?: string })?.value || ""}
            isEditing={isEditing}
            canEdit={canEdit}
            onEdit={() => {
              setLocalValue((value as { value?: string })?.value || "");
              setIsEditing(true);
            }}
            onSave={(v) => handleSave({ value: v })}
            onCancel={() => setIsEditing(false)}
            localValue={localValue}
            setLocalValue={setLocalValue}
          />
        );

      case "number":
        return (
          <NumberCell
            value={(value as { value?: number })?.value}
            format={(config?.format as string) || "number"}
            isEditing={isEditing}
            canEdit={canEdit}
            onEdit={() => {
              setLocalValue(String((value as { value?: number })?.value || ""));
              setIsEditing(true);
            }}
            onSave={(v) => handleSave({ value: v })}
            onCancel={() => setIsEditing(false)}
            localValue={localValue}
            setLocalValue={setLocalValue}
          />
        );

      case "status":
      case "dropdown":
        return (
          <StatusCell
            value={(value as { optionId?: string })?.optionId}
            options={(config?.options as StatusOption[]) || []}
            canEdit={canEdit}
            onSave={(optionId) => handleSave({ optionId })}
          />
        );

      case "long_text":
        return (
          <LongTextCell
            value={(value as { value?: string })?.value || ""}
            canEdit={canEdit}
            maxLength={typeof config?.maxLength === "number" ? config.maxLength : 4000}
            onSave={(v) => handleSave({ value: v })}
          />
        );

      case "email":
        return (
          <EmailCell
            value={(value as { value?: string })?.value || ""}
            isEditing={isEditing}
            canEdit={canEdit}
            onEdit={() => {
              setLocalValue((value as { value?: string })?.value || "");
              setIsEditing(true);
            }}
            onSave={(v) => handleSave({ value: v })}
            onCancel={() => setIsEditing(false)}
            localValue={localValue}
            setLocalValue={setLocalValue}
          />
        );

      case "phone":
        return (
          <PhoneCell
            value={(value as { value?: string })?.value || ""}
            isEditing={isEditing}
            canEdit={canEdit}
            onEdit={() => {
              setLocalValue((value as { value?: string })?.value || "");
              setIsEditing(true);
            }}
            onSave={(v) => handleSave({ value: v })}
            onCancel={() => setIsEditing(false)}
            localValue={localValue}
            setLocalValue={setLocalValue}
          />
        );

      case "rating":
        return (
          <RatingCell
            value={(value as { value?: number })?.value}
            max={typeof config?.max === "number" ? config.max : 5}
            canEdit={canEdit}
            onSave={(v) => handleSave(v == null ? {} : { value: v })}
          />
        );

      case "timeline":
        return (
          <TimelineCell
            start={(value as { start?: string })?.start}
            end={(value as { end?: string })?.end}
            canEdit={canEdit}
            onSave={(v) => handleSave(v)}
          />
        );

      case "file":
        return (
          <FileCell
            files={(value as { files?: Array<{ name: string; url: string }> })?.files || []}
            canEdit={canEdit}
            itemId={item.id}
            workspaceId={workspaceId}
            onSave={(files) => handleSave({ files })}
          />
        );

      case "hour":
        return (
          <HourCell
            value={(value as { value?: string })?.value}
            canEdit={canEdit}
            onSave={(v) => handleSave({ value: v })}
          />
        );

      case "week":
        return (
          <WeekCell
            value={(value as { value?: string })?.value}
            canEdit={canEdit}
            onSave={(v) => handleSave({ value: v })}
          />
        );

      case "location":
        return (
          <LocationCell
            text={(value as { text?: string })?.text}
            lat={(value as { lat?: number })?.lat}
            lng={(value as { lng?: number })?.lng}
            canEdit={canEdit}
            onSave={(next) => handleSave(next)}
          />
        );

      case "formula":
        return (
          <FormulaCell
            value={
              columns.length
                ? formulaDisplayForItem(item, column, columns)
                : (value as { value?: string })?.value
            }
          />
        );

      case "connect":
        return (
          <ConnectCell
            boardId={(value as { boardId?: string })?.boardId}
            itemId={(value as { itemId?: string })?.itemId}
            name={(value as { name?: string })?.name}
            workspaceId={workspaceId}
            currentBoardId={item.board_id}
            canEdit={canEdit}
            onSave={(next) => handleSave(next)}
          />
        );

      case "mirror":
        return <MirrorCell value={(value as { value?: string })?.value} />;

      case "doc":
        return (
          <DocCell
            docId={(value as { docId?: string })?.docId}
            title={(value as { title?: string })?.title}
            workspaceId={workspaceId}
            canEdit={canEdit}
            onSave={(next) => handleSave(next)}
          />
        );

      case "date":
        return (
          <DateCell
            value={(value as { value?: string })?.value}
            canEdit={canEdit}
            onSave={(v) => handleSave({ value: v })}
          />
        );

      case "person":
        return (
          <PersonCell
            value={(value as { userId?: string })?.userId}
            members={members}
            itemAssignee={item.assignee}
            canEdit={canEdit}
            onSave={(userId) => handleSave({ userId })}
          />
        );

      case "checkbox":
        return (
          <CheckboxCell
            value={(value as { checked?: boolean })?.checked || false}
            canEdit={canEdit}
            onSave={(checked) => handleSave({ checked })}
          />
        );

      case "tags":
        return (
          <TagsCell
            value={(value as { optionIds?: string[] })?.optionIds || []}
            options={(config?.options as StatusOption[]) || []}
            canEdit={canEdit}
            onSave={(optionIds) => handleSave({ optionIds })}
          />
        );

      case "link":
        return (
          <LinkCell
            value={value as { url?: string; text?: string }}
            isEditing={isEditing}
            canEdit={canEdit}
            onEdit={() => {
              setLocalValue((value as { url?: string })?.url || "");
              setIsEditing(true);
            }}
            onSave={(v) => handleSave(v)}
            onCancel={() => setIsEditing(false)}
            localValue={localValue}
            setLocalValue={setLocalValue}
          />
        );

      default:
        return <span className="text-muted-foreground text-xs" />;
    }
  };

  const bleed = column.type === "status" || column.type === "dropdown";

  return (
    <div
      className={cn(
        "inline-edit-cell h-full min-h-[40px]",
        variant === "drawer" ? "w-full" : "shrink-0 border-r",
        variant !== "drawer" && (bleed ? "p-0" : "px-3 py-2"),
        stickyLeft != null && "sticky z-10 bg-card"
      )}
      style={
        variant === "drawer"
          ? undefined
          : {
              width: width ?? 200,
              ...(stickyLeft != null ? { left: stickyLeft } : {}),
            }
      }
    >
      {renderCell()}
    </div>
  );
}

// Text Cell
function TextCell({
  value,
  isEditing,
  canEdit,
  onEdit,
  onSave,
  onCancel,
  localValue,
  setLocalValue,
}: {
  value: string;
  isEditing: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onSave: (v: string) => void;
  onCancel: () => void;
  localValue: string;
  setLocalValue: (v: string) => void;
}) {
  if (isEditing && canEdit) {
    return (
      <Input
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={() => onSave(localValue)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSave(localValue);
          if (e.key === "Escape") onCancel();
        }}
        autoFocus
        className="h-7 text-sm"
      />
    );
  }

  return (
    <span
      onClick={canEdit ? onEdit : undefined}
      className={cn(
        "text-sm truncate block",
        canEdit && "cursor-text hover:bg-muted/50 rounded px-1 -mx-1",
        !value && "text-muted-foreground"
      )}
    >
        {value || ""}
      </span>
  );
}

// Number Cell
function NumberCell({
  value,
  format,
  isEditing,
  canEdit,
  onEdit,
  onSave,
  onCancel,
  localValue,
  setLocalValue,
}: {
  value: number | undefined;
  format: string;
  isEditing: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onSave: (v: number) => void;
  onCancel: () => void;
  localValue: string;
  setLocalValue: (v: string) => void;
}) {
  const displayValue =
    value !== undefined
      ? format === "currency"
        ? `$${value.toLocaleString()}`
        : format === "percent"
        ? `${value}%`
        : value.toLocaleString()
      : "";

  if (isEditing && canEdit) {
    return (
      <Input
        type="number"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={() => onSave(parseFloat(localValue) || 0)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSave(parseFloat(localValue) || 0);
          if (e.key === "Escape") onCancel();
        }}
        autoFocus
        className="h-7 text-sm"
      />
    );
  }

  return (
    <span
      onClick={canEdit ? onEdit : undefined}
      className={cn(
        "text-sm truncate block",
        canEdit && "cursor-text hover:bg-muted/50 rounded px-1 -mx-1",
        value === undefined && "text-muted-foreground"
      )}
    >
      {displayValue}
    </span>
  );
}

// Status Cell
function StatusCell({
  value,
  options,
  canEdit,
  onSave,
}: {
  value: string | undefined;
  options: StatusOption[];
  canEdit: boolean;
  onSave: (v: string) => void;
}) {
  const selectedOption = options.find((o) => o.id === value);

  const fill = selectedOption?.color;
  const label = selectedOption?.label ?? "";

  if (!canEdit) {
    return (
      <div
        className="flex h-full min-h-[40px] w-full items-center justify-center text-xs font-medium"
        style={fill ? { backgroundColor: fill, color: contrastText(fill) } : undefined}
      >
        {label}
      </div>
    );
  }

  return (
    <Select value={value || ""} onValueChange={onSave}>
      <SelectTrigger className="h-full min-h-[40px] w-full rounded-none border-0 bg-transparent px-0 py-0 shadow-none focus:ring-0 [&>svg]:hidden">
        <SelectValue placeholder="">
          <div
            className="flex h-full min-h-[40px] w-full items-center justify-center text-xs font-medium"
            style={fill ? { backgroundColor: fill, color: contrastText(fill) } : undefined}
          >
            {label}
          </div>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.filter((option) => option.id).map((option) => (
          <SelectItem key={option.id} value={option.id}>
            <span
              className="inline-flex min-w-[6rem] justify-center px-2 py-0.5 text-xs font-medium"
              style={{ backgroundColor: option.color, color: contrastText(option.color) }}
            >
              {option.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Date Cell
function DateCell({
  value,
  canEdit,
  onSave,
}: {
  value: string | undefined;
  canEdit: boolean;
  onSave: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const displayValue = value ? format(new Date(value), "MMM d, yyyy") : "";

  if (!canEdit) {
    return (
      <span className={cn("text-sm", !value && "text-muted-foreground")}>
        {displayValue}
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 px-0 text-sm justify-start font-normal",
            !value && "text-muted-foreground"
          )}
        >
          {displayValue || "\u00a0"}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-3" align="start">
        <Input
          type="date"
          value={value || ""}
          onChange={(e) => {
            onSave(e.target.value);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

// Person Cell
function PersonCell({
  value,
  members,
  itemAssignee,
  canEdit,
  onSave,
}: {
  value: string | undefined;
  members: Profile[];
  itemAssignee?: Profile | null;
  canEdit: boolean;
  onSave: (v: string | null) => void;
}) {
  const person = members.find((m) => m.id === value) || itemAssignee;

  if (!canEdit) {
    return person ? (
      <Avatar className="h-6 w-6">
        <AvatarImage src={person.avatar_url || undefined} />
        <AvatarFallback className="text-xs">
          {person.full_name?.slice(0, 2).toUpperCase() || "?"}
        </AvatarFallback>
      </Avatar>
    ) : null;
  }

  return (
    <Select value={value || ""} onValueChange={(v) => onSave(v || null)}>
      <SelectTrigger className="h-7 text-xs border-0 bg-transparent p-0 focus:ring-0">
        <SelectValue placeholder="">
          {person ? (
            <Avatar className="h-5 w-5">
              <AvatarImage src={person.avatar_url || undefined} />
              <AvatarFallback className="text-[10px]">
                {person.full_name?.slice(0, 2).toUpperCase() || "?"}
              </AvatarFallback>
            </Avatar>
          ) : (
            <span className="inline-block h-5 w-5" />
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {members.map((member) => (
          <SelectItem key={member.id} value={member.id}>
            <div className="flex items-center gap-2">
              <Avatar className="h-5 w-5">
                <AvatarImage src={member.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {member.full_name?.slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
              <span>{member.full_name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// Checkbox Cell
function CheckboxCell({
  value,
  canEdit,
  onSave,
}: {
  value: boolean;
  canEdit: boolean;
  onSave: (v: boolean) => void;
}) {
  return (
    <Checkbox
      checked={value}
      onCheckedChange={(checked) => canEdit && onSave(checked as boolean)}
      disabled={!canEdit}
    />
  );
}

// Tags Cell
function TagsCell({
  value,
  options,
  canEdit,
  onSave,
}: {
  value: string[];
  options: StatusOption[];
  canEdit: boolean;
  onSave: (v: string[]) => void;
}) {
  const selectedOptions = options.filter((o) => value.includes(o.id));

  const toggleTag = (optionId: string) => {
    if (value.includes(optionId)) {
      onSave(value.filter((id) => id !== optionId));
    } else {
      onSave([...value, optionId]);
    }
  };

  if (!canEdit) {
    return (
      <div className="flex flex-wrap gap-1">
        {selectedOptions.map((option) => (
          <Badge
            key={option.id}
            style={{
              backgroundColor: `${option.color}20`,
              color: option.color,
            }}
            className="text-xs"
          >
            {option.label}
          </Badge>
        ))}
        {selectedOptions.length === 0 && (
          <span className="text-muted-foreground text-xs">-</span>
        )}
      </div>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 px-1">
          <div className="flex flex-wrap gap-1">
            {selectedOptions.length > 0 ? (
              selectedOptions.map((option) => (
                <Badge
                  key={option.id}
                  style={{
                    backgroundColor: `${option.color}20`,
                    color: option.color,
                  }}
                  className="text-xs"
                >
                  {option.label}
                </Badge>
              ))
            ) : (
              <span className="text-muted-foreground text-xs">-</span>
            )}
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="start">
        <div className="space-y-1">
          {options.map((option) => (
            <button
              key={option.id}
              onClick={() => toggleTag(option.id)}
              className="flex items-center justify-between w-full px-2 py-1.5 rounded hover:bg-muted"
            >
              <Badge
                style={{
                  backgroundColor: `${option.color}20`,
                  color: option.color,
                }}
                className="text-xs"
              >
                {option.label}
              </Badge>
              {value.includes(option.id) && (
                <Check className="h-4 w-4 text-primary" />
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Link Cell
function LinkCell({
  value,
  isEditing,
  canEdit,
  onEdit,
  onSave,
  onCancel,
  localValue,
  setLocalValue,
}: {
  value: { url?: string; text?: string } | undefined;
  isEditing: boolean;
  canEdit: boolean;
  onEdit: () => void;
  onSave: (v: { url: string; text?: string }) => void;
  onCancel: () => void;
  localValue: string;
  setLocalValue: (v: string) => void;
}) {
  if (isEditing && canEdit) {
    return (
      <Input
        type="url"
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={() => onSave({ url: localValue })}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSave({ url: localValue });
          if (e.key === "Escape") onCancel();
        }}
        placeholder="https://..."
        autoFocus
        className="h-7 text-sm"
      />
    );
  }

  if (value?.url) {
    return (
      <a
        href={value.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1 text-sm text-primary hover:underline truncate"
        onClick={(e) => e.stopPropagation()}
      >
        <LinkIcon className="h-3 w-3 shrink-0" />
        <span className="truncate">{value.text || value.url}</span>
      </a>
    );
  }

  return (
    <span
      onClick={canEdit ? onEdit : undefined}
      className={cn(
        "text-sm text-muted-foreground",
        canEdit && "cursor-text hover:bg-muted/50 rounded px-1 -mx-1"
      )}
    >
      -
    </span>
  );
}

