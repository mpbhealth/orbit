"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Mail, Paperclip, Phone, Plus, Star, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils/cn";

export function LongTextCell({
  value,
  canEdit,
  maxLength,
  onSave,
}: {
  value: string;
  canEdit: boolean;
  maxLength?: number;
  onSave: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!canEdit) {
    return (
      <span className={cn("text-sm truncate block", !value && "text-muted-foreground")}>
        {value || "-"}
      </span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft(value);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "text-sm truncate block w-full text-left rounded px-1 -mx-1",
            "hover:bg-muted/50",
            !value && "text-muted-foreground"
          )}
        >
          {value || "-"}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-3" align="start">
        <Textarea
          value={draft}
          maxLength={maxLength}
          onChange={(e) => setDraft(e.target.value)}
          className="min-h-[96px]"
          autoFocus
        />
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSave(draft);
              setOpen(false);
            }}
          >
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function EmailCell({
  value,
  canEdit,
  onEdit,
  onSave,
  onCancel,
  isEditing,
  localValue,
  setLocalValue,
}: {
  value: string;
  canEdit: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onSave: (value: string) => void;
  onCancel: () => void;
  localValue: string;
  setLocalValue: (value: string) => void;
}) {
  if (isEditing && canEdit) {
    return (
      <Input
        type="email"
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

  if (value) {
    return (
      <a
        href={`mailto:${value}`}
        className="flex items-center gap-1 text-sm text-primary hover:underline truncate"
        onClick={(e) => {
          if (canEdit) {
            e.preventDefault();
            onEdit();
          } else {
            e.stopPropagation();
          }
        }}
      >
        <Mail className="h-3 w-3 shrink-0" />
        <span className="truncate">{value}</span>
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

export function PhoneCell({
  value,
  canEdit,
  onEdit,
  onSave,
  onCancel,
  isEditing,
  localValue,
  setLocalValue,
}: {
  value: string;
  canEdit: boolean;
  isEditing: boolean;
  onEdit: () => void;
  onSave: (value: string) => void;
  onCancel: () => void;
  localValue: string;
  setLocalValue: (value: string) => void;
}) {
  if (isEditing && canEdit) {
    return (
      <Input
        type="tel"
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

  if (value) {
    return (
      <a
        href={`tel:${value}`}
        className="flex items-center gap-1 text-sm text-primary hover:underline truncate"
        onClick={(e) => {
          if (canEdit) {
            e.preventDefault();
            onEdit();
          } else {
            e.stopPropagation();
          }
        }}
      >
        <Phone className="h-3 w-3 shrink-0" />
        <span className="truncate">{value}</span>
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

export function RatingCell({
  value,
  max,
  canEdit,
  onSave,
}: {
  value: number | undefined;
  max: number;
  canEdit: boolean;
  onSave: (value: number | null) => void;
}) {
  const stars = Array.from({ length: max }, (_, index) => index + 1);

  return (
    <div className="flex items-center gap-0.5">
      {stars.map((star) => {
        const active = value != null && star <= value;
        return (
          <button
            key={star}
            type="button"
            disabled={!canEdit}
            aria-label={`Rate ${star} of ${max}`}
            onClick={() => {
              if (!canEdit) return;
              onSave(value === star ? null : star);
            }}
            className="p-0.5 disabled:cursor-default"
          >
            <Star
              className={cn(
                "h-3.5 w-3.5",
                active ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40"
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function TimelineCell({
  start,
  end,
  canEdit,
  onSave,
}: {
  start?: string;
  end?: string;
  canEdit: boolean;
  onSave: (value: { start?: string; end?: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(start ?? "");
  const [draftEnd, setDraftEnd] = useState(end ?? "");

  const formatDay = (value?: string) => {
    if (!value) return "…";
    try {
      return format(parseISO(value), "MMM d");
    } catch {
      return value;
    }
  };

  const label = start || end ? `${formatDay(start)} – ${formatDay(end)}` : "-";

  if (!canEdit) {
    return (
      <span className={cn("text-sm", !start && !end && "text-muted-foreground")}>{label}</span>
    );
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setDraftStart(start ?? "");
          setDraftEnd(end ?? "");
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 px-2 text-sm justify-start font-normal hover:text-foreground",
            !start && !end && "text-muted-foreground"
          )}
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 space-y-2 p-3" align="start">
        <Input
          type="date"
          value={draftStart}
          onChange={(e) => setDraftStart(e.target.value)}
        />
        <Input type="date" value={draftEnd} onChange={(e) => setDraftEnd(e.target.value)} />
        <Button
          size="sm"
          className="w-full"
          onClick={() => {
            onSave({ start: draftStart || undefined, end: draftEnd || undefined });
            setOpen(false);
          }}
        >
          Save
        </Button>
      </PopoverContent>
    </Popover>
  );
}

export function FileCell({
  files,
  canEdit,
  onSave,
  itemId,
  workspaceId,
}: {
  files: Array<{ name: string; url: string }>;
  canEdit: boolean;
  onSave: (files: Array<{ name: string; url: string }>) => void;
  itemId?: string;
  workspaceId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const [dragOver, setDragOver] = useState(false);
  const label = files.length === 0 ? "" : files.length === 1 ? files[0].name : `${files.length} files`;

  const handleUpload = async (incoming: File[]) => {
    if (!itemId || !workspaceId || incoming.length === 0) return;
    setUploading(true);
    try {
      const { ingestFile } = await import("@/lib/files/ingest");
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const next = [...files];
      for (const file of incoming) {
        const formData = new FormData();
        formData.append("workspaceId", workspaceId);
        formData.append("ownerType", "item");
        formData.append("ownerId", itemId);
        formData.append("file", file);
        const result = await ingestFile(formData);
        if (!result.success || !result.data) continue;
        const { data } = await supabase.storage
          .from("attachments")
          .createSignedUrl(result.data.storagePath, 60 * 60 * 24 * 7);
        next.push({ name: result.data.fileName, url: data?.signedUrl || result.data.storagePath });
      }
      onSave(next);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          onDragOver={(event) => {
            if (!canEdit) return;
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            if (!canEdit) return;
            event.preventDefault();
            setDragOver(false);
            void handleUpload(Array.from(event.dataTransfer.files));
          }}
          className={cn(
            "h-7 px-1 text-sm justify-start font-normal w-full hover:text-foreground",
            files.length === 0 && "text-muted-foreground",
            dragOver && "bg-primary/10"
          )}
        >
          <Paperclip
            className={cn(
              "h-3 w-3 shrink-0",
              files.length === 0 ? "opacity-0 group-hover:opacity-50" : "mr-1"
            )}
          />
          <span className="truncate">{uploading ? "Uploading…" : label}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2 p-3" align="start">
        <div className="space-y-1">
          {files.map((file, index) => (
            <div key={`${file.url}-${index}`} className="flex items-center gap-2">
              {file.url ? (
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 truncate text-sm text-primary hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {file.name}
                </a>
              ) : (
                <span className="flex-1 truncate text-sm">{file.name}</span>
              )}
              {canEdit && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => onSave(files.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}
          {files.length === 0 && (
            <p className="text-xs text-muted-foreground">No files yet.</p>
          )}
        </div>
        {canEdit && (
          <div className="space-y-2 border-t pt-2">
            {itemId && workspaceId && (
              <Input
                type="file"
                multiple
                className="h-8 text-xs"
                disabled={uploading}
                onChange={(event) => {
                  void handleUpload(Array.from(event.target.files ?? []));
                  event.target.value = "";
                }}
              />
            )}
            <Input
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-8"
            />
            <Input
              placeholder="https://..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="h-8"
            />
            <Button
              type="button"
              size="sm"
              className="w-full"
              onClick={() => {
                if (!url.trim() && !name.trim()) return;
                onSave([
                  ...files,
                  { name: name.trim() || url.trim(), url: url.trim() },
                ]);
                setName("");
                setUrl("");
              }}
            >
              <Plus className="mr-1 h-3.5 w-3.5" />
              Add link
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function HourCell({
  value,
  canEdit,
  onSave,
}: {
  value?: string;
  canEdit: boolean;
  onSave: (value: string) => void;
}) {
  if (!canEdit) {
    return <span className={cn("text-sm", !value && "text-muted-foreground")}>{value || "-"}</span>;
  }

  return (
    <Input
      type="time"
      value={value || ""}
      onChange={(event) => onSave(event.target.value)}
      className="h-7 text-sm border-0 bg-transparent px-1"
    />
  );
}

export function WeekCell({
  value,
  canEdit,
  onSave,
}: {
  value?: string;
  canEdit: boolean;
  onSave: (value: string) => void;
}) {
  if (!canEdit) {
    return <span className={cn("text-sm", !value && "text-muted-foreground")}>{value || "-"}</span>;
  }

  return (
    <Input
      type="week"
      value={value || ""}
      onChange={(event) => onSave(event.target.value)}
      className="h-7 text-sm border-0 bg-transparent px-1"
    />
  );
}

export function LocationCell({
  text,
  lat,
  lng,
  canEdit,
  onSave,
}: {
  text?: string;
  lat?: number;
  lng?: number;
  canEdit: boolean;
  onSave: (next: { text: string; lat?: number; lng?: number }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(text || "");
  const [draftLat, setDraftLat] = useState(lat != null ? String(lat) : "");
  const [draftLng, setDraftLng] = useState(lng != null ? String(lng) : "");
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);

  const openEditor = (next: boolean) => {
    if (next) {
      setDraft(text || "");
      setDraftLat(lat != null ? String(lat) : "");
      setDraftLng(lng != null ? String(lng) : "");
    }
    setOpen(next);
  };

  const save = () => {
    const nextLat = draftLat === "" ? undefined : Number(draftLat);
    const nextLng = draftLng === "" ? undefined : Number(draftLng);
    onSave({
      text: draft.trim() || (nextLat != null && nextLng != null ? "Pinned location" : ""),
      lat: Number.isFinite(nextLat) ? nextLat : undefined,
      lng: Number.isFinite(nextLng) ? nextLng : undefined,
    });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={openEditor}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-7 px-1 text-sm justify-start font-normal w-full hover:text-foreground", !text && "text-muted-foreground")}
          disabled={!canEdit && !text && !hasCoords}
        >
          <span className="truncate">{text || "-"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2 p-3" align="start">
        {canEdit && (
          <>
            <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Place name" />
            <div className="flex gap-2">
              <Input
                value={draftLat}
                onChange={(event) => setDraftLat(event.target.value)}
                placeholder="Lat"
              />
              <Input
                value={draftLng}
                onChange={(event) => setDraftLng(event.target.value)}
                placeholder="Lng"
              />
            </div>
            <Button type="button" size="sm" className="w-full" onClick={save}>
              Save
            </Button>
          </>
        )}
        {hasCoords && (
          <iframe
            title={text || "Map"}
            className="h-40 w-full rounded-md border"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng! - 0.01}%2C${lat! - 0.01}%2C${lng! + 0.01}%2C${lat! + 0.01}&layer=mapnik&marker=${lat}%2C${lng}`}
          />
        )}
      </PopoverContent>
    </Popover>
  );
}

export function FormulaCell({ value }: { value?: string }) {
  return (
    <span className={cn("text-sm truncate block", !value && "text-muted-foreground")} title="Live formula">
      {value || "-"}
    </span>
  );
}

export function MirrorCell({ value }: { value?: string }) {
  return (
    <span className={cn("text-sm truncate block", !value && "text-muted-foreground")} title="Live mirror">
      {value || "-"}
    </span>
  );
}

export function ConnectCell({
  boardId,
  itemId,
  name,
  workspaceId,
  currentBoardId,
  canEdit,
  onSave,
}: {
  boardId?: string;
  itemId?: string;
  name?: string;
  workspaceId?: string;
  currentBoardId?: string;
  canEdit: boolean;
  onSave: (next: { boardId: string; itemId: string; name?: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [boards, setBoards] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<Array<{ id: string; name: string }>>([]);
  const [remoteBoardId, setRemoteBoardId] = useState(boardId || "");
  const [query, setQuery] = useState("");

  const loadBoards = async () => {
    if (!workspaceId || !currentBoardId) return;
    const { listConnectBoardsAction } = await import("@/lib/actions/connect");
    setBoards(await listConnectBoardsAction(workspaceId, currentBoardId));
  };

  const loadItems = async (nextBoardId: string, nextQuery: string) => {
    if (!workspaceId || !nextBoardId) {
      setItems([]);
      return;
    }
    const { searchConnectItemsAction } = await import("@/lib/actions/connect");
    setItems(await searchConnectItemsAction(workspaceId, nextBoardId, nextQuery));
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          void loadBoards();
          if (remoteBoardId) void loadItems(remoteBoardId, query);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("h-7 px-1 text-sm justify-start font-normal w-full hover:text-foreground", !name && "text-muted-foreground")}
          disabled={!canEdit && !name}
        >
          <span className="truncate">{name || "-"}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2 p-3" align="start">
        {canEdit ? (
          <>
            <select
              className="h-8 w-full rounded-md border bg-background px-2 text-sm"
              value={remoteBoardId}
              onChange={(event) => {
                setRemoteBoardId(event.target.value);
                void loadItems(event.target.value, query);
              }}
            >
              <option value="">Board…</option>
              {boards.map((board) => (
                <option key={board.id} value={board.id}>
                  {board.name}
                </option>
              ))}
            </select>
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                void loadItems(remoteBoardId, event.target.value);
              }}
              placeholder="Search items"
            />
            <div className="max-h-40 overflow-auto space-y-1">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="w-full rounded-md px-2 py-1 text-left text-sm hover:bg-muted"
                  onClick={() => {
                    onSave({ boardId: remoteBoardId, itemId: item.id, name: item.name });
                    setOpen(false);
                  }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm">{name || "No linked item"}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function DocCell({
  docId,
  title,
  workspaceId,
  canEdit,
  onSave,
}: {
  docId?: string;
  title?: string;
  workspaceId?: string;
  canEdit: boolean;
  onSave: (next: { docId: string; title?: string }) => void;
}) {
  const createDoc = async () => {
    if (!workspaceId) return;
    const { createWorkDocAction } = await import("@/lib/actions/docs");
    const result = await createWorkDocAction(workspaceId, title || "Untitled");
    if (result.success && result.data) {
      onSave({ docId: result.data.id, title: title || "Untitled" });
      window.location.href = `/workspaces/${workspaceId}/docs/${result.data.id}`;
    }
  };

  if (!docId) {
    return canEdit ? (
      <Button variant="ghost" size="sm" className="h-7 px-1 text-sm" onClick={() => void createDoc()}>
        New doc
      </Button>
    ) : (
      <span className="text-sm text-muted-foreground">-</span>
    );
  }

  return (
    <a
      href={workspaceId ? `/workspaces/${workspaceId}/docs/${docId}` : "#"}
      className="text-sm truncate block hover:underline"
    >
      {title || "Untitled"}
    </a>
  );
}
