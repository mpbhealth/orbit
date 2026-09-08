"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Star, Plus, Rocket } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getPinnedQuicklinks, trackQuicklinkVisit, type Quicklink } from "@/lib/actions/quicklinks";
import Link from "next/link";

interface QuicklinksWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

export function QuicklinksWidget({ workspaceId }: QuicklinksWidgetProps) {
  const [links, setLinks] = useState<Quicklink[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadLinks() {
      setIsLoading(true);
      try {
        const pinnedLinks = await getPinnedQuicklinks(workspaceId);
        setLinks(pinnedLinks);
      } catch (error) {
        console.error("Error loading quicklinks:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadLinks();
  }, [workspaceId]);

  const handleLinkClick = async (link: Quicklink) => {
    await trackQuicklinkVisit(link.id);
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-14 rounded-xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center mb-3">
          <Rocket className="w-6 h-6 text-violet-600 dark:text-violet-400" />
        </div>
        <p className="text-foreground font-medium mb-1">No pinned links</p>
        <p className="text-sm text-muted-foreground mb-4">Pin links to access them here</p>
        <Link
          href={`/workspaces/${workspaceId}/quicklinks`}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl",
            "bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20",
            "hover:bg-violet-500/20 transition-all text-sm font-medium"
          )}
        >
          <Plus className="w-4 h-4" />
          Add Quicklinks
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {links.map((link, index) => (
        <motion.a
          key={link.id}
          href={link.url}
          target={link.open_in === "new_tab" ? "_blank" : "_self"}
          rel="noopener noreferrer"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: index * 0.05 }}
          onClick={() => handleLinkClick(link)}
          className={cn(
            "group flex items-center gap-3 p-3 rounded-xl",
            "bg-muted/40 hover:bg-muted/70",
            "border border-border hover:border-border",
            "transition-all"
          )}
        >
          {/* Icon/Emoji */}
          <div
            className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
              link.color ? `bg-${link.color}-500/10` : "bg-muted"
            )}
          >
            {link.emoji ? (
              <span className="text-lg">{link.emoji}</span>
            ) : link.icon_url ? (
              <img
                src={link.icon_url}
                alt=""
                className="w-4 h-4"
              />
            ) : (
              <ExternalLink className="w-4 h-4 text-muted-foreground" />
            )}
          </div>

          {/* Label */}
          <span className="text-sm text-foreground truncate group-hover:text-foreground transition-colors">
            {link.label}
          </span>
        </motion.a>
      ))}

      {/* View All Link */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: links.length * 0.05 }}
      >
        <Link
          href={`/workspaces/${workspaceId}/quicklinks`}
          className={cn(
            "flex items-center justify-center gap-2 h-full min-h-[56px] p-3 rounded-xl",
            "bg-muted/40 hover:bg-muted/70",
            "border border-dashed border-border hover:border-border",
            "text-sm text-muted-foreground hover:text-foreground",
            "transition-all"
          )}
        >
          <Star className="w-4 h-4" />
          View All
        </Link>
      </motion.div>
    </div>
  );
}


