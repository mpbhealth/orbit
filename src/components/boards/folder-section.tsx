"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Folder, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { deleteFolder, renameFolder } from "@/lib/actions/folders";
import { useToast } from "@/lib/hooks/use-toast";
import type { BoardFolder } from "@/types/database.types";

interface FolderSectionProps {
  folder: BoardFolder;
  count: number;
  canManage: boolean;
  children: ReactNode;
}

export function FolderSection({ folder, count, canManage, children }: FolderSectionProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [renameOpen, setRenameOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const handleRename = async (formData: FormData) => {
    setPending(true);
    const result = await renameFolder(folder.id, formData);
    setPending(false);
    if (!result.success) {
      toast({ title: "Could not rename folder", description: result.error, variant: "destructive" });
      return;
    }
    setRenameOpen(false);
    router.refresh();
  };

  const handleDelete = async () => {
    if (!confirm(`Delete folder “${folder.name}”? Boards stay and move to Unfiled.`)) return;
    const result = await deleteFolder(folder.id);
    if (!result.success) {
      toast({ title: "Could not delete folder", description: result.error, variant: "destructive" });
      return;
    }
    router.refresh();
  };

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Folder className="h-4 w-4 text-muted-foreground shrink-0" />
          <h2 className="font-semibold truncate">{folder.name}</h2>
          <span className="text-xs text-muted-foreground">{count}</span>
        </div>
        {canManage && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
                <Pencil className="mr-2 h-4 w-4" />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onSelect={handleDelete}>
                <Trash2 className="mr-2 h-4 w-4" />
                Delete folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {children}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Rename folder</DialogTitle>
          </DialogHeader>
          <form action={handleRename}>
            <div className="space-y-2 py-2">
              <Label htmlFor={`rename-${folder.id}`}>Name</Label>
              <Input id={`rename-${folder.id}`} name="name" defaultValue={folder.name} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
