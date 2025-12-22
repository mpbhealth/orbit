"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  X,
  Plus,
  LayoutGrid,
  Calendar,
  User,
  Tag,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/lib/hooks/use-toast";
import { createItem } from "@/lib/actions/items";

interface QuickAddDialogProps {
  onClose: () => void;
}

interface Board {
  id: string;
  name: string;
  groups: { id: string; name: string }[];
}

export function QuickAddDialog({ onClose }: QuickAddDialogProps) {
  const { currentWorkspace } = useWorkspace();
  const supabase = useSupabaseClient();
  const { toast } = useToast();
  
  const [itemName, setItemName] = useState("");
  const [selectedBoard, setSelectedBoard] = useState<Board | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<"name" | "board" | "group">("name");
  
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (!currentWorkspace) return;

    const loadBoards = async () => {
      const { data } = await supabase
        .from("boards")
        .select(`
          id,
          name,
          board_groups (
            id,
            name,
            position
          )
        `)
        .eq("workspace_id", currentWorkspace.id)
        .is("deleted_at", null)
        .order("name");

      if (data) {
        setBoards(
          data.map((b: any) => ({
            id: b.id,
            name: b.name,
            groups: (b.board_groups || [])
              .sort((a: any, b: any) => a.position - b.position)
              .map((g: any) => ({ id: g.id, name: g.name })),
          }))
        );
        
        // Auto-select first board if only one
        if (data.length === 1) {
          const board = {
            id: data[0].id,
            name: data[0].name,
            groups: (data[0].board_groups || []).map((g: any) => ({ id: g.id, name: g.name })),
          };
          setSelectedBoard(board);
          if (board.groups.length === 1) {
            setSelectedGroup(board.groups[0].id);
          }
        }
      }
    };

    loadBoards();
  }, [currentWorkspace, supabase]);

  const handleSubmit = async () => {
    if (!itemName.trim() || !selectedBoard || !selectedGroup) return;

    setIsLoading(true);
    
    const formData = new FormData();
    formData.set("boardId", selectedBoard.id);
    formData.set("groupId", selectedGroup);
    formData.set("name", itemName.trim());

    const result = await createItem(formData);

    if (result.success) {
      toast({
        title: "Item created",
        description: `"${itemName}" has been added to ${selectedBoard.name}`,
      });
      onClose();
    } else {
      toast({
        title: "Error",
        description: result.error,
        variant: "destructive",
      });
    }

    setIsLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (step === "name" && itemName.trim()) {
        if (selectedBoard && selectedGroup) {
          handleSubmit();
        } else if (boards.length > 0) {
          setStep("board");
        }
      }
    }
    if (e.key === "Escape") {
      if (step === "group") setStep("board");
      else if (step === "board") setStep("name");
      else onClose();
    }
  };

  return (
    <div className={cn(
      "w-[420px] rounded-2xl overflow-hidden",
      "bg-background/95 dark:bg-background/90",
      "backdrop-blur-xl backdrop-saturate-150",
      "border border-border/50 dark:border-white/10",
      "shadow-2xl shadow-black/20",
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Plus className="w-4 h-4 text-emerald-500" />
          <span>Quick Add</span>
          {selectedBoard && (
            <>
              <ArrowRight className="w-3 h-3 text-muted-foreground" />
              <span className="text-muted-foreground">{selectedBoard.name}</span>
            </>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="p-4">
        {step === "name" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <Input
              ref={inputRef}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What needs to be done?"
              className="h-12 text-lg border-0 bg-accent/50 focus-visible:ring-1 focus-visible:ring-primary"
            />
            
            {boards.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {boards.slice(0, 4).map((board) => (
                  <button
                    key={board.id}
                    onClick={() => {
                      setSelectedBoard(board);
                      if (board.groups.length === 1) {
                        setSelectedGroup(board.groups[0].id);
                      } else {
                        setStep("group");
                      }
                    }}
                    className={cn(
                      "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm",
                      "bg-accent/50 hover:bg-accent transition-colors",
                      selectedBoard?.id === board.id && "ring-2 ring-primary"
                    )}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    {board.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="flex gap-2">
                <button className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                  <Calendar className="w-4 h-4" />
                </button>
                <button className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                  <User className="w-4 h-4" />
                </button>
                <button className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                  <Tag className="w-4 h-4" />
                </button>
                <button className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground">
                  <Sparkles className="w-4 h-4" />
                </button>
              </div>
              
              <Button
                onClick={() => {
                  if (selectedBoard && selectedGroup) {
                    handleSubmit();
                  } else if (itemName.trim() && boards.length > 0) {
                    setStep("board");
                  }
                }}
                disabled={!itemName.trim() || isLoading}
                size="sm"
              >
                {selectedBoard && selectedGroup ? "Add Item" : "Choose Board →"}
              </Button>
            </div>
          </motion.div>
        )}

        {step === "board" && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-2"
          >
            <p className="text-sm text-muted-foreground mb-3">
              Choose a board for "{itemName}"
            </p>
            {boards.map((board) => (
              <button
                key={board.id}
                onClick={() => {
                  setSelectedBoard(board);
                  if (board.groups.length === 1) {
                    setSelectedGroup(board.groups[0].id);
                    handleSubmit();
                  } else {
                    setStep("group");
                  }
                }}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-lg text-left",
                  "hover:bg-accent transition-colors"
                )}
              >
                <LayoutGrid className="w-5 h-5 text-muted-foreground" />
                <div>
                  <div className="font-medium">{board.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {board.groups.length} group{board.groups.length !== 1 ? "s" : ""}
                  </div>
                </div>
              </button>
            ))}
          </motion.div>
        )}

        {step === "group" && selectedBoard && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-2"
          >
            <p className="text-sm text-muted-foreground mb-3">
              Choose a group in {selectedBoard.name}
            </p>
            {selectedBoard.groups.map((group) => (
              <button
                key={group.id}
                onClick={() => {
                  setSelectedGroup(group.id);
                  setTimeout(handleSubmit, 0);
                }}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-lg text-left",
                  "hover:bg-accent transition-colors"
                )}
              >
                <div className="w-2 h-2 rounded-full bg-primary" />
                <span className="font-medium">{group.name}</span>
              </button>
            ))}
          </motion.div>
        )}
      </div>

      {/* Footer hint */}
      <div className="px-4 py-2 border-t border-border/50 bg-muted/30">
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span>
            <kbd className="px-1.5 py-0.5 bg-background rounded border text-[10px]">Enter</kbd> to continue
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-background rounded border text-[10px]">Esc</kbd> to go back
          </span>
        </div>
      </div>
    </div>
  );
}

