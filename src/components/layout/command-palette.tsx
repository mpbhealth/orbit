"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  LayoutGrid,
  FileText,
  Settings,
  LayoutDashboard,
  User,
  Moon,
  Sun,
  Plus,
  Search,
  Zap,
  Clock,
} from "lucide-react";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useTheme } from "next-themes";
import { useWorkspace } from "@/providers/workspace-provider";

interface SearchResult {
  id: string;
  type: "item" | "board" | "workspace";
  name: string;
  boardName?: string;
  workspaceName?: string;
  href: string;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recentItems, setRecentItems] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const router = useRouter();
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const { theme, setTheme } = useTheme();
  const { currentWorkspace } = useWorkspace();

  // Handle keyboard shortcut
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    // Listen for custom event from Command Dock
    const handleOpenPalette = () => {
      setOpen(true);
    };

    document.addEventListener("keydown", down);
    document.addEventListener("open-command-palette", handleOpenPalette);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("open-command-palette", handleOpenPalette);
    };
  }, []);

  // Search when query changes
  useEffect(() => {
    if (!query || query.length < 2) {
      setResults([]);
      return;
    }

    const searchDebounce = setTimeout(async () => {
      setIsSearching(true);

      const searchResults: SearchResult[] = [];

      // Search items
      const { data: items } = await supabase
        .from("board_items")
        .select(`
          id,
          name,
          board:boards!inner(
            id,
            name,
            workspace_id
          )
        `)
        .ilike("name", `%${query}%`)
        .is("deleted_at", null)
        .limit(10);

      if (items) {
        items.forEach((item: any) => {
          searchResults.push({
            id: item.id,
            type: "item",
            name: item.name,
            boardName: item.board?.name,
            href: `/workspaces/${item.board?.workspace_id}/boards/${item.board?.id}`,
          });
        });
      }

      // Search boards
      const { data: boards } = await supabase
        .from("boards")
        .select("id, name, workspace_id")
        .ilike("name", `%${query}%`)
        .is("deleted_at", null)
        .limit(5);

      if (boards) {
        boards.forEach((board) => {
          searchResults.push({
            id: board.id,
            type: "board",
            name: board.name,
            href: `/workspaces/${board.workspace_id}/boards/${board.id}`,
          });
        });
      }

      setResults(searchResults);
      setIsSearching(false);
    }, 300);

    return () => clearTimeout(searchDebounce);
  }, [query, supabase]);

  // Load recent items on open
  useEffect(() => {
    if (!open || !user) return;

    const loadRecentItems = async () => {
      // Get recent activity to find recently accessed items
      const { data: activity } = await supabase
        .from("activity_log")
        .select(`
          entity_id,
          entity_type,
          created_at
        `)
        .eq("actor_id", user.id)
        .eq("entity_type", "item")
        .order("created_at", { ascending: false })
        .limit(5);

      if (!activity || activity.length === 0) {
        setRecentItems([]);
        return;
      }

      const itemIds = [...new Set(activity.map((a) => a.entity_id))];

      const { data: items } = await supabase
        .from("board_items")
        .select(`
          id,
          name,
          board:boards!inner(
            id,
            name,
            workspace_id
          )
        `)
        .in("id", itemIds)
        .is("deleted_at", null);

      if (items) {
        const recent = items.map((item: any) => ({
          id: item.id,
          type: "item" as const,
          name: item.name,
          boardName: item.board?.name,
          href: `/workspaces/${item.board?.workspace_id}/boards/${item.board?.id}`,
        }));
        setRecentItems(recent);
      }
    };

    loadRecentItems();
  }, [open, user, supabase]);

  const handleSelect = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
    setOpen(false);
  }, [theme, setTheme]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search items, boards, or type a command..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>
          {isSearching ? "Searching..." : "No results found."}
        </CommandEmpty>

        {/* Search Results */}
        {results.length > 0 && (
          <CommandGroup heading="Search Results">
            {results.map((result) => (
              <CommandItem
                key={result.id}
                onSelect={() => handleSelect(result.href)}
                className="gap-2"
              >
                {result.type === "item" ? (
                  <FileText className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                )}
                <div className="flex-1">
                  <span>{result.name}</span>
                  {result.boardName && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      in {result.boardName}
                    </span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Recent Items */}
        {query.length < 2 && recentItems.length > 0 && (
          <CommandGroup heading="Recent">
            {recentItems.map((item) => (
              <CommandItem
                key={item.id}
                onSelect={() => handleSelect(item.href)}
                className="gap-2"
              >
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <span>{item.name}</span>
                  {item.boardName && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      in {item.boardName}
                    </span>
                  )}
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Quick Actions */}
        {query.length < 2 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Navigation">
              {currentWorkspace && (
                <>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(`/workspaces/${currentWorkspace.id}/boards`)
                    }
                    className="gap-2"
                  >
                    <LayoutGrid className="h-4 w-4" />
                    <span>Go to Boards</span>
                    <CommandShortcut>G B</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(`/workspaces/${currentWorkspace.id}/dashboard`)
                    }
                    className="gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Go to Dashboard</span>
                    <CommandShortcut>G D</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(`/workspaces/${currentWorkspace.id}/automations`)
                    }
                    className="gap-2"
                  >
                    <Zap className="h-4 w-4" />
                    <span>Go to Automations</span>
                    <CommandShortcut>G A</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(`/workspaces/${currentWorkspace.id}/settings`)
                    }
                    className="gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    <span>Go to Settings</span>
                    <CommandShortcut>G S</CommandShortcut>
                  </CommandItem>
                </>
              )}
            </CommandGroup>

            <CommandSeparator />
            <CommandGroup heading="Actions">
              <CommandItem onSelect={toggleTheme} className="gap-2">
                {theme === "dark" ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                <span>Toggle Theme</span>
                <CommandShortcut>⌘ T</CommandShortcut>
              </CommandItem>
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

