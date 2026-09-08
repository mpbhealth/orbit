"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Edit3,
  Trash2,
  Settings,
  Search,
  ExternalLink,
  Pin,
  MoreHorizontal,
  Wrench,
  ChevronRight,
  Link,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { 
  OrbitTool, 
  OrbitToolCategory,
  createTool,
  updateTool,
  deleteTool,
} from "@/lib/actions/orbit-connect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface AdminToolsClientProps {
  workspaceId: string;
  tools: OrbitTool[];
  categories: OrbitToolCategory[];
}

const EMOJI_OPTIONS = ["🔗", "⚡", "🎫", "💼", "📊", "📋", "🎧", "💰", "🖥️", "👑", "📈", "☁️", "📝", "📚", "🏥", "👥", "💳", "🧾", "✅"];
const COLOR_OPTIONS = ["cyan", "violet", "emerald", "amber", "rose"];

export function AdminToolsClient({ workspaceId, tools: initialTools, categories }: AdminToolsClientProps) {
  const [tools, setTools] = useState(initialTools);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Dialog states
  const [showNewTool, setShowNewTool] = useState(false);
  const [editingTool, setEditingTool] = useState<OrbitTool | null>(null);

  // Form states
  const [formKey, setFormKey] = useState("");
  const [formName, setFormName] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formCategory, setFormCategory] = useState("general");
  const [formEmoji, setFormEmoji] = useState("🔗");
  const [formColor, setFormColor] = useState("cyan");
  const [formDescription, setFormDescription] = useState("");
  const [formSignalKey, setFormSignalKey] = useState("");
  const [formTargetRoles, setFormTargetRoles] = useState<string[]>([]);

  // Role options for visibility
  const roleOptions = [
    { value: "owner", label: "Owners" },
    { value: "admin", label: "Admins" },
    { value: "member", label: "Members" },
    { value: "viewer", label: "Viewers" },
  ];

  // Grouped tools by category
  const groupedTools = tools.reduce((acc, tool) => {
    if (!acc[tool.category]) acc[tool.category] = [];
    acc[tool.category].push(tool);
    return acc;
  }, {} as Record<string, OrbitTool[]>);

  const filteredGroups = Object.entries(groupedTools).filter(([category, categoryTools]) => {
    if (selectedCategory && category !== selectedCategory) return false;
    if (!searchQuery) return true;
    return categoryTools.some(tool => 
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.key.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const resetForm = () => {
    setFormKey("");
    setFormName("");
    setFormUrl("");
    setFormCategory("general");
    setFormEmoji("🔗");
    setFormColor("cyan");
    setFormDescription("");
    setFormSignalKey("");
    setFormTargetRoles([]);
  };

  const handleRoleToggle = (role: string) => {
    setFormTargetRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const openEditTool = (tool: OrbitTool) => {
    setFormKey(tool.key);
    setFormName(tool.name);
    setFormUrl(tool.default_url);
    setFormCategory(tool.category);
    setFormEmoji(tool.emoji || "🔗");
    setFormColor(tool.color || "cyan");
    setFormDescription(tool.description || "");
    setFormSignalKey(tool.signal_key || "");
    setFormTargetRoles(tool.target_roles || []);
    setEditingTool(tool);
  };

  const handleCreateTool = () => {
    if (!formKey.trim() || !formName.trim() || !formUrl.trim()) return;

    startTransition(async () => {
      const result = await createTool(workspaceId, {
        key: formKey.toLowerCase().replace(/\s+/g, "_"),
        name: formName,
        default_url: formUrl,
        category: formCategory,
        emoji: formEmoji,
        color: formColor,
        description: formDescription || undefined,
        signal_key: formSignalKey || undefined,
        target_roles: formTargetRoles.length > 0 ? formTargetRoles : undefined,
      });

      if (result.success && result.tool) {
        setTools(prev => [...prev, result.tool!]);
        setShowNewTool(false);
        resetForm();
      }
    });
  };

  const handleUpdateTool = () => {
    if (!editingTool) return;

    startTransition(async () => {
      const result = await updateTool(editingTool.id, {
        name: formName,
        default_url: formUrl,
        category: formCategory,
        emoji: formEmoji,
        color: formColor,
        description: formDescription || undefined,
        signal_key: formSignalKey || undefined,
        target_roles: formTargetRoles.length > 0 ? formTargetRoles : undefined,
      });

      if (result.success) {
        setTools(prev => prev.map(t => 
          t.id === editingTool.id 
            ? { ...t, name: formName, default_url: formUrl, category: formCategory, emoji: formEmoji, color: formColor, description: formDescription, signal_key: formSignalKey, target_roles: formTargetRoles }
            : t
        ));
        setEditingTool(null);
        resetForm();
      }
    });
  };

  const handleDeleteTool = (toolId: string) => {
    startTransition(async () => {
      const result = await deleteTool(toolId);
      if (result.success) {
        setTools(prev => prev.filter(t => t.id !== toolId));
      }
    });
  };

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="w-full px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center">
                <Wrench className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Tool Registry</h1>
                <p className="text-sm text-muted-foreground">
                  Manage workspace tools and quicklink defaults
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                resetForm();
                setShowNewTool(true);
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl",
                "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20",
                "hover:bg-cyan-500/20 transition-all font-medium"
              )}
            >
              <Plus className="w-4 h-4" />
              Add Tool
            </button>
          </div>
        </div>
      </header>

      <div className="w-full px-6 py-6">
        {/* Filters */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="orbit-input pl-10"
            />
          </div>

          <Select value={selectedCategory || "all"} onValueChange={(v) => setSelectedCategory(v === "all" ? null : v)}>
            <SelectTrigger className="w-40 orbit-input">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map(cat => (
                <SelectItem key={cat.key} value={cat.key}>
                  {cat.icon} {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tools Grid by Category */}
        <div className="space-y-8">
          {filteredGroups.map(([category, categoryTools]) => {
            const cat = categories.find(c => c.key === category);
            return (
              <div key={category}>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                  <span>{cat?.icon || "📁"}</span>
                  {cat?.name || category}
                  <span className="text-muted-foreground">({categoryTools.length})</span>
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {categoryTools
                    .filter(tool => 
                      !searchQuery || 
                      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      tool.key.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map(tool => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        onEdit={() => openEditTool(tool)}
                        onDelete={() => handleDeleteTool(tool.id)}
                      />
                    ))
                  }
                </div>
              </div>
            );
          })}

          {filteredGroups.length === 0 && (
            <div className="text-center py-16">
              <Wrench className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No tools found</p>
            </div>
          )}
        </div>
      </div>

      {/* New/Edit Tool Dialog */}
      <Dialog open={showNewTool || !!editingTool} onOpenChange={(open) => {
        if (!open) {
          setShowNewTool(false);
          setEditingTool(null);
          resetForm();
        }
      }}>
        <DialogContent className="orbit-panel sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTool ? "Edit Tool" : "Add Tool"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {!editingTool && (
              <div className="space-y-2">
                <Label>Key <span className="text-rose-600 dark:text-rose-400">*</span></Label>
                <Input
                  value={formKey}
                  onChange={(e) => setFormKey(e.target.value)}
                  placeholder="e.g., my_tool"
                  className="orbit-input font-mono"
                />
                <p className="text-xs text-muted-foreground">Unique identifier (lowercase, underscores)</p>
              </div>
            )}

            <div className="space-y-2">
              <Label>Name <span className="text-rose-600 dark:text-rose-400">*</span></Label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., My Tool"
                className="orbit-input"
              />
            </div>

            <div className="space-y-2">
              <Label>URL <span className="text-rose-600 dark:text-rose-400">*</span></Label>
              <Input
                value={formUrl}
                onChange={(e) => setFormUrl(e.target.value)}
                placeholder="https://..."
                className="orbit-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formCategory} onValueChange={setFormCategory}>
                  <SelectTrigger className="orbit-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map(cat => (
                      <SelectItem key={cat.key} value={cat.key}>
                        {cat.icon} {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <div className="flex gap-2">
                  {COLOR_OPTIONS.map(color => (
                    <button
                      key={color}
                      onClick={() => setFormColor(color)}
                      className={cn(
                        "w-8 h-8 rounded-lg",
                        color === "cyan" && "bg-cyan-500",
                        color === "violet" && "bg-violet-500",
                        color === "emerald" && "bg-emerald-500",
                        color === "amber" && "bg-amber-500",
                        color === "rose" && "bg-rose-500",
                        formColor === color && "ring-2 ring-white ring-offset-2 ring-offset-slate-900"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => setFormEmoji(emoji)}
                    className={cn(
                      "w-10 h-10 rounded-lg text-lg flex items-center justify-center",
                      "transition-all",
                      formEmoji === emoji
                        ? "bg-muted ring-2 ring-cyan-400"
                        : "bg-muted hover:bg-muted"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Signal Key (for badges)</Label>
              <Input
                value={formSignalKey}
                onChange={(e) => setFormSignalKey(e.target.value)}
                placeholder="e.g., tickets_open"
                className="orbit-input font-mono"
              />
              <p className="text-xs text-muted-foreground">Links to live signal badges from integrations</p>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Brief description..."
                className="orbit-input"
              />
            </div>

            {/* Role-based visibility */}
            <div className="space-y-3 p-4 rounded-xl border border-border bg-muted/40">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <Label className="text-amber-600 dark:text-amber-400">Visibility (Role-based)</Label>
              </div>
              <p className="text-xs text-muted-foreground">
                Leave empty to show to everyone, or select specific roles who can see this tool.
              </p>
              <div className="flex flex-wrap gap-3">
                {roleOptions.map((role) => (
                  <label
                    key={role.value}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={formTargetRoles.includes(role.value)}
                      onChange={() => handleRoleToggle(role.value)}
                      className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-cyan-500 focus:ring-cyan-500/20"
                    />
                    <span className="text-sm text-foreground">{role.label}</span>
                  </label>
                ))}
              </div>
              {formTargetRoles.length > 0 && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                  <span>Visible to:</span>
                  {formTargetRoles.map((role) => (
                    <span key={role} className="px-2 py-0.5 rounded-full bg-muted text-foreground">
                      {roleOptions.find((r) => r.value === role)?.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <button
              onClick={() => {
                setShowNewTool(false);
                setEditingTool(null);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={editingTool ? handleUpdateTool : handleCreateTool}
              disabled={!formName.trim() || !formUrl.trim() || (!editingTool && !formKey.trim()) || isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-cyan-500 text-white",
                "hover:bg-cyan-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {editingTool ? "Save Changes" : "Add Tool"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ToolCard({ 
  tool, 
  onEdit, 
  onDelete 
}: { 
  tool: OrbitTool; 
  onEdit: () => void; 
  onDelete: () => void;
}) {
  const colorClasses: Record<string, string> = {
    cyan: "border-cyan-500/20 hover:border-cyan-500/40",
    violet: "border-violet-500/20 hover:border-violet-500/40",
    emerald: "border-emerald-500/20 hover:border-emerald-500/40",
    amber: "border-amber-500/20 hover:border-amber-500/40",
    rose: "border-rose-500/20 hover:border-rose-500/40",
  };

  return (
    <div className={cn(
      "group p-4 rounded-xl border bg-muted/40",
      "transition-all hover:bg-muted/60",
      colorClasses[tool.color || "cyan"]
    )}>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <span className="text-lg">{tool.emoji || "🔗"}</span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium text-foreground truncate">{tool.name}</h3>
            {tool.is_pinned_default && (
              <Pin className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            {tool.signal_key && (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-cyan-500/10 text-cyan-700 dark:text-cyan-400">
                📊
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground font-mono truncate">{tool.key}</p>
          {tool.default_url !== "#" && (
            <p className="text-xs text-muted-foreground truncate mt-1">
              {tool.default_url}
            </p>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100 transition-all">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="orbit-panel">
            <DropdownMenuItem onClick={onEdit} className="gap-2">
              <Edit3 className="w-4 h-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="gap-2">
              <a href={tool.default_url} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4" />
                Open URL
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="gap-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:text-rose-400">
              <Trash2 className="w-4 h-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {tool.target_roles && tool.target_roles.length > 0 && (
        <div className="flex items-center gap-1 mt-3 flex-wrap">
          {tool.target_roles.map(role => (
            <span key={role} className="px-2 py-0.5 rounded-full text-[10px] bg-muted text-muted-foreground">
              {role}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

