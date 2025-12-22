"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Rocket, 
  ExternalLink, 
  Plus, 
  Pin, 
  Star,
  ChevronRight,
  Globe,
  Loader2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getPinnedQuicklinks, trackQuicklinkVisit } from "@/lib/actions/quicklinks";
import type { Quicklink } from "@/lib/actions/quicklinks";
import Link from "next/link";

interface QuicklinksPanelProps {
  workspaceId: string;
  onClose: () => void;
}

export function QuicklinksPanel({ workspaceId, onClose }: QuicklinksPanelProps) {
  const [pinnedLinks, setPinnedLinks] = useState<Quicklink[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadPinnedLinks() {
      setIsLoading(true);
      const links = await getPinnedQuicklinks(workspaceId);
      setPinnedLinks(links);
      setIsLoading(false);
    }
    loadPinnedLinks();
  }, [workspaceId]);

  const handleLinkClick = async (link: Quicklink) => {
    await trackQuicklinkVisit(link.id);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="w-[360px] orbit-panel p-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10 dark:bg-violet-500/10 flex items-center justify-center">
            <Rocket className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Quick Warp</h3>
            <p className="text-xs text-muted-foreground">Pinned quicklinks</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Links Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 text-secondary animate-spin" />
        </div>
      ) : pinnedLinks.length === 0 ? (
        <div className="text-center py-8">
          <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mx-auto mb-3">
            <Pin className="w-6 h-6 text-muted-foreground" />
          </div>
          <p className="text-sm text-foreground mb-1">No pinned links yet</p>
          <p className="text-xs text-muted-foreground mb-4">
            Pin your favorite links from the Quicklinks page
          </p>
          <Link
            href={`/workspaces/${workspaceId}/quicklinks`}
            onClick={onClose}
            className={cn(
              "inline-flex items-center gap-2 px-4 py-2 rounded-xl",
              "bg-secondary/10 text-secondary border border-secondary/20",
              "hover:bg-secondary/20 transition-all text-sm font-medium"
            )}
          >
            <Plus className="w-4 h-4" />
            Manage Quicklinks
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {pinnedLinks.map((link, index) => (
            <QuicklinkItem 
              key={link.id} 
              link={link} 
              index={index}
              onClick={() => handleLinkClick(link)}
            />
          ))}
        </div>
      )}

      {/* Footer */}
      {pinnedLinks.length > 0 && (
        <div className="mt-4 pt-3 border-t border-border/50">
          <Link
            href={`/workspaces/${workspaceId}/quicklinks`}
            onClick={onClose}
            className={cn(
              "flex items-center justify-center gap-2 w-full py-2 rounded-lg",
              "text-muted-foreground hover:text-foreground hover:bg-muted",
              "transition-all text-sm"
            )}
          >
            View All Quicklinks
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </motion.div>
  );
}

function QuicklinkItem({ 
  link, 
  index,
  onClick 
}: { 
  link: Quicklink; 
  index: number;
  onClick: () => void;
}) {
  const colorClasses: Record<string, string> = {
    cyan: "hover:border-cyan-500/30 hover:shadow-cyan-500/10",
    violet: "hover:border-violet-500/30 hover:shadow-violet-500/10",
    emerald: "hover:border-emerald-500/30 hover:shadow-emerald-500/10",
    amber: "hover:border-amber-500/30 hover:shadow-amber-500/10",
    rose: "hover:border-rose-500/30 hover:shadow-rose-500/10",
  };

  return (
    <motion.a
      href={link.url}
      target={link.open_in === "new_tab" ? "_blank" : "_self"}
      rel="noopener noreferrer"
      onClick={onClick}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl",
        "bg-muted/30 border border-border/50",
        "hover:bg-muted/60 hover:shadow-lg",
        "transition-all group",
        colorClasses[link.color || "cyan"]
      )}
    >
      {/* Icon */}
      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
        {link.emoji ? (
          <span className="text-lg">{link.emoji}</span>
        ) : link.icon_url ? (
          <img src={link.icon_url} alt="" className="w-5 h-5 object-contain" />
        ) : (
          <Globe className="w-5 h-5 text-muted-foreground" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{link.label}</p>
        <p className="text-xs text-muted-foreground truncate">
          {new URL(link.url).hostname}
        </p>
      </div>

      {/* Arrow */}
      <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    </motion.a>
  );
}
