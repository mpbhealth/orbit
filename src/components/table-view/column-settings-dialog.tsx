"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateColumn } from "@/lib/actions/boards";
import { listConnectBoardsAction, listRemoteColumnsAction } from "@/lib/actions/connect";
import { useBoardView } from "@/components/boards/board-view-context";
import { toast } from "@/lib/hooks/use-toast";
import { isOptionColumnType, type ColumnOption } from "@/lib/columns";
import type { BoardColumn, Json } from "@/types/database.types";

const PRESET_COLORS = [
  "#6b7280",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
];

interface ColumnSettingsDialogProps {
  column: BoardColumn;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function readOptions(config: Json): ColumnOption[] {
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  const options = (config as { options?: ColumnOption[] }).options;
  return Array.isArray(options) ? options : [];
}

function readConfig(config: Json): Record<string, unknown> {
  if (!config || typeof config !== "object" || Array.isArray(config)) return {};
  return config as Record<string, unknown>;
}

export function ColumnSettingsDialog({
  column,
  open,
  onOpenChange,
}: ColumnSettingsDialogProps) {
  const { workspaceId, boardId, columns } = useBoardView();
  const connectColumns = columns.filter((entry) => entry.type === "connect");
  const existing = readConfig(column.config);
  const [options, setOptions] = useState<ColumnOption[]>(() => readOptions(column.config));
  const [numberFormat, setNumberFormat] = useState(String(existing.format || "number"));
  const [ratingMax, setRatingMax] = useState(String(existing.max ?? 5));
  const [maxLength, setMaxLength] = useState(String(existing.maxLength ?? 4000));
  const [expression, setExpression] = useState(String(existing.expression ?? ""));
  const [connectColumnId, setConnectColumnId] = useState(String(existing.connectColumnId ?? ""));
  const [remoteBoardId, setRemoteBoardId] = useState(String(existing.remoteBoardId ?? ""));
  const [remoteColumnId, setRemoteColumnId] = useState(String(existing.remoteColumnId ?? ""));
  const [remoteBoards, setRemoteBoards] = useState<Array<{ id: string; name: string }>>([]);
  const [remoteColumns, setRemoteColumns] = useState<Array<{ id: string; name: string }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = readConfig(column.config);
    setOptions(readOptions(column.config));
    setNumberFormat(String(next.format || "number"));
    setRatingMax(String(next.max ?? 5));
    setMaxLength(String(next.maxLength ?? 4000));
    setExpression(String(next.expression ?? ""));
    setConnectColumnId(String(next.connectColumnId ?? ""));
    setRemoteBoardId(String(next.remoteBoardId ?? ""));
    setRemoteColumnId(String(next.remoteColumnId ?? ""));
  }, [open, column.config]);

  useEffect(() => {
    if (!open || column.type !== "mirror") return;
    void listConnectBoardsAction(workspaceId, boardId).then(setRemoteBoards);
    if (remoteBoardId) {
      void listRemoteColumnsAction(workspaceId, remoteBoardId).then((rows) =>
        setRemoteColumns(rows.map((row) => ({ id: row.id, name: row.name })))
      );
    }
  }, [open, column.type, workspaceId, boardId, remoteBoardId]);

  const addOption = () => {
    setOptions((current) => [
      ...current,
      {
        id: `option_${Date.now()}`,
        label: `Option ${current.length + 1}`,
        color: PRESET_COLORS[current.length % PRESET_COLORS.length],
      },
    ]);
  };

  const updateOption = (id: string, patch: Partial<ColumnOption>) => {
    setOptions((current) =>
      current.map((option) => (option.id === id ? { ...option, ...patch } : option))
    );
  };

  const removeOption = (id: string) => {
    setOptions((current) => current.filter((option) => option.id !== id));
  };

  const handleSave = async () => {
    const existingConfig = readConfig(column.config);
    let nextConfig: Record<string, unknown> = { ...existingConfig };

    if (isOptionColumnType(column.type)) {
      const cleaned = options
        .map((option) => ({ ...option, label: option.label.trim() }))
        .filter((option) => option.label.length > 0);
      if (cleaned.length === 0) {
        toast({ title: "Need at least one option", variant: "destructive" });
        return;
      }
      nextConfig = { ...nextConfig, options: cleaned };
    } else if (column.type === "number") {
      nextConfig = { ...nextConfig, format: numberFormat };
    } else if (column.type === "rating") {
      nextConfig = { ...nextConfig, max: Number(ratingMax) };
    } else if (column.type === "long_text") {
      nextConfig = { ...nextConfig, maxLength: Number(maxLength) };
    } else if (column.type === "formula") {
      nextConfig = { ...nextConfig, expression: expression.trim() };
    } else if (column.type === "mirror") {
      nextConfig = {
        ...nextConfig,
        connectColumnId,
        remoteBoardId,
        remoteColumnId,
      };
    }

    setIsSaving(true);
    const result = await updateColumn(column.id, { config: nextConfig });
    setIsSaving(false);

    if (!result.success) {
      toast({
        title: result.error || "Could not save column",
        variant: "destructive",
      });
      return;
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Customize {column.name}</DialogTitle>
          <DialogDescription>
            {isOptionColumnType(column.type)
              ? `Edit labels and colors for this ${column.type} column.`
              : `Settings for this ${column.type} column.`}
          </DialogDescription>
        </DialogHeader>

        {isOptionColumnType(column.type) && (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {options.map((option) => (
              <div key={option.id} className="flex items-center gap-2">
                <Input
                  value={option.label}
                  onChange={(e) => updateOption(option.id, { label: e.target.value })}
                  className="h-8"
                />
                <div className="flex gap-1">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`Use color ${color}`}
                      onClick={() => updateOption(option.id, { color })}
                      className="h-5 w-5 rounded-full border"
                      style={{
                        backgroundColor: color,
                        outline: option.color === color ? "2px solid currentColor" : undefined,
                      }}
                    />
                  ))}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => removeOption(option.id)}
                  disabled={options.length <= 1}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addOption}>
              <Plus className="mr-1 h-4 w-4" />
              Add option
            </Button>
          </div>
        )}

        {column.type === "number" && (
          <div className="space-y-2">
            <Label>Format</Label>
            <Select value={numberFormat} onValueChange={setNumberFormat}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="number">Number</SelectItem>
                <SelectItem value="currency">Currency</SelectItem>
                <SelectItem value="percent">Percent</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {column.type === "rating" && (
          <div className="space-y-2">
            <Label>Maximum stars</Label>
            <Input
              type="number"
              min={1}
              max={10}
              value={ratingMax}
              onChange={(e) => setRatingMax(e.target.value)}
            />
          </div>
        )}

        {column.type === "long_text" && (
          <div className="space-y-2">
            <Label>Character limit</Label>
            <Input
              type="number"
              min={1}
              max={20000}
              value={maxLength}
              onChange={(e) => setMaxLength(e.target.value)}
            />
          </div>
        )}

        {column.type === "person" && (
          <p className="text-sm text-muted-foreground">
            One person per cell. Names show in the picker; the grid shows an avatar only.
          </p>
        )}

        {column.type === "file" && (
          <p className="text-sm text-muted-foreground">
            Files upload to workspace storage. You can still paste a URL if needed.
          </p>
        )}

        {column.type === "mirror" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Connect column</Label>
              <Select value={connectColumnId || undefined} onValueChange={setConnectColumnId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a Connect column" />
                </SelectTrigger>
                <SelectContent>
                  {connectColumns.map((entry) => (
                    <SelectItem key={entry.id} value={entry.id}>
                      {entry.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Connected board</Label>
              <Select
                value={remoteBoardId || undefined}
                onValueChange={(value) => {
                  setRemoteBoardId(value);
                  setRemoteColumnId("");
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Board" />
                </SelectTrigger>
                <SelectContent>
                  {remoteBoards.map((board) => (
                    <SelectItem key={board.id} value={board.id}>
                      {board.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Mirrored column</Label>
              <Select value={remoteColumnId || undefined} onValueChange={setRemoteColumnId}>
                <SelectTrigger>
                  <SelectValue placeholder="Column" />
                </SelectTrigger>
                <SelectContent>
                  {remoteColumns.map((entry) => (
                    <SelectItem key={entry.id} value={entry.id}>
                      {entry.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        {column.type === "formula" && (
          <div className="space-y-2">
            <Label htmlFor={`formula-${column.id}`}>Expression</Label>
            <Textarea
              id={`formula-${column.id}`}
              value={expression}
              onChange={(event) => setExpression(event.target.value)}
              rows={4}
              placeholder={'IF({Status} = "Done", {Score} * 2, {Score})'}
            />
            <p className="text-xs text-muted-foreground">
              Use {"{Column name}"}, {"{name}"}, {"{due date}"}. Functions: IF, AND, OR, NOT,
              IS_EMPTY, DAYS, TODAY, ROUND, VALUE, LEFT, RIGHT, LEN. Combine with + - * / &amp; and
              = &gt; &lt;.
            </p>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
