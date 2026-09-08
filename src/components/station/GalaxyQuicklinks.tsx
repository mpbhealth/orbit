"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plus, 
  Folder,
  ExternalLink,
  Pin,
  MoreHorizontal,
  Edit,
  Trash2,
  Globe,
  Rocket,
  ChevronRight,
  Sparkles,
  Link,
  Star,
  Users,
  Headphones,
  Calculator,
  Server,
  Crown,
  Briefcase,
  FileText,
  Database,
  Activity,
  Terminal,
  Wallet,
  Receipt,
  BarChart,
  PieChart,
  BookOpen,
  Ticket,
  UserCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { QuicklinkGalaxy, Quicklink } from "@/types/station.types";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface GalaxyQuicklinksProps {
  galaxies: QuicklinkGalaxy[];
  pinnedGalaxyIds: string[];
  onAddGalaxy?: () => void;
  onAddLink?: (galaxyId: string) => void;
  onLinkClick?: (link: Quicklink) => void;
  /** Optional function to get live badge data for a quicklink */
  getBadgeForQuicklink?: (link: Quicklink) => { count: number; severity: "info" | "warning" | "critical"; isStale: boolean } | null;
}

// Icon mapping for dynamic icons
const iconMap: Record<string, React.ElementType> = {
  folder: Folder,
  users: Users,
  headphones: Headphones,
  calculator: Calculator,
  server: Server,
  crown: Crown,
  briefcase: Briefcase,
  "file-text": FileText,
  database: Database,
  activity: Activity,
  terminal: Terminal,
  wallet: Wallet,
  receipt: Receipt,
  "bar-chart": BarChart,
  "pie-chart": PieChart,
  "book-open": BookOpen,
  ticket: Ticket,
  "user-circle": UserCircle,
  globe: Globe,
  star: Star,
  rocket: Rocket,
  link: Link,
};

const colorStyles: Record<string, { bg: string; border: string; text: string; glow: string }> = {
  cyan: {
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/30",
    text: "text-cyan-700 dark:text-cyan-400",
    glow: "hover:shadow-cyan-500/20",
  },
  violet: {
    bg: "bg-violet-500/10",
    border: "border-violet-500/30",
    text: "text-violet-600 dark:text-violet-400",
    glow: "hover:shadow-violet-500/20",
  },
  emerald: {
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    text: "text-emerald-600 dark:text-emerald-400",
    glow: "hover:shadow-emerald-500/20",
  },
  amber: {
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    text: "text-amber-600 dark:text-amber-400",
    glow: "hover:shadow-amber-500/20",
  },
  rose: {
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    text: "text-rose-600 dark:text-rose-400",
    glow: "hover:shadow-rose-500/20",
  },
};

export function GalaxyQuicklinks({
  galaxies,
  pinnedGalaxyIds,
  onAddGalaxy,
  onAddLink,
  onLinkClick,
  getBadgeForQuicklink,
}: GalaxyQuicklinksProps) {
  const [expandedGalaxy, setExpandedGalaxy] = useState<string | null>(null);
  const [showWarpMap, setShowWarpMap] = useState(false);

  // Sort galaxies: pinned first, then by position
  const sortedGalaxies = [...galaxies].sort((a, b) => {
    const aPin = pinnedGalaxyIds.includes(a.id) ? 0 : 1;
    const bPin = pinnedGalaxyIds.includes(b.id) ? 0 : 1;
    if (aPin !== bPin) return aPin - bPin;
    return a.position - b.position;
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-1 h-6 rounded-full bg-cyan-500/50" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Galaxy Navigator
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowWarpMap(true)}
            className="text-muted-foreground hover:text-foreground text-xs"
          >
            <Rocket className="w-3 h-3 mr-1.5" />
            Warp Map
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onAddGalaxy}
            className="text-muted-foreground hover:text-foreground"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Galaxies Grid */}
      {galaxies.length === 0 ? (
        <EmptyGalaxies onAdd={onAddGalaxy} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedGalaxies.map((galaxy, index) => (
            <GalaxyCard
              key={galaxy.id}
              galaxy={galaxy}
              isPinned={pinnedGalaxyIds.includes(galaxy.id)}
              isExpanded={expandedGalaxy === galaxy.id}
              onToggle={() => setExpandedGalaxy(
                expandedGalaxy === galaxy.id ? null : galaxy.id
              )}
              onAddLink={() => onAddLink?.(galaxy.id)}
              onLinkClick={onLinkClick}
              index={index}
              getBadgeForQuicklink={getBadgeForQuicklink}
            />
          ))}
        </div>
      )}

      {/* Warp Map Dialog */}
      <WarpMapDialog 
        open={showWarpMap} 
        onOpenChange={setShowWarpMap}
        galaxies={galaxies}
        onLinkClick={onLinkClick}
      />
    </div>
  );
}

function GalaxyCard({
  galaxy,
  isPinned,
  isExpanded,
  onToggle,
  onAddLink,
  onLinkClick,
  index,
  getBadgeForQuicklink,
}: {
  galaxy: QuicklinkGalaxy;
  isPinned: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onAddLink?: () => void;
  onLinkClick?: (link: Quicklink) => void;
  index: number;
  getBadgeForQuicklink?: (link: Quicklink) => { count: number; severity: "info" | "warning" | "critical"; isStale: boolean } | null;
}) {
  const Icon = iconMap[galaxy.icon] || Folder;
  const styles = colorStyles[galaxy.color] || colorStyles.cyan;
  const quicklinks = galaxy.quicklinks || [];
  
  // Calculate total badge count for galaxy header
  const totalBadgeCount = quicklinks.reduce((sum, link) => {
    if (link.badge_source && getBadgeForQuicklink) {
      const badge = getBadgeForQuicklink(link);
      return sum + (badge?.count || 0);
    }
    return sum + (link.badge_count || 0);
  }, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        "orbit-panel overflow-hidden transition-all",
        isExpanded && "ring-1 ring-white/20"
      )}
    >
      {/* Galaxy Header */}
      <button
        onClick={onToggle}
        className={cn(
          "w-full flex items-center gap-3 p-4 text-left transition-colors",
          "hover:bg-muted/60"
        )}
      >
        <div className={cn(
          "flex-shrink-0 w-10 h-10 rounded-xl border flex items-center justify-center",
          styles.bg,
          styles.border
        )}>
          <Icon className={cn("w-5 h-5", styles.text)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-semibold text-foreground truncate">
              {galaxy.name}
            </h4>
            {isPinned && (
              <Pin className="w-3 h-3 text-amber-600 dark:text-amber-400 flex-shrink-0" />
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {quicklinks.length} link{quicklinks.length !== 1 ? "s" : ""}
            {totalBadgeCount > 0 && (
              <span className={cn("ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold", styles.bg, styles.text)}>
                {totalBadgeCount}
              </span>
            )}
          </p>
        </div>
        <motion.div
          animate={{ rotate: isExpanded ? 90 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </motion.div>
      </button>

      {/* Expanded Links */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="px-4 pb-4 space-y-2">
              {quicklinks.length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-xs text-muted-foreground mb-2">No links yet</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onAddLink}
                    className="text-xs"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add link
                  </Button>
                </div>
              ) : (
                <>
                  {quicklinks.map((link) => (
                    <QuicklinkTile
                      key={link.id}
                      link={link}
                      galaxyColor={galaxy.color}
                      onClick={onLinkClick ? () => onLinkClick(link) : undefined}
                      liveBadge={link.badge_source && getBadgeForQuicklink ? getBadgeForQuicklink(link) : null}
                    />
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onAddLink}
                    className="w-full text-xs text-muted-foreground"
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add link
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/**
 * Planet Badge Component - Animated badge with severity-based styling
 */
function PlanetBadge({
  count,
  severity = "info",
  isStale = false,
}: {
  count: number;
  severity?: "info" | "warning" | "critical";
  isStale?: boolean;
}) {
  const severityStyles = {
    info: "bg-cyan-500/20 text-cyan-700 dark:text-cyan-400 border-cyan-500/30",
    warning: "bg-amber-500/20 text-amber-600 dark:text-amber-400 border-amber-500/30",
    critical: "bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/30 animate-pulse",
  };

  const glowStyles = {
    info: "",
    warning: "shadow-[0_0_8px_rgba(251,191,36,0.4)]",
    critical: "shadow-[0_0_12px_rgba(251,113,133,0.5)]",
  };

  return (
    <motion.span
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      className={cn(
        "px-2 py-0.5 rounded-full text-xs font-bold border",
        severityStyles[severity],
        glowStyles[severity],
        isStale && "opacity-60"
      )}
    >
      {count > 99 ? "99+" : count}
    </motion.span>
  );
}

function QuicklinkTile({
  link,
  galaxyColor,
  onClick,
  liveBadge,
}: {
  link: Quicklink;
  galaxyColor: string;
  onClick?: () => void;
  liveBadge?: { count: number; severity: "info" | "warning" | "critical"; isStale: boolean } | null;
}) {
  const styles = colorStyles[link.color || galaxyColor] || colorStyles.cyan;
  
  // Use live badge if available, otherwise fall back to stored badge_count
  const badgeCount = liveBadge?.count ?? link.badge_count;
  const badgeSeverity = liveBadge?.severity ?? "info";
  const badgeIsStale = liveBadge?.isStale ?? false;

  return (
    <motion.a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        if (onClick) {
          onClick();
        }
      }}
      whileHover={{ scale: 1.02, x: 4 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "flex items-center gap-3 p-3 rounded-lg",
        "bg-muted border border-border",
        "hover:bg-muted/80 hover:border-border",
        "transition-all cursor-pointer group",
        badgeSeverity === "critical" && "border-rose-500/20 bg-rose-500/5"
      )}
    >
      {/* Favicon or Icon */}
      <div className={cn(
        "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center relative",
        "bg-background border border-border"
      )}>
        {link.favicon_url ? (
          <img 
            src={link.favicon_url} 
            alt="" 
            className="w-4 h-4 object-contain"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <Globe className="w-4 h-4 text-muted-foreground" />
        )}
        {/* Critical indicator dot */}
        {badgeSeverity === "critical" && badgeCount && badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">
          {link.label}
        </p>
        {link.description && (
          <p className="text-xs text-muted-foreground truncate">
            {link.description}
          </p>
        )}
      </div>

      {/* Planet Badge with severity */}
      {badgeCount !== null && badgeCount !== undefined && badgeCount > 0 && (
        <PlanetBadge 
          count={badgeCount} 
          severity={badgeSeverity}
          isStale={badgeIsStale}
        />
      )}

      {/* Pin indicator */}
      {link.is_pinned && (
        <Pin className="w-3 h-3 text-amber-600 dark:text-amber-400" />
      )}

      <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </motion.a>
  );
}

function EmptyGalaxies({ onAdd }: { onAdd?: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="orbit-panel p-8 text-center"
    >
      <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/10 to-violet-500/10 border border-cyan-500/20 mb-4">
        <Rocket className="w-7 h-7 text-cyan-700 dark:text-cyan-400" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        Create your first Galaxy
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-4">
        Organize your tools and links into Galaxies. Pin your favorites to the Dock for instant access.
      </p>
      <Button onClick={onAdd} className="orbit-btn-primary">
        <Plus className="w-4 h-4 mr-2" />
        Create Galaxy
      </Button>
    </motion.div>
  );
}

function WarpMapDialog({
  open,
  onOpenChange,
  galaxies,
  onLinkClick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  galaxies: QuicklinkGalaxy[];
  onLinkClick?: (link: Quicklink) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[80vh] orbit-panel-elevated p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-4 border-b border-border">
          <DialogTitle className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Rocket className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />
            </div>
            <div>
              <span className="text-xl font-bold text-foreground">Warp Map</span>
              <p className="text-sm text-muted-foreground font-normal">
                Navigate your universe
              </p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-auto p-6">
          {/* Star field background */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(34,211,238,0.1)_0%,_transparent_70%)]" />
            {[...Array(50)].map((_, i) => (
              <motion.div
                key={i}
                className="absolute w-1 h-1 rounded-full bg-foreground/30"
                style={{
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  opacity: Math.random() * 0.5 + 0.1,
                }}
                animate={{
                  opacity: [0.1, 0.5, 0.1],
                  scale: [1, 1.2, 1],
                }}
                transition={{
                  duration: 2 + Math.random() * 2,
                  repeat: Infinity,
                  delay: Math.random() * 2,
                }}
              />
            ))}
          </div>

          {/* Galaxy Grid */}
          <div className="relative grid grid-cols-2 md:grid-cols-3 gap-6">
            {galaxies.map((galaxy, index) => {
              const Icon = iconMap[galaxy.icon] || Folder;
              const styles = colorStyles[galaxy.color] || colorStyles.cyan;
              
              return (
                <motion.div
                  key={galaxy.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.1 }}
                  className={cn(
                    "relative group p-6 rounded-2xl border cursor-pointer",
                    "bg-muted/40 backdrop-blur-sm",
                    styles.border,
                    "hover:scale-105 transition-transform",
                    styles.glow,
                    "hover:shadow-lg"
                  )}
                >
                  {/* Planet visualization */}
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2">
                    <motion.div
                      animate={{ y: [0, -5, 0] }}
                      transition={{ duration: 3, repeat: Infinity }}
                      className={cn(
                        "w-16 h-16 rounded-full border-2 flex items-center justify-center",
                        styles.bg,
                        styles.border
                      )}
                    >
                      <Icon className={cn("w-7 h-7", styles.text)} />
                    </motion.div>
                    {/* Orbit ring */}
                    <div className={cn(
                      "absolute inset-0 rounded-full border border-dashed",
                      styles.border,
                      "opacity-30 scale-150"
                    )} />
                  </div>

                  <div className="mt-8 text-center">
                    <h4 className="text-base font-semibold text-foreground mb-1">
                      {galaxy.name}
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      {galaxy.quicklinks?.length || 0} destinations
                    </p>

                    {/* Quick links preview */}
                    {galaxy.quicklinks && galaxy.quicklinks.length > 0 && (
                      <div className="mt-4 space-y-1">
                        {galaxy.quicklinks.slice(0, 3).map(link => (
                          <a
                            key={link.id}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={onLinkClick ? () => onLinkClick(link) : undefined}
                            className={cn(
                              "block text-xs py-1.5 px-3 rounded-lg",
                              "bg-muted/50 hover:bg-muted/80",
                              "text-foreground hover:text-foreground",
                              "transition-colors truncate"
                            )}
                          >
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

