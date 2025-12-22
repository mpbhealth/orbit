import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface SearchResult {
  id: string;
  type: "item" | "board" | "quicklink";
  label: string;
  description?: string;
  href?: string;
  url?: string;
  emoji?: string;
  is_pinned?: boolean;
}

/**
 * Global search API
 * GET /api/search?q=query&workspace_id=...
 * 
 * Searches across items, boards, and quicklinks
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q");
  const workspaceId = searchParams.get("workspace_id");

  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: SearchResult[] = [];

  try {
    // Search board items
    const { data: items } = await supabase
      .from("board_items")
      .select(`
        id,
        name,
        board:boards!inner(id, name, workspace_id)
      `)
      .ilike("name", `%${query}%`)
      .is("deleted_at", null)
      .limit(10);

    if (items) {
      items.forEach((item: any) => {
        // Filter by workspace if provided
        if (workspaceId && item.board?.workspace_id !== workspaceId) return;
        
        results.push({
          id: item.id,
          type: "item",
          label: item.name,
          description: `in ${item.board?.name}`,
          href: `/workspaces/${item.board?.workspace_id}/boards/${item.board?.id}`,
        });
      });
    }

    // Search boards
    const boardQuery = supabase
      .from("boards")
      .select("id, name, workspace_id")
      .ilike("name", `%${query}%`)
      .is("deleted_at", null)
      .limit(5);

    if (workspaceId) {
      boardQuery.eq("workspace_id", workspaceId);
    }

    const { data: boards } = await boardQuery;

    if (boards) {
      boards.forEach((board) => {
        results.push({
          id: board.id,
          type: "board",
          label: board.name,
          href: `/workspaces/${board.workspace_id}/boards/${board.id}`,
        });
      });
    }

    // Search quicklinks if workspace provided
    if (workspaceId) {
      const { data: quicklinks } = await supabase
        .from("quicklinks")
        .select("id, label, url, emoji, is_pinned")
        .eq("workspace_id", workspaceId)
        .eq("owner_id", user.id)
        .ilike("label", `%${query}%`)
        .order("visit_count", { ascending: false })
        .limit(10);

      if (quicklinks) {
        quicklinks.forEach((link) => {
          results.push({
            id: link.id,
            type: "quicklink",
            label: link.label,
            description: new URL(link.url).hostname,
            url: link.url,
            emoji: link.emoji,
            is_pinned: link.is_pinned,
          });
        });
      }
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json(
      { error: "Search failed" },
      { status: 500 }
    );
  }
}

