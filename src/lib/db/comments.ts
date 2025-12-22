import { createClient } from "@/lib/supabase/server";
import type { CommentWithAuthor } from "@/types/app.types";

/**
 * Get all comments for an item with author info
 */
export async function getItemComments(itemId: string): Promise<CommentWithAuthor[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_comments")
    .select(`
      *,
      author:profiles!item_comments_user_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("item_id", itemId)
    .order("created_at", { ascending: true });

  if (error || !data) {
    return [];
  }

  return data.map((comment) => ({
    ...comment,
    author: comment.author as unknown as CommentWithAuthor["author"],
  }));
}

