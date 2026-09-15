"use client";

import type { ElementType } from "react";
import {
  Briefcase,
  Folder,
  LayoutGrid,
  Rocket,
  Star,
  Target,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils/cn";
import { tintedChipStyle } from "@/lib/utils/contrast";
import {
  BOARD_COLORS,
  BOARD_ICONS,
  BOARD_VISIBILITY_OPTIONS,
  type BoardIconName,
} from "@/lib/boards/appearance";
import type { BoardVisibility } from "@/types/database.types";

const ICON_MAP: Record<BoardIconName, ElementType> = {
  "layout-grid": LayoutGrid,
  rocket: Rocket,
  target: Target,
  briefcase: Briefcase,
  star: Star,
  folder: Folder,
};

interface BoardAppearanceFieldsProps {
  folders: Array<{ id: string; name: string }>;
  folderId: string;
  visibility: BoardVisibility;
  color: string;
  icon: string;
  onFolderIdChange: (value: string) => void;
  onVisibilityChange: (value: BoardVisibility) => void;
  onColorChange: (value: string) => void;
  onIconChange: (value: string) => void;
}

export function BoardAppearanceFields({
  folders,
  folderId,
  visibility,
  color,
  icon,
  onFolderIdChange,
  onVisibilityChange,
  onColorChange,
  onIconChange,
}: BoardAppearanceFieldsProps) {
  return (
    <div className="space-y-4">
      {folders.length > 0 && (
        <div className="space-y-2">
          <Label>Folder</Label>
          <Select value={folderId || "none"} onValueChange={(value) => onFolderIdChange(value === "none" ? "" : value)}>
            <SelectTrigger>
              <SelectValue placeholder="No folder" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No folder</SelectItem>
              {folders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input type="hidden" name="folderId" value={folderId} />
        </div>
      )}

      <div className="space-y-2">
        <Label>Visibility</Label>
        <RadioGroup
          name="visibility"
          value={visibility}
          onValueChange={(value) => onVisibilityChange(value as BoardVisibility)}
          className="gap-3"
        >
          {BOARD_VISIBILITY_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-start gap-3 rounded-md border p-3">
              <RadioGroupItem value={option.value} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium">{option.label}</p>
                <p className="text-xs text-muted-foreground">{option.description}</p>
              </div>
            </label>
          ))}
        </RadioGroup>
      </div>

      <div className="space-y-2">
        <Label>Color</Label>
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap gap-2">
          {BOARD_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onColorChange(color === swatch ? "" : swatch)}
              className={cn(
                "h-7 w-7 rounded-full border-2",
                color === swatch ? "border-foreground" : "border-transparent"
              )}
              style={{ backgroundColor: swatch }}
              aria-label={`Color ${swatch}`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Icon</Label>
        <input type="hidden" name="icon" value={icon} />
        <div className="flex flex-wrap gap-2">
          {BOARD_ICONS.map((name) => {
            const Icon = ICON_MAP[name];
            return (
              <button
                key={name}
                type="button"
                onClick={() => onIconChange(icon === name ? "" : name)}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-md border",
                  icon === name ? "border-primary bg-primary/10" : "border-muted"
                )}
                aria-label={name}
              >
                <Icon className="h-4 w-4" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const GLYPH_SIZE = {
  sm: { box: "h-5 w-5 rounded", icon: "h-3 w-3" },
  md: { box: "h-7 w-7 rounded-md", icon: "h-3.5 w-3.5" },
  lg: { box: "h-10 w-10 rounded-lg", icon: "h-5 w-5" },
} as const;

export function BoardGlyph({
  color,
  icon,
  className,
  size = "lg",
}: {
  color?: string | null;
  icon?: string | null;
  className?: string;
  size?: keyof typeof GLYPH_SIZE;
}) {
  const Icon = icon && icon in ICON_MAP ? ICON_MAP[icon as BoardIconName] : LayoutGrid;
  const metrics = GLYPH_SIZE[size];
  return (
    <div
      className={cn(
        "flex items-center justify-center shrink-0",
        metrics.box,
        !color && "bg-primary/10 text-primary",
        className
      )}
      style={color ? tintedChipStyle(color) : undefined}
    >
      <Icon className={metrics.icon} />
    </div>
  );
}
