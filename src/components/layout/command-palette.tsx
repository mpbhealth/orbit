"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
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
  Moon,
  Sun,
  Plus,
  Zap,
  Clock,
  Rocket,
  Home,
  Star,
  ExternalLink,
  Briefcase,
  Globe,
  BookOpen,
  Keyboard,
  GraduationCap,
  MessageSquareText,
  Trash2,
  LayoutTemplate,
  User,
} from "lucide-react";
import { canAccessLesson, searchLessons } from "@/lib/learn/catalog";
import { requestExplainPage } from "@/lib/learn/media";
import { useHelpOptional } from "@/providers/help-provider";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useTheme } from "next-themes";
import { useWorkspace } from "@/providers/workspace-provider";
import { searchQuicklinks, type Quicklink } from "@/lib/actions/quicklinks";
import { APP, lessonPath, workspacePath } from "@/lib/nav";

interface SearchResult {
  id: string;
  type: "item" | "board" | "workspace" | "quicklink";
  name: string;
  boardName?: string;
  workspaceName?: string;
  href: string;
  emoji?: string;
  icon_url?: string;
}

export function CommandPalette({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [recentItems, setRecentItems] = useState<SearchResult[]>([]);
  const [quicklinkResults, setQuicklinkResults] = useState<Quicklink[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const router = useRouter();
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const { theme, setTheme } = useTheme();
  const { currentWorkspace } = useWorkspace();
  const help = useHelpOptional();
  const lessonResults =
    query.length >= 2
      ? searchLessons(query)
          .filter((lesson) => canAccessLesson(lesson, currentWorkspace?.role))
          .slice(0, 6)
      : [];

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
      setQuicklinkResults([]);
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

      // Search quicklinks if in a workspace
      if (currentWorkspace) {
        const links = await searchQuicklinks(currentWorkspace.id, query);
        setQuicklinkResults(links);
      }

      setResults(searchResults);
      setIsSearching(false);
    }, 300);

    return () => clearTimeout(searchDebounce);
  }, [query, supabase, currentWorkspace]);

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

  const handleQuicklinkSelect = useCallback(
    (link: Quicklink) => {
      setOpen(false);
      setQuery("");
      if (link.open_in === "new_tab") {
        window.open(link.url, "_blank");
      } else {
        window.location.href = link.url;
      }
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
    setOpen(false);
  }, [theme, setTheme]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Search items, boards, quicklinks, or type a command..."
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

        {lessonResults.length > 0 && (
          <CommandGroup heading="Lessons">
            {lessonResults.map((lesson) => (
              <CommandItem
                key={lesson.id}
                onSelect={() => handleSelect(lessonPath(lesson.id))}
                className="gap-2"
              >
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <span>{lesson.title}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {lesson.minutes} min
                  </span>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Quicklink Results */}
        {quicklinkResults.length > 0 && (
          <CommandGroup heading="Quicklinks">
            {quicklinkResults.map((link) => (
              <CommandItem
                key={link.id}
                onSelect={() => handleQuicklinkSelect(link)}
                className="gap-2"
              >
                {link.emoji ? (
                  <span className="text-sm">{link.emoji}</span>
                ) : (
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                )}
                <div className="flex-1">
                  <span>{link.label}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {new URL(link.url).hostname}
                  </span>
                </div>
                {link.is_pinned && (
                  <Star className="h-3 w-3 text-cyan-400" />
                )}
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
                      handleSelect(workspacePath(currentWorkspace.id, "station"))
                    }
                    className="gap-2"
                  >
                    <Home className="h-4 w-4" />
                    <span>Go to Station</span>
                    <CommandShortcut>G S</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "quicklinks"))
                    }
                    className="gap-2"
                  >
                    <Globe className="h-4 w-4" />
                    <span>Go to Quicklinks</span>
                    <CommandShortcut>G Q</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "boards"))
                    }
                    className="gap-2"
                  >
                    <LayoutGrid className="h-4 w-4" />
                    <span>Go to Boards</span>
                    <CommandShortcut>G B</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "dashboard"))
                    }
                    className="gap-2"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Go to Dashboard</span>
                    <CommandShortcut>G D</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "automations"))
                    }
                    className="gap-2"
                  >
                    <Zap className="h-4 w-4" />
                    <span>Go to Automations</span>
                    <CommandShortcut>G A</CommandShortcut>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "calendar"))
                    }
                    className="gap-2"
                  >
                    <Clock className="h-4 w-4" />
                    <span>Go to Calendar</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "messages"))
                    }
                    className="gap-2"
                  >
                    <MessageSquareText className="h-4 w-4" />
                    <span>Go to Messages</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "recycle-bin"))
                    }
                    className="gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Go to Recycle Bin</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "templates"))
                    }
                    className="gap-2"
                  >
                    <LayoutTemplate className="h-4 w-4" />
                    <span>Go to Templates</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "webhooks"))
                    }
                    className="gap-2"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Go to Webhooks</span>
                  </CommandItem>
                  <CommandItem
                    onSelect={() =>
                      handleSelect(workspacePath(currentWorkspace.id, "settings"))
                    }
                    className="gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    <span>Workspace Settings</span>
                  </CommandItem>
                </>
              )}
              <CommandItem
                onSelect={() => handleSelect(APP.notifications)}
                className="gap-2"
              >
                <Clock className="h-4 w-4" />
                <span>Go to Notifications</span>
              </CommandItem>
              <CommandItem
                onSelect={() => handleSelect(APP.myWork)}
                className="gap-2"
              >
                <Briefcase className="h-4 w-4" />
                <span>Go to My Work</span>
                <CommandShortcut>G W</CommandShortcut>
              </CommandItem>
              <CommandItem
                onSelect={() => handleSelect(APP.learn)}
                className="gap-2"
              >
                <BookOpen className="h-4 w-4" />
                <span>Go to Learning Center</span>
                <CommandShortcut>G H</CommandShortcut>
              </CommandItem>
              <CommandItem
                onSelect={() => handleSelect(APP.profile)}
                className="gap-2"
              >
                <User className="h-4 w-4" />
                <span>Go to Profile</span>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />
            <CommandGroup heading="Help & Learning">
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  requestExplainPage();
                }}
                className="gap-2"
              >
                <MessageSquareText className="h-4 w-4" />
                <span>Explain this page</span>
              </CommandItem>
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  void help?.setLearnMode(!help.learnMode);
                }}
                className="gap-2"
              >
                <GraduationCap className="h-4 w-4" />
                <span>{help?.learnMode ? "Turn off Learn mode" : "Turn on Learn mode"}</span>
                <CommandShortcut>⇧ L</CommandShortcut>
              </CommandItem>
              <CommandItem
                onSelect={() => handleSelect(APP.learn)}
                className="gap-2"
              >
                <GraduationCap className="h-4 w-4" />
                <span>Open Learning Center</span>
              </CommandItem>
              {currentWorkspace && (
                <CommandItem
                  onSelect={() => {
                    setOpen(false);
                    help?.startTour("welcome.station-dock");
                    handleSelect(`${workspacePath(currentWorkspace.id, "station")}?tour=welcome.station-dock`);
                  }}
                  className="gap-2"
                >
                  <Rocket className="h-4 w-4" />
                  <span>Replay Station tour</span>
                </CommandItem>
              )}
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  document.dispatchEvent(new CustomEvent("open-shortcuts-dialog"));
                }}
                className="gap-2"
              >
                <Keyboard className="h-4 w-4" />
                <span>Keyboard shortcuts</span>
                <CommandShortcut>⌘ /</CommandShortcut>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />
            <CommandGroup heading="Quick Actions">
              {currentWorkspace && (
                <CommandItem
                  onSelect={() =>
                    handleSelect(workspacePath(currentWorkspace.id, "quicklinks"))
                  }
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Quicklink</span>
                </CommandItem>
              )}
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
