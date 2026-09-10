"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/lib/hooks/use-toast";
import { updateTemplateAction } from "@/lib/actions/templates";
import { defaultConfigForType, isColumnType, listAddableColumnTypes } from "@/lib/columns";
import { workspacePath } from "@/lib/nav";
import type { BoardTemplate } from "@/types/database.types";
import type { TemplateColumn, TemplateGroup, TemplateJson, TemplateSampleItem } from "@/lib/utils/templates";
import { parseTemplateJson } from "@/lib/utils/templates";

const GROUP_COLORS = [
  "#6b7280",
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ef4444",
  "#06b6d4",
];

interface TemplateEditorProps {
  workspaceId: string;
  template: BoardTemplate;
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const next = index + direction;
  if (next < 0 || next >= list.length) return list;
  const copy = list.slice();
  const [row] = copy.splice(index, 1);
  copy.splice(next, 0, row);
  return copy;
}

function columnKey(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `${base || "column"}_${Date.now()}`;
}

export function TemplateEditor({ workspaceId, template }: TemplateEditorProps) {
  const router = useRouter();
  const initial = useMemo(() => parseTemplateJson(template.template_json), [template.template_json]);
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description ?? "");
  const [groups, setGroups] = useState<TemplateGroup[]>(initial.groups);
  const [columns, setColumns] = useState<TemplateColumn[]>(initial.columns);
  const [sampleItems, setSampleItems] = useState<TemplateSampleItem[]>(initial.sampleItems ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const columnTypes = listAddableColumnTypes();

  const json: TemplateJson = {
    groups,
    columns,
    sampleItems,
    kind: initial.kind,
    external_source: initial.external_source,
  };

  const handleSave = async () => {
    setIsSaving(true);
    const result = await updateTemplateAction(workspaceId, template.id, {
      name,
      description,
      json,
    });
    setIsSaving(false);
    if (!result.success) {
      toast({
        title: "Could not save template",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Template saved" });
    router.refresh();
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Edit template</h2>
          <p className="text-sm text-muted-foreground">
            Changes apply the next time this template is used to create a board.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(workspacePath(workspaceId, "templates"))}
          >
            Back
          </Button>
          <Button type="button" onClick={() => void handleSave()} disabled={isSaving || name.trim().length < 1}>
            {isSaving ? "Saving…" : "Save template"}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Name and description shown in the template gallery.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="template-name">Name</Label>
            <Input
              id="template-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="template-description">Description</Label>
            <Textarea
              id="template-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Groups</CardTitle>
            <CardDescription>Sections the board starts with.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setGroups((current) => [
                ...current,
                {
                  name: `Group ${current.length + 1}`,
                  color: GROUP_COLORS[current.length % GROUP_COLORS.length],
                  position: current.length,
                },
              ])
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add group
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add at least one group.</p>
          ) : (
            groups.map((group, index) => (
              <div key={`group-${index}`} className="flex items-center gap-2">
                <Input
                  value={group.name}
                  onChange={(event) =>
                    setGroups((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, name: event.target.value } : row
                      )
                    )
                  }
                />
                <input
                  type="color"
                  aria-label={`Color for ${group.name}`}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent"
                  value={group.color}
                  onChange={(event) =>
                    setGroups((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, color: event.target.value } : row
                      )
                    )
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === 0}
                  onClick={() => setGroups((current) => moveItem(current, index, -1))}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={index === groups.length - 1}
                  onClick={() => setGroups((current) => moveItem(current, index, 1))}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setGroups((current) => current.filter((_, rowIndex) => rowIndex !== index));
                    setSampleItems((current) =>
                      current
                        .filter((item) => item.groupIndex !== index)
                        .map((item) => ({
                          ...item,
                          groupIndex: item.groupIndex > index ? item.groupIndex - 1 : item.groupIndex,
                        }))
                    );
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Columns</CardTitle>
            <CardDescription>Fields copied onto new boards.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setColumns((current) => [
                ...current,
                {
                  key: columnKey("New column"),
                  name: "New column",
                  type: "text",
                  config: defaultConfigForType("text"),
                  position: current.length,
                },
              ])
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add column
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {columns.length === 0 ? (
            <p className="text-sm text-muted-foreground">Add at least one column.</p>
          ) : (
            columns.map((column, index) => (
              <div key={column.key} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_180px_auto] sm:items-center">
                <Input
                  value={column.name}
                  onChange={(event) =>
                    setColumns((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, name: event.target.value } : row
                      )
                    )
                  }
                />
                <Select
                  value={column.type}
                  onValueChange={(value) => {
                    const nextType = isColumnType(value) ? value : "text";
                    setColumns((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index
                          ? { ...row, type: nextType, config: defaultConfigForType(nextType) }
                          : row
                      )
                    );
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {columnTypes.map((type) => (
                      <SelectItem key={type.type} value={type.type}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === 0}
                    onClick={() => setColumns((current) => moveItem(current, index, -1))}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={index === columns.length - 1}
                    onClick={() => setColumns((current) => moveItem(current, index, 1))}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setColumns((current) => current.filter((_, rowIndex) => rowIndex !== index))
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Sample items</CardTitle>
            <CardDescription>Optional starter rows created with the board.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={groups.length === 0}
            onClick={() =>
              setSampleItems((current) => [
                ...current,
                { name: `Item ${current.length + 1}`, groupIndex: 0, cells: {} },
              ])
            }
          >
            <Plus className="mr-2 h-4 w-4" />
            Add item
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {sampleItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sample items. Boards start empty.</p>
          ) : (
            sampleItems.map((item, index) => (
              <div key={`item-${index}`} className="flex items-center gap-2">
                <Input
                  value={item.name}
                  onChange={(event) =>
                    setSampleItems((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, name: event.target.value } : row
                      )
                    )
                  }
                />
                <Select
                  value={String(item.groupIndex)}
                  onValueChange={(value) =>
                    setSampleItems((current) =>
                      current.map((row, rowIndex) =>
                        rowIndex === index ? { ...row, groupIndex: Number(value) } : row
                      )
                    )
                  }
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((group, groupIndex) => (
                      <SelectItem key={`sample-group-${groupIndex}`} value={String(groupIndex)}>
                        {group.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() =>
                    setSampleItems((current) => current.filter((_, rowIndex) => rowIndex !== index))
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
