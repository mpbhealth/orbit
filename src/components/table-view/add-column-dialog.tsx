"use client";

import { useState } from "react";
import {
  Plus,
  Type,
  Hash,
  CheckSquare,
  Calendar,
  User,
  Tag,
  Link,
  ListFilter,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createColumn } from "@/lib/actions/boards";
import { cn } from "@/lib/utils/cn";

const columnTypes = [
  { type: "text", label: "Text", icon: Type, description: "Single line text" },
  { type: "number", label: "Number", icon: Hash, description: "Numeric values" },
  { type: "status", label: "Status", icon: ListFilter, description: "Dropdown options" },
  { type: "date", label: "Date", icon: Calendar, description: "Date picker" },
  { type: "person", label: "Person", icon: User, description: "Team member" },
  { type: "checkbox", label: "Checkbox", icon: CheckSquare, description: "Yes/No" },
  { type: "tags", label: "Tags", icon: Tag, description: "Multiple labels" },
  { type: "link", label: "Link", icon: Link, description: "URL" },
];

interface AddColumnDialogProps {
  boardId: string;
  position: number;
}

export function AddColumnDialog({ boardId, position }: AddColumnDialogProps) {
  const [open, setOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string>("text");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!name.trim()) {
      setError("Name is required");
      return;
    }

    setIsLoading(true);
    setError(null);

    // Generate a key from the name
    const key = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");

    // Default config based on type
    let config: Record<string, unknown> = {};
    
    if (selectedType === "status") {
      config = {
        options: [
          { id: "option_1", label: "Option 1", color: "#6b7280" },
          { id: "option_2", label: "Option 2", color: "#10b981" },
        ],
      };
    } else if (selectedType === "tags") {
      config = {
        options: [
          { id: "tag_1", label: "Tag 1", color: "#3b82f6" },
          { id: "tag_2", label: "Tag 2", color: "#8b5cf6" },
        ],
      };
    }

    const result = await createColumn(boardId, {
      key: `${key}_${Date.now()}`,
      name: name.trim(),
      type: selectedType,
      config,
      position,
    });

    setIsLoading(false);

    if (!result.success) {
      setError(result.error || "Failed to create column");
      return;
    }

    setOpen(false);
    setName("");
    setSelectedType("text");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7">
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add Column</DialogTitle>
          <DialogDescription>
            Add a new column to your board to track additional information.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Column Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Priority"
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Column Type</Label>
              <div className="grid grid-cols-2 gap-2">
                {columnTypes.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.type}
                      type="button"
                      onClick={() => setSelectedType(type.type)}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-lg border text-left transition-colors",
                        selectedType === type.type
                          ? "border-primary bg-primary/5"
                          : "border-muted hover:bg-muted/50"
                      )}
                    >
                      <Icon className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium text-sm">{type.label}</p>
                        <p className="text-xs text-muted-foreground">
                          {type.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Add Column"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

