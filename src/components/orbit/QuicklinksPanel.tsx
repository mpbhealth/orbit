"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Star, ChevronRight, Pin, Search, X, Rocket } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getPinnedQuicklinks, searchQuicklinks, trackQuicklinkVisit } from "@/lib/actions/quicklinks";
import Link from "next/link";
import type { Quicklink } from "@/types/database.types";

interface QuicklinksPanelProps {
  workspaceId: string;
  onClose: () => void;
}

export function QuicklinksPanel({ workspaceId, onClose }: QuicklinksPanelProps) {
  const [pinnedLinks, setPinnedLinks] = useState<Quicklink[]>([]);
  const [searchResults, setSearchResults] = useState<Quicklink[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);

  // Load pinned quicklinks
  useEffect(() => {
    async function loadPinnedLinks() {
      setIsLoading(true);
      try {
        const links = await getPinnedQuicklinks(workspaceId);
        setPinnedLinks(links);
      } catch (error) {
        console.error("Error loading pinned links:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadPinnedLinks();
  }, [workspaceId]);

  // Search quicklinks with debounce
  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([]);
      return;
    }

    const timeout = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await searchQuicklinks(workspaceId, searchQuery);
        setSearchResults(results);
      } catch (error) {
        console.error("Error searching quicklinks:", error);
      } finally {
        setIsSearching(false);
      }
    }, 200);

    return () => clearTimeout(timeout);
  }, [searchQuery, workspaceId]);

  const handleLinkClick = useCallback(async (link: Quicklink) => {
    await trackQuicklinkVisit(link.id);
    onClose();
  }, [onClose]);

  const displayLinks = searchQuery.length >= 2 ? searchResults : pinnedLinks;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 10 }}
      className={cn(
        "w-80 rounded-2xl overflow-hidden",
        "bg-slate-900/95 backdrop-blur-xl",
        "border border-white/10",
        "shadow-[0_20px_60px_rgba(0,0,0,0.5)]"
      )}
    >
      {/* Header */}
      <div className="p-4 border-b border-white/5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Rocket className="w-4 h-4 text-violet-400" />
            <h3 className="font-semibold text-white">Quicklinks</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search links..."
            className={cn(
              "w-full pl-9 pr-4 py-2 rounded-xl",
              "bg-white/5 border border-white/10",
              "text-sm text-white placeholder:text-slate-500",
              "focus:outline-none focus:border-cyan-500/50",
              "transition-colors"
            )}
            autoFocus
          />
        </div>
      </div>

      {/* Links List */}
      <div className="max-h-80 overflow-y-auto orbit-scrollbar p-2">
        {isLoading || isSearching ? (
          <div className="space-y-2 p-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 p-2 animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-white/10" />
                <div className="flex-1 space-y-1">
                  <div className="h-4 w-3/4 bg-white/10 rounded" />
                  <div className="h-3 w-1/2 bg-white/5 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : displayLinks.length > 0 ? (
          <div className="space-y-1">
            {displayLinks.map((link, index) => (
              <motion.a
                key={link.id}
                href={link.url}
                target={link.open_in === "new_tab" ? "_blank" : "_self"}
                rel="noopener noreferrer"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => handleLinkClick(link)}
                className={cn(
                  "flex items-center gap-3 p-2 rounded-xl group",
                  "hover:bg-white/5 transition-colors"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                  "bg-white/5"
                )}>
                  {link.emoji ? (
                    <span className="text-lg">{link.emoji}</span>
                  ) : link.icon_url ? (
                    <img src={link.icon_url} alt="" className="w-4 h-4" />
                  ) : (
                    <ExternalLink className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-slate-200 truncate group-hover:text-white">
                    {link.label}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {new URL(link.url).hostname}
                  </p>
                </div>
                {link.is_pinned && (
                  <Pin className="w-3 h-3 text-cyan-400/60" />
                )}
              </motion.a>
            ))}
          </div>
        ) : searchQuery.length >= 2 ? (
          <div className="p-8 text-center">
            <Search className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-400">No links found</p>
          </div>
        ) : (
          <div className="p-8 text-center">
            <Star className="w-8 h-8 text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-slate-400 mb-1">No pinned links</p>
            <p className="text-xs text-slate-500">Pin links to see them here</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-white/5">
        <Link
          href={`/workspaces/${workspaceId}/quicklinks`}
          onClick={onClose}
          className={cn(
            "flex items-center justify-center gap-2 w-full py-2 rounded-xl",
            "text-sm text-slate-400 hover:text-white",
            "hover:bg-white/5 transition-all"
          )}
        >
          <span>Open Galaxy Quicklinks</span>
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </motion.div>
  );
}

