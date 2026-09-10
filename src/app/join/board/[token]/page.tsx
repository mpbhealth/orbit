import { redirect } from "next/navigation";
import { parseBoardShareToken } from "@/lib/boards/share-link";
import { createClient } from "@/lib/supabase/server";
import { boardPath } from "@/lib/nav";

interface JoinBoardPageProps {
  params: Promise<{ token: string }>;
}

export default async function JoinBoardPage(props: JoinBoardPageProps) {
  const { token } = await props.params;
  const boardId = parseBoardShareToken(decodeURIComponent(token));
  if (!boardId) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=/join/board/${encodeURIComponent(token)}`);
  }

  const { data: board } = await supabase
    .from("boards")
    .select("id, workspace_id, visibility, deleted_at")
    .eq("id", boardId)
    .maybeSingle();

  if (!board || board.deleted_at || board.visibility !== "shareable") {
    redirect("/home");
  }

  const { data: membership } = await supabase
    .from("workspace_memberships")
    .select("id")
    .eq("workspace_id", board.workspace_id)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    redirect(`/home?notice=workspace-invite-required`);
  }

  await supabase.from("board_memberships").upsert(
    {
      board_id: board.id,
      user_id: user.id,
      role: "member",
      can_view: true,
      can_edit: true,
      can_comment: true,
    },
    { onConflict: "board_id,user_id" }
  );

  redirect(boardPath(board.workspace_id, board.id));
}
