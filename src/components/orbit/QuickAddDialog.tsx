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
    <div className="orbit-panel-elevated w-[420px] overflow-hidden orbit-noise">
      {/* Header with cyan accent line */}
      <div className="relative">
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/40 to-transparent" />
        
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 text-sm font-medium">
            <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-400/15">
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span className="text-slate-200">Quick Add</span>
            {selectedBoard && (
              <>
                <ArrowRight className="w-3 h-3 text-slate-500" />
                <span className="text-slate-400">{selectedBoard.name}</span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        {step === "name" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <input
              ref={inputRef}
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="What needs to be done?"
              className={cn(
                "w-full h-12 px-4 text-lg rounded-xl",
                "bg-white/[0.03] border border-white/[0.06]",
                "text-slate-100 placeholder:text-slate-500",
                "focus:outline-none focus:border-cyan-400/30 focus:ring-2 focus:ring-cyan-400/10",
                "transition-all duration-200"
              )}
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
                      "bg-white/[0.03] border border-white/[0.06]",
                      "text-slate-300 hover:text-slate-100",
                      "hover:bg-white/[0.06] hover:border-white/10",
                      "transition-all duration-200",
                      selectedBoard?.id === board.id && "border-cyan-400/40 bg-cyan-400/10 text-cyan-300"
                    )}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    {board.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <div className="flex gap-1">
                {[Calendar, User, Tag, Sparkles].map((Icon, i) => (
                  <button 
                    key={i}
                    className={cn(
                      "p-2.5 rounded-xl",
                      "text-slate-500 hover:text-slate-300",
                      "hover:bg-white/[0.04]",
                      "transition-all duration-200"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
              </div>
              
              <button
                onClick={() => {
                  if (selectedBoard && selectedGroup) {
                    handleSubmit();
                  } else if (itemName.trim() && boards.length > 0) {
                    setStep("board");
                  }
                }}
                disabled={!itemName.trim() || isLoading}
                className={cn(
                  "orbit-btn-primary px-4 py-2 text-sm font-medium",
                  "disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                {selectedBoard && selectedGroup ? "Add Item" : "Choose Board →"}
              </button>
            </div>
          </motion.div>
        )}

        {step === "board" && (
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="space-y-2"
          >
            <p className="text-sm text-slate-400 mb-3">
              Choose a board for "<span className="text-slate-200">{itemName}</span>"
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
                  "w-full flex items-center gap-3 p-3 rounded-xl text-left",
                  "bg-white/[0.02] border border-transparent",
                  "hover:bg-white/[0.05] hover:border-white/[0.06]",
                  "transition-all duration-200 group"
                )}
              >
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-400/10">
                  <LayoutGrid className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <div className="font-medium text-slate-200">{board.name}</div>
                  <div className="text-xs text-slate-500">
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
            <p className="text-sm text-slate-400 mb-3">
              Choose a group in <span className="text-slate-200">{selectedBoard.name}</span>
            </p>
            {selectedBoard.groups.map((group) => (
              <button
                key={group.id}
                onClick={() => {
                  setSelectedGroup(group.id);
                  setTimeout(handleSubmit, 0);
                }}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-xl text-left",
                  "bg-white/[0.02] border border-transparent",
                  "hover:bg-white/[0.05] hover:border-white/[0.06]",
                  "transition-all duration-200"
                )}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                <span className="font-medium text-slate-200">{group.name}</span>
              </button>
            ))}
          </motion.div>
        )}
      </div>

      {/* Footer hint */}
      <div className="px-4 py-2.5 border-t border-white/[0.06] bg-white/[0.02]">
        <div className="flex items-center justify-center gap-6 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <kbd className="orbit-kbd">Enter</kbd> to continue
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="orbit-kbd">Esc</kbd> to go back
          </span>
        </div>
      </div>
    </div>
  );
}
