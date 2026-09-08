import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { createClient } from "@/lib/supabase/server";
import { searchOrbit } from "@/lib/search/orbit";

interface SearchResult {
  id: string;
  type: "item" | "board" | "quicklink";
  label: string;
  description?: string;
  href?: string;
  url?: string;
  emoji?: string;
  icon?: string;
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
    if (workspaceId) {
      const access = await requireWorkspaceMember(workspaceId);
      if (!access.ok) {
        return NextResponse.json({ error: access.error }, { status: access.error === "Not authenticated" ? 401 : 403 });
      }
      const hits = await searchOrbit({ supabase: access.supabase, query, workspaceId });
      return NextResponse.json({
        results: hits.map((hit) => ({
          id: hit.id,
          type: hit.type === "lesson" || hit.type === "page" ? "quicklink" : hit.type,
          label: hit.label,
          description: hit.description,
          href: hit.href,
          url: hit.href,
        })),
      });
    }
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
      // Note: quicklinks schema may vary between migrations
      const { data: quicklinks } = await (supabase as any)
        .from("quicklinks")
        .select("id, label, url, icon, is_pinned")
        .ilike("label", `%${query}%`)
        .limit(10);

      if (quicklinks) {
        quicklinks.forEach((link: any) => {
          results.push({
            id: link.id,
            type: "quicklink",
            label: link.label,
            description: new URL(link.url).hostname,
            url: link.url,
            icon: link.icon,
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


