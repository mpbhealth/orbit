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
            "h-7 px-2 text-sm justify-start font-normal",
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
}: {
  files: Array<{ name: string; url: string }>;
  canEdit: boolean;
  onSave: (files: Array<{ name: string; url: string }>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  const label = files.length === 0 ? "-" : files.length === 1 ? files[0].name : `${files.length} files`;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "h-7 px-1 text-sm justify-start font-normal w-full",
            files.length === 0 && "text-muted-foreground"
          )}
        >
          <Paperclip className="mr-1 h-3 w-3 shrink-0" />
          <span className="truncate">{label}</span>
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
            <p className="text-xs text-muted-foreground">No file links yet.</p>
          )}
        </div>
        {canEdit && (
          <div className="space-y-2 border-t pt-2">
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
  canEdit,
  onSave,
}: {
  text?: string;
  canEdit: boolean;
  onSave: (text: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text || "");

  if (editing && canEdit) {
    return (
      <Input
        value={draft}
        autoFocus
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          onSave(draft);
          setEditing(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            onSave(draft);
            setEditing(false);
          }
          if (event.key === "Escape") setEditing(false);
        }}
        className="h-7 text-sm"
      />
    );
  }

  return (
    <span
      onClick={() => canEdit && setEditing(true)}
      className={cn(
        "text-sm truncate block",
        canEdit && "cursor-text hover:bg-muted/50 rounded px-1 -mx-1",
        !text && "text-muted-foreground"
      )}
    >
      {text || "-"}
    </span>
  );
}

export function FormulaCell({ value }: { value?: string }) {
  return (
    <span className={cn("text-sm truncate block", !value && "text-muted-foreground")} title="Imported formula snapshot">
      {value || "-"}
    </span>
  );
}
