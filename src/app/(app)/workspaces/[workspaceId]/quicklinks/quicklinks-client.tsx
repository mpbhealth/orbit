"use client";

import { useState, useTransition, useCallback } from "react";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Folder,
  ExternalLink,
  Edit3,
  Trash2,
  Pin,
  PinOff,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Star,
  Globe,
  Rocket,
  GripVertical,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  createGalaxy,
  updateGalaxy,
  deleteGalaxy,
  createQuicklink,
  updateQuicklink,
  deleteQuicklink,
  toggleQuicklinkPinned,
  trackQuicklinkVisit,
  type QuicklinkGalaxy,
  type Quicklink,
  type GalaxyWithLinks,
} from "@/lib/actions/quicklinks";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface QuicklinksClientProps {
  workspaceId: string;
  initialGalaxies: GalaxyWithLinks[];
  userId: string;
}

const EMOJI_OPTIONS = ["🚀", "⭐", "🌙", "💫", "🔥", "💎", "🎯", "📊", "💰", "🔧", "📱", "🎨"];

const COLOR_OPTIONS = [
  { name: "Cyan", value: "cyan", class: "bg-cyan-500" },
  { name: "Violet", value: "violet", class: "bg-violet-500" },
  { name: "Emerald", value: "emerald", class: "bg-emerald-500" },
  { name: "Amber", value: "amber", class: "bg-amber-500" },
  { name: "Rose", value: "rose", class: "bg-rose-500" },
];

export function QuicklinksClient({
  workspaceId,
  initialGalaxies,
}: QuicklinksClientProps) {
  const [galaxies, setGalaxies] = useState<GalaxyWithLinks[]>(initialGalaxies);
  const [selectedGalaxyId, setSelectedGalaxyId] = useState<string | null>(
    initialGalaxies[0]?.id || null
  );
  const [isPending, startTransition] = useTransition();

  // Dialog states
  const [showNewGalaxyDialog, setShowNewGalaxyDialog] = useState(false);
  const [showNewLinkDialog, setShowNewLinkDialog] = useState(false);
  const [editingGalaxy, setEditingGalaxy] = useState<QuicklinkGalaxy | null>(null);
  const [editingLink, setEditingLink] = useState<Quicklink | null>(null);

  // Form states
  const [newGalaxyName, setNewGalaxyName] = useState("");
  const [newGalaxyIcon, setNewGalaxyIcon] = useState("🚀");
  const [newGalaxyColor, setNewGalaxyColor] = useState("cyan");
  
  const [newLinkLabel, setNewLinkLabel] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [newLinkEmoji, setNewLinkEmoji] = useState("⭐");
  const [newLinkColor, setNewLinkColor] = useState("cyan");
  const [linkFormError, setLinkFormError] = useState<string | null>(null);

  const selectedGalaxy = galaxies.find((g) => g.id === selectedGalaxyId);

  // Handlers
  const handleCreateGalaxy = useCallback(() => {
    if (!newGalaxyName.trim()) return;

    startTransition(async () => {
      const result = await createGalaxy(
        workspaceId,
        newGalaxyName,
        newGalaxyIcon,
        newGalaxyColor
      );

      if (result.success && result.galaxy) {
        setGalaxies((prev) => [...prev, { ...result.galaxy!, links: [] }]);
        setSelectedGalaxyId(result.galaxy.id);
        setShowNewGalaxyDialog(false);
        setNewGalaxyName("");
      }
    });
  }, [workspaceId, newGalaxyName, newGalaxyIcon, newGalaxyColor]);

  const handleUpdateGalaxy = useCallback(() => {
    if (!editingGalaxy || !newGalaxyName.trim()) return;

    startTransition(async () => {
      const result = await updateGalaxy(editingGalaxy.id, {
        name: newGalaxyName,
        icon: newGalaxyIcon,
        color: newGalaxyColor,
      });

      if (result.success) {
        setGalaxies((prev) =>
          prev.map((g) =>
            g.id === editingGalaxy.id
              ? { ...g, name: newGalaxyName, icon: newGalaxyIcon, color: newGalaxyColor }
              : g
          )
        );
        setEditingGalaxy(null);
      }
    });
  }, [editingGalaxy, newGalaxyName, newGalaxyIcon, newGalaxyColor]);

  const handleDeleteGalaxy = useCallback(
    (galaxyId: string) => {
      startTransition(async () => {
        const result = await deleteGalaxy(galaxyId, workspaceId);
        if (result.success) {
          setGalaxies((prev) => prev.filter((g) => g.id !== galaxyId));
          if (selectedGalaxyId === galaxyId) {
            setSelectedGalaxyId(galaxies[0]?.id || null);
          }
        }
      });
    },
    [workspaceId, selectedGalaxyId, galaxies]
  );

  const handleCreateLink = useCallback(() => {
    if (!selectedGalaxyId || !newLinkLabel.trim() || !newLinkUrl.trim()) {
      setLinkFormError("Choose a galaxy and enter a label and URL.");
      return;
    }

    setLinkFormError(null);
    startTransition(async () => {
      const result = await createQuicklink(selectedGalaxyId, workspaceId, {
        label: newLinkLabel,
        url: newLinkUrl,
        emoji: newLinkEmoji,
        color: newLinkColor,
      });

      if (result.success && result.quicklink) {
        setGalaxies((prev) =>
          prev.map((g) =>
            g.id === selectedGalaxyId
              ? { ...g, links: [...g.links, result.quicklink!] }
              : g
          )
        );
        setShowNewLinkDialog(false);
        setNewLinkLabel("");
        setNewLinkUrl("");
        setLinkFormError(null);
        return;
      }

      setLinkFormError(result.error || "Could not add this link. Try again.");
    });
  }, [selectedGalaxyId, workspaceId, newLinkLabel, newLinkUrl, newLinkEmoji, newLinkColor]);

  const handleUpdateLink = useCallback(() => {
    if (!editingLink) return;

    startTransition(async () => {
      const result = await updateQuicklink(editingLink.id, {
        label: newLinkLabel,
        url: newLinkUrl,
        emoji: newLinkEmoji,
        color: newLinkColor,
      });

      if (result.success) {
        setGalaxies((prev) =>
          prev.map((g) => ({
            ...g,
            links: g.links.map((l) =>
              l.id === editingLink.id
                ? { ...l, label: newLinkLabel, url: newLinkUrl, emoji: newLinkEmoji, color: newLinkColor }
                : l
            ),
          }))
        );
        setEditingLink(null);
      }
    });
  }, [editingLink, newLinkLabel, newLinkUrl, newLinkEmoji, newLinkColor]);

  const handleDeleteLink = useCallback(
    (linkId: string) => {
      startTransition(async () => {
        const result = await deleteQuicklink(linkId, workspaceId);
        if (result.success) {
          setGalaxies((prev) =>
            prev.map((g) => ({
              ...g,
              links: g.links.filter((l) => l.id !== linkId),
            }))
          );
        }
      });
    },
    [workspaceId]
  );

  const handleTogglePin = useCallback((link: Quicklink) => {
    startTransition(async () => {
      const result = await toggleQuicklinkPinned(link.id, !link.is_pinned);
      if (result.success) {
        setGalaxies((prev) =>
          prev.map((g) => ({
            ...g,
            links: g.links.map((l) =>
              l.id === link.id ? { ...l, is_pinned: !l.is_pinned } : l
            ),
          }))
        );
      }
    });
  }, []);

  const handleLinkClick = useCallback(async (link: Quicklink) => {
    await trackQuicklinkVisit(link.id);
  }, []);

  const openEditGalaxy = (galaxy: QuicklinkGalaxy) => {
    setNewGalaxyName(galaxy.name);
    setNewGalaxyIcon(galaxy.icon || "🚀");
    setNewGalaxyColor(galaxy.color || "cyan");
    setEditingGalaxy(galaxy);
  };

  const openEditLink = (link: Quicklink) => {
    setNewLinkLabel(link.label);
    setNewLinkUrl(link.url);
    setNewLinkEmoji(link.emoji || "🔗");
    setNewLinkColor(link.color || "cyan");
    setEditingLink(link);
  };

  return (
    <LearnSpot id="quicklinks.page" className="block min-h-screen">
    <div className="min-h-screen pb-24" data-tour="quicklinks-page">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="w-full px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center">
                <Globe className="w-5 h-5 text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-foreground">Galaxy Quicklinks</h1>
                <p className="text-sm text-muted-foreground">
                  {galaxies.length} {galaxies.length === 1 ? "galaxy" : "galaxies"} •{" "}
                  {galaxies.reduce((acc, g) => acc + g.links.length, 0)} links
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                setNewGalaxyName("");
                setNewGalaxyIcon("🚀");
                setNewGalaxyColor("cyan");
                setShowNewGalaxyDialog(true);
              }}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl",
                "bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20",
                "hover:bg-violet-500/20 transition-all font-medium"
              )}
            >
              <Plus className="w-4 h-4" />
              New Galaxy
            </button>
          </div>
        </div>
      </header>

      <div className="w-full px-6 py-6">
        <div className="flex gap-6">
          {/* Galaxy Sidebar */}
          <div className="w-64 shrink-0">
            <div className="sticky top-24 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-3">
                Galaxies
              </p>
              {galaxies.map((galaxy) => (
                <motion.div
                  key={galaxy.id}
                  layout
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-xl text-left",
                    "transition-all group",
                    selectedGalaxyId === galaxy.id
                      ? "bg-muted border border-border"
                      : "hover:bg-muted/40 border border-transparent"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedGalaxyId(galaxy.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="text-lg">{galaxy.icon || "🌌"}</span>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "text-sm font-medium truncate",
                        selectedGalaxyId === galaxy.id ? "text-foreground" : "text-foreground"
                      )}>
                        {galaxy.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {galaxy.links.length} {galaxy.links.length === 1 ? "link" : "links"}
                      </p>
                    </div>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="p-1 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-muted transition-all"
                      >
                        <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="orbit-panel">
                      <DropdownMenuItem onClick={() => openEditGalaxy(galaxy)} className="gap-2">
                        <Edit3 className="w-4 h-4" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => handleDeleteGalaxy(galaxy.id)}
                        className="gap-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </motion.div>
              ))}

              {galaxies.length === 0 && (
                <div className="text-center py-8">
                  <Rocket className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No galaxies yet</p>
                  <p className="text-xs text-muted-foreground">Create one to get started</p>
                </div>
              )}
            </div>
          </div>

          {/* Main Content - Planet Tiles */}
          <div className="flex-1">
            {selectedGalaxy ? (
              <>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{selectedGalaxy.icon || "🌌"}</span>
                    <h2 className="text-lg font-semibold text-foreground">{selectedGalaxy.name}</h2>
                  </div>
                  <button
                    onClick={() => {
                      setNewLinkLabel("");
                      setNewLinkUrl("");
                      setNewLinkEmoji("⭐");
                      setNewLinkColor("cyan");
                      setLinkFormError(null);
                      setShowNewLinkDialog(true);
                    }}
                    className={cn(
                      "flex items-center gap-2 px-4 py-2 rounded-xl",
                      "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20",
                      "hover:bg-cyan-500/20 transition-all font-medium"
                    )}
                  >
                    <Plus className="w-4 h-4" />
                    Add Link
                  </button>
                </div>

                {/* Planet Grid */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  <AnimatePresence mode="popLayout">
                    {selectedGalaxy.links.map((link, index) => (
                      <PlanetTile
                        key={link.id}
                        link={link}
                        index={index}
                        onEdit={() => openEditLink(link)}
                        onDelete={() => handleDeleteLink(link.id)}
                        onTogglePin={() => handleTogglePin(link)}
                        onClick={() => handleLinkClick(link)}
                      />
                    ))}
                  </AnimatePresence>

                  {selectedGalaxy.links.length === 0 && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="col-span-full flex flex-col items-center justify-center py-16 text-center"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mb-4">
                        <Star className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <p className="text-foreground font-medium mb-1">No links yet</p>
                      <p className="text-sm text-muted-foreground mb-4">
                        Add your first link to this galaxy
                      </p>
                    </motion.div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-32 text-center">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-500/10 to-purple-500/10 flex items-center justify-center mb-6">
                  <Globe className="w-10 h-10 text-violet-600 dark:text-violet-400" />
                </div>
                <p className="text-xl text-foreground font-medium mb-2">Welcome to Galaxy Quicklinks</p>
                <p className="text-muted-foreground max-w-md mb-6">
                  Organize your favorite links into galaxies for quick access from anywhere in Orbit
                </p>
                <button
                  onClick={() => {
                    setNewGalaxyName("");
                    setShowNewGalaxyDialog(true);
                  }}
                  className={cn(
                    "flex items-center gap-2 px-6 py-3 rounded-xl",
                    "bg-gradient-to-r from-violet-500 to-purple-500",
                    "text-white font-medium shadow-lg",
                    "hover:shadow-violet-500/20 transition-all"
                  )}
                >
                  <Plus className="w-5 h-5" />
                  Create Your First Galaxy
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* New Galaxy Dialog */}
      <Dialog open={showNewGalaxyDialog} onOpenChange={setShowNewGalaxyDialog}>
        <DialogContent className="orbit-panel sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Galaxy</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={newGalaxyName}
                onChange={(e) => setNewGalaxyName(e.target.value)}
                placeholder="My Tools"
                className="orbit-input"
              />
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setNewGalaxyIcon(emoji)}
                    className={cn(
                      "w-10 h-10 rounded-lg text-lg flex items-center justify-center",
                      "transition-all",
                      newGalaxyIcon === emoji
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
              <Label>Color</Label>
              <div className="flex gap-2">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color.value}
                    onClick={() => setNewGalaxyColor(color.value)}
                    className={cn(
                      "w-8 h-8 rounded-lg",
                      color.class,
                      newGalaxyColor === color.value && "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setShowNewGalaxyDialog(false)}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateGalaxy}
              disabled={!newGalaxyName.trim() || isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-cyan-500 text-white",
                "hover:bg-cyan-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              Create Galaxy
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Galaxy Dialog */}
      <Dialog open={!!editingGalaxy} onOpenChange={() => setEditingGalaxy(null)}>
        <DialogContent className="orbit-panel sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Galaxy</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                value={newGalaxyName}
                onChange={(e) => setNewGalaxyName(e.target.value)}
                className="orbit-input"
              />
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setNewGalaxyIcon(emoji)}
                    className={cn(
                      "w-10 h-10 rounded-lg text-lg flex items-center justify-center",
                      "transition-all",
                      newGalaxyIcon === emoji
                        ? "bg-muted ring-2 ring-cyan-400"
                        : "bg-muted hover:bg-muted"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setEditingGalaxy(null)}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleUpdateGalaxy}
              disabled={!newGalaxyName.trim() || isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-cyan-500 text-white",
                "hover:bg-cyan-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              Save Changes
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Link Dialog */}
      <Dialog open={showNewLinkDialog} onOpenChange={setShowNewLinkDialog}>
        <DialogContent className="orbit-panel sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Link</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Label</Label>
              <Input
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                placeholder="My Website"
                className="orbit-input"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateLink();
                  }
                }}
              />
            </div>
            <div className="space-y-2">
              <Label>URL</Label>
              <Input
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                placeholder="https://..."
                type="url"
                className="orbit-input"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateLink();
                  }
                }}
              />
            </div>
            {linkFormError && (
              <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-400">
                {linkFormError}
              </p>
            )}
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    onClick={() => setNewLinkEmoji(emoji)}
                    className={cn(
                      "w-10 h-10 rounded-lg text-lg flex items-center justify-center",
                      "transition-all",
                      newLinkEmoji === emoji
                        ? "bg-muted ring-2 ring-cyan-400"
                        : "bg-muted hover:bg-muted"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setShowNewLinkDialog(false)}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleCreateLink}
              disabled={!newLinkLabel.trim() || !newLinkUrl.trim() || isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-cyan-500 text-white",
                "hover:bg-cyan-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isPending ? "Adding…" : "Add Link"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Link Dialog */}
      <Dialog open={!!editingLink} onOpenChange={() => setEditingLink(null)}>
        <DialogContent className="orbit-panel sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Link</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Label</Label>
              <Input
                value={newLinkLabel}
                onChange={(e) => setNewLinkLabel(e.target.value)}
                className="orbit-input"
              />
            </div>
            <div className="space-y-2">
              <Label>URL</Label>
              <Input
                value={newLinkUrl}
                onChange={(e) => setNewLinkUrl(e.target.value)}
                type="url"
                className="orbit-input"
              />
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => setNewLinkEmoji(emoji)}
                    className={cn(
                      "w-10 h-10 rounded-lg text-lg flex items-center justify-center",
                      "transition-all",
                      newLinkEmoji === emoji
                        ? "bg-muted ring-2 ring-cyan-400"
                        : "bg-muted hover:bg-muted"
                    )}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <button
              onClick={() => setEditingLink(null)}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleUpdateLink}
              disabled={!newLinkLabel.trim() || !newLinkUrl.trim() || isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-cyan-500 text-white",
                "hover:bg-cyan-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              Save Changes
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </LearnSpot>
  );
}

// Planet Tile Component
interface PlanetTileProps {
  link: Quicklink;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  onTogglePin: () => void;
  onClick: () => void;
}

function PlanetTile({ link, index, onEdit, onDelete, onTogglePin, onClick }: PlanetTileProps) {
  const colorClasses: Record<string, string> = {
    cyan: "from-cyan-500/20 to-cyan-500/5 border-cyan-500/20 hover:border-cyan-500/40",
    violet: "from-violet-500/20 to-violet-500/5 border-violet-500/20 hover:border-violet-500/40",
    emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40",
    amber: "from-amber-500/20 to-amber-500/5 border-amber-500/20 hover:border-amber-500/40",
    rose: "from-rose-500/20 to-rose-500/5 border-rose-500/20 hover:border-rose-500/40",
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ delay: index * 0.05 }}
      className="group relative"
    >
      <a
        href={link.url}
        target={link.open_in === "new_tab" ? "_blank" : "_self"}
        rel="noopener noreferrer"
        onClick={onClick}
        className={cn(
          "block p-4 rounded-2xl",
          "bg-gradient-to-br border",
          colorClasses[link.color || "cyan"] || colorClasses.cyan,
          "transition-all duration-300",
          "hover:scale-[1.02] hover:-translate-y-1",
          "hover:shadow-lg"
        )}
      >
        {/* Pin indicator */}
        {link.is_pinned && (
          <div className="absolute top-3 right-3">
            <Pin className="w-3 h-3 text-cyan-700 dark:text-cyan-400" />
          </div>
        )}

        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
          {link.emoji ? (
            <span className="text-2xl">{link.emoji}</span>
          ) : link.icon_url ? (
            <img src={link.icon_url} alt="" className="w-6 h-6" />
          ) : (
            <ExternalLink className="w-6 h-6 text-muted-foreground" />
          )}
        </div>

        {/* Label */}
        <p className="text-sm font-medium text-foreground truncate mb-1">{link.label}</p>
        <p className="text-xs text-muted-foreground truncate">{new URL(link.url).hostname}</p>

        {/* Visit count */}
        {link.visit_count > 0 && (
          <p className="text-xs text-muted-foreground mt-2">
            {link.visit_count} {link.visit_count === 1 ? "visit" : "visits"}
          </p>
        )}
      </a>

      {/* Actions */}
      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(e) => e.preventDefault()}
              className="p-1.5 rounded-lg bg-background/90 border border-border backdrop-blur hover:bg-muted transition-colors"
            >
              <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="orbit-panel">
            <DropdownMenuItem onClick={onTogglePin} className="gap-2">
              {link.is_pinned ? (
                <>
                  <PinOff className="w-4 h-4" />
                  Unpin from Station
                </>
              ) : (
                <>
                  <Pin className="w-4 h-4" />
                  Pin to Station
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit} className="gap-2">
              <Edit3 className="w-4 h-4" />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} className="gap-2 text-rose-600 dark:text-rose-400 focus:text-rose-600 dark:text-rose-400">
              <Trash2 className="w-4 h-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.div>
  );
}
