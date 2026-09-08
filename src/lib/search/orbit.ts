import { searchLessons } from "@/lib/learn/catalog";
import { lessonPath, workspacePath } from "@/lib/nav/routes";
import type { createClient } from "@/lib/supabase/server";

export type OrbitHit = {
  id: string;
  type: "item" | "board" | "quicklink" | "lesson" | "page";
  label: string;
  description?: string;
  href: string;
};

export async function searchOrbit(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  query: string;
  workspaceId: string;
}): Promise<OrbitHit[]> {
  const query = input.query.trim();
  if (query.length < 2) return [];

  const hits: OrbitHit[] = [];

  const { data: items } = await input.supabase
    .from("board_items")
    .select("id, name, board:boards!inner(id, name, workspace_id)")
    .eq("board.workspace_id", input.workspaceId)
    .ilike("name", `%${query}%`)
    .is("deleted_at", null)
    .limit(8);

  for (const item of items || []) {
    const board = item.board as unknown as {
      id: string;
      name: string;
      workspace_id: string;
    } | null;
    if (!board || board.workspace_id !== input.workspaceId) continue;
    hits.push({
      id: item.id,
      type: "item",
      label: item.name,
      description: `in ${board.name}`,
      href: `${workspacePath(input.workspaceId, `boards/${board.id}`)}?item=${item.id}`,
    });
  }

  const { data: boards } = await input.supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", input.workspaceId)
    .ilike("name", `%${query}%`)
    .is("deleted_at", null)
    .limit(5);

  for (const board of boards || []) {
    hits.push({
      id: board.id,
      type: "board",
      label: board.name,
      href: workspacePath(input.workspaceId, `boards/${board.id}`),
    });
  }

  const { data: galaxies } = await input.supabase
    .from("quicklink_galaxies")
    .select("id")
    .eq("workspace_id", input.workspaceId);
  const galaxyIds = (galaxies || []).map((galaxy) => galaxy.id);
  const { data: links } = galaxyIds.length
    ? await input.supabase
        .from("quicklinks")
        .select("id, label, url")
        .in("galaxy_id", galaxyIds)
        .ilike("label", `%${query}%`)
        .limit(5)
    : { data: [] as { id: string; label: string; url: string }[] };

  for (const link of links || []) {
    hits.push({
      id: link.id,
      type: "quicklink",
      label: link.label,
      href: link.url,
    });
  }

  for (const lesson of searchLessons(query).slice(0, 5)) {
    hits.push({
      id: lesson.id,
      type: "lesson",
      label: lesson.title,
      description: lesson.summary,
      href: lessonPath(lesson.id),
    });
  }

  return hits.slice(0, 16);
}
